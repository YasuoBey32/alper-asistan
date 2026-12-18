// ALPER sunucusu
import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { config, brainMode } from './config.js';
import { askGemini, BrainError } from './brain/gemini.js';
import { askDemo } from './brain/demo.js';
import { getNewsBriefing, FEEDS } from './tools/news.js';
import { getWeather } from './tools/weather.js';
import { getFxRates } from './tools/fx.js';
import { getDateTime } from './tools/clock.js';
import { getLocalNetworkInfo } from './security/netinfo.js';
import { checkUrl } from './security/urlcheck.js';
import { listIntegrations } from './security/integrations.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '6mb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'no-referrer');
  next();
});

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => {
  const status = e instanceof BrainError ? e.status : 500;
  if (status >= 500) console.error('[hata]', e.message);
  res.status(status).json({ error: e.message || 'Beklenmeyen hata' });
});

// ── Sağlık (erişim parolası gerektirmez) ───────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    name: 'ALPER',
    version: config.version,
    brain: { mode: brainMode(), model: brainMode() === 'gemini' ? config.geminiModel : null },
    authRequired: Boolean(config.accessToken),
    time: new Date().toISOString(),
  });
});

// ── İsteğe bağlı erişim parolası ──────────────────────────────────
function safeEqual(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
app.use('/api', (req, res, next) => {
  if (!config.accessToken) return next();
  const given = req.get('x-alper-token') || '';
  if (safeEqual(given, config.accessToken)) return next();
  res.status(401).json({ error: 'Erişim parolası gerekli ya da hatalı.' });
});

// ── Sohbet ────────────────────────────────────────────────────────
function parseImage(dataUrl) {
  if (!dataUrl) return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!m) throw Object.assign(new Error('Görsel biçimi desteklenmiyor.'), { status: 400 });
  return { mimeType: m[1], data: m[2] };
}

app.post('/api/chat', wrap(async (req, res) => {
  const raw = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const history = raw
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
    .map((m) => ({ role: m.role, text: m.text.slice(0, 4000) }))
    .slice(-12);
  while (history.length && history[0].role === 'assistant') history.shift();
  if (!history.length || history.at(-1).role !== 'user') {
    return res.status(400).json({ error: 'Son mesaj kullanıcıdan gelmeli.' });
  }
  let image;
  try { image = parseImage(req.body?.image); } catch (e) { return res.status(400).json({ error: e.message }); }
  // Not: görüntü hiçbir yere kaydedilmez, sadece bu istekte Gemini'ye iletilir.
  const out = brainMode() === 'gemini' ? await askGemini(history, image) : await askDemo(history, image);
  res.json({
    reply: out.reply,
    mode: brainMode(),
    tools: out.tools.map((t) => ({ name: t.name, args: t.args, sources: t.result?.sources || (t.result?.source ? [t.result.source] : []) })),
  });
}));

// ── Doğrudan araç uçları (arayüz kartları için) ───────────────────
app.get('/api/tools/time', (req, res) => res.json(getDateTime()));
app.get('/api/tools/weather', wrap(async (req, res) => res.json(await getWeather({ city: req.query.city }))));
app.get('/api/tools/fx', wrap(async (req, res) => res.json(await getFxRates({}))));
app.get('/api/tools/news', wrap(async (req, res) => res.json(await getNewsBriefing({ perSource: req.query.perSource }))));
app.get('/api/tools/news/feeds', (req, res) => res.json(FEEDS.map(({ id, name, url }) => ({ id, name, url }))));

// ── Güvenlik paneli ───────────────────────────────────────────────
app.get('/api/security/netinfo', (req, res) => res.json(getLocalNetworkInfo()));
app.post('/api/security/url-check', (req, res) => {
  const r = checkUrl(req.body?.url);
  res.status(r.ok ? 200 : 400).json(r);
});
app.get('/api/security/integrations', (req, res) => res.json(listIntegrations()));

app.use('/api', (req, res) => res.status(404).json({ error: 'Böyle bir uç yok.' }));

// ── Derlenmiş arayüz (npm start) ──────────────────────────────────
if (existsSync(join(config.webDist, 'index.html'))) {
  app.use(express.static(config.webDist, { index: 'index.html', maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile(join(config.webDist, 'index.html'));
  });
}

app.listen(config.port, config.host, () => {
  const where = `http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${config.port}`;
  console.log(`\n  ▲ ALPER sunucusu hazır → ${where}`);
  console.log(`  ▲ Beyin: ${brainMode() === 'gemini' ? config.geminiModel : 'DEMO (GEMINI_API_KEY yok)'}`);
  if (config.accessToken) console.log('  ▲ Erişim parolası açık.');
  if (config.host === '0.0.0.0' && !config.accessToken) console.warn('  ! HOST=0.0.0.0 ama ACCESS_TOKEN boş: aynı ağdaki herkes erişebilir.');
  if (!existsSync(join(config.webDist, 'index.html'))) console.log('  ▲ Arayüz derlenmemiş; geliştirme için http://localhost:5173 (npm run dev).');
});
