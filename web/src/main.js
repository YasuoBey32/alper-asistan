import './style.css';
import { api } from './modules/api.js';
import { history } from './modules/store.js';
import { createVoice, canListen, canSpeak } from './modules/voice.js';
import { startCamera, stopCamera, cameraOn, captureFrame } from './modules/camera.js';
import { createHandControl } from './modules/hands.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

const ui = {
  state: $('#state'), stateText: $('#stateText'), badge: $('#brainBadge'),
  log: $('#log'), form: $('#composer'), input: $('#input'), mic: $('#micBtn'),
  tts: $('#ttsToggle'), wake: $('#wakeToggle'), clear: $('#clearBtn'),
  video: $('#video'), camOff: $('#camOff'), camBtn: $('#camBtn'), handsBtn: $('#handsBtn'), handsStatus: $('#handsStatus'),
};

const STATE_LABEL = { hazir: 'HAZIR', dinliyor: 'DİNLİYOR', dusunuyor: 'DÜŞÜNÜYOR', konusuyor: 'KONUŞUYOR', hata: 'HATA' };
function setState(s, msg) {
  ui.state.dataset.s = s;
  ui.stateText.textContent = STATE_LABEL[s] || s;
  ui.mic.classList.toggle('on', s === 'dinliyor');
  if (s === 'hata' && msg) addLine('error', msg, { persist: false });
}

const TOOL_LABEL = {
  gundem_brifingi: 'gündem', hava_durumu: 'hava', doviz_kurlari: 'döviz', saat_tarih: 'saat',
  yerel_ag_bilgisi: 'yerel ağ', url_kontrol: 'bağlantı kontrolü', kamera: 'kamera karesi',
};

// ── Konsol / geçmiş ───────────────────────────────────────────────
let messages = history.load();

function renderLine(m) {
  const li = el('li', m.role);
  li.append(el('span', 'who', m.role === 'user' ? 'sen>' : m.role === 'assistant' ? 'alper>' : '!>'));
  li.append(el('span', 'txt', m.text));
  if (m.tools?.length) {
    const chips = el('div', 'chips');
    for (const t of m.tools) {
      const src = t.sources?.length ? ` · ${t.sources.join(', ')}` : '';
      chips.append(el('span', 'chip', `araç: ${TOOL_LABEL[t.name] || t.name}${src}`));
    }
    li.append(chips);
  }
  ui.log.append(li);
  ui.log.scrollTop = ui.log.scrollHeight;
  return li;
}

function addLine(role, text, { tools, persist = true } = {}) {
  const m = { role, text, tools, ts: Date.now() };
  if (persist) { messages.push(m); history.save(messages); }
  return renderLine(m);
}

function renderAll() {
  ui.log.innerHTML = '';
  if (!messages.length) {
    renderLine({ role: 'assistant', text: 'Merhaba, ben ALPER. Boşluk tuşunu basılı tutup konuşabilir ya da yazabilirsin. Örnek: "Gündemi özetle", "Hava nasıl?", "Dolar kaç?"' });
  }
  messages.forEach(renderLine);
}

// ── Beyne soru ────────────────────────────────────────────────────
let busy = false;
async function ask(text, { image } = {}) {
  text = (text || '').trim();
  if (!text || busy) return;
  busy = true;
  addLine('user', image ? `${text}  [kamera karesi]` : text);
  const pending = renderLine({ role: 'assistant', text: '' });
  pending.classList.add('pending');
  setState('dusunuyor');
  try {
    const payload = messages.slice(-12).map((m) => ({ role: m.role, text: m.text.replace(/\s+\[kamera karesi\]$/, '') }))
      .filter((m) => m.role === 'user' || m.role === 'assistant');
    const res = await api('/api/chat', { method: 'POST', body: { messages: payload, image } });
    pending.remove();
    const tools = res.tools || [];
    if (image) tools.unshift({ name: 'kamera', sources: [] });
    addLine('assistant', res.reply, { tools });
    setState('hazir');
    say(res.reply);
  } catch (e) {
    pending.remove();
    setState('hata', e.message);
  } finally {
    busy = false;
  }
}

// Brain'e gitmeden hazır veriyi söyle (kartlardaki "sesli oku" düğmeleri)
function announce(text, toolName, sources) {
  addLine('assistant', text, { tools: [{ name: toolName, sources }] });
  say(text);
}

// ── Ses ───────────────────────────────────────────────────────────
const voice = createVoice({
  onFinal: (text) => {
    if (text === null) { say('Efendim?'); return; } // sadece "Alper" dendi
    if (isVisionQuestion(text) && cameraOn()) visionAsk(text);
    else ask(text);
  },
  onState: (s, msg) => setState(s, msg),
  onInterim: (t) => { ui.input.placeholder = t || "Alper'e yaz ya da konuş…"; },
});
function say(text) { if (ui.tts.checked) voice.speak(text); }

if (!canListen) {
  ui.mic.disabled = true;
  ui.wake.disabled = true;
  ui.mic.title = 'Bu tarayıcı ses tanımayı desteklemiyor (Chrome veya Edge kullan).';
}
if (!canSpeak) { ui.tts.checked = false; ui.tts.disabled = true; }

ui.mic.addEventListener('click', () => (voice.listening ? voice.stopPTT() : voice.startPTT()));
const typing = (e) => ['INPUT', 'TEXTAREA'].includes(e.target.tagName) || e.target.isContentEditable;
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat && !typing(e) && canListen) { e.preventDefault(); voice.startPTT(); }
  if (e.code === 'Escape') voice.cancelSpeech();
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space' && !typing(e) && canListen) { e.preventDefault(); voice.stopPTT(); }
});
ui.wake.addEventListener('change', () => {
  if (ui.wake.checked) { voice.startWake(); addLine('assistant', 'Uyanık mod açık. "Alper" diye başlayan cümleleri dinliyorum.', { persist: false }); }
  else voice.stopWake();
});
ui.tts.addEventListener('change', () => { if (!ui.tts.checked) voice.cancelSpeech(); });
ui.clear.addEventListener('click', () => { messages = []; history.clear(); renderAll(); });

ui.form.addEventListener('submit', (e) => {
  e.preventDefault();
  const t = ui.input.value;
  ui.input.value = '';
  if (isVisionQuestion(t) && cameraOn()) visionAsk(t); else ask(t);
});

// ── Kamera + görsel soru ──────────────────────────────────────────
const isVisionQuestion = (t) => /(ne görüyorsun|kameraya bak|karşında ne var|bu ne\b|elimde ne var)/i.test(t || '');

async function toggleCamera() {
  if (cameraOn()) {
    if (hands.running) toggleHands();
    stopCamera(ui.video);
    ui.camOff.hidden = false; ui.camBtn.textContent = 'kamerayı aç'; ui.camBtn.classList.remove('on');
    return;
  }
  try {
    await startCamera(ui.video);
    ui.camOff.hidden = true; ui.camBtn.textContent = 'kamerayı kapat'; ui.camBtn.classList.add('on');
  } catch (e) {
    setState('hata', `Kamera açılamadı: ${e.message}`);
    throw e;
  }
}

async function visionAsk(question = 'Ne görüyorsun? Kısaca anlat.') {
  try {
    if (!cameraOn()) { await toggleCamera(); await new Promise((r) => setTimeout(r, 600)); }
    const image = captureFrame(ui.video);
    await ask(question, { image });
  } catch (e) { if (e?.message) setState('hata', e.message); }
}

// ── El kontrolü ───────────────────────────────────────────────────
const hands = createHandControl({
  video: ui.video,
  canvas: $('#handLayer'),
  scanLayer: $('#scanLayer'),
  onStatus: (t) => { ui.handsStatus.textContent = t; },
  onScan: ({ cards }) => {
    const text = cards.length ? `Tarama tamamlandı. Alanda ${cards.length} modül var: ${cards.join(', ')}.` : 'Tarama tamamlandı. Alanda modül yok.';
    announce(text, 'el kontrolü', []);
  },
});

async function toggleHands() {
  if (hands.running) {
    hands.stop(); ui.handsBtn.textContent = 'el kontrolünü aç'; ui.handsBtn.classList.remove('on');
    return;
  }
  try {
    if (!cameraOn()) await toggleCamera();
    ui.handsBtn.disabled = true;
    await hands.start();
    ui.handsBtn.textContent = 'el kontrolünü kapat'; ui.handsBtn.classList.add('on');
  } catch (e) {
    ui.handsStatus.textContent = '';
    setState('hata', `El kontrolü başlatılamadı: ${e?.message || e}`);
  } finally { ui.handsBtn.disabled = false; }
}

// ── Modül kartları ────────────────────────────────────────────────
const data = {};

async function loadNews() {
  try {
    const d = await api('/api/tools/news?perSource=3');
    data.news = d;
    const list = $('#newsList'); list.innerHTML = '';
    // Kaynakları sırayla karıştır (her kaynaktan bir başlık)
    const groups = {};
    d.headlines.forEach((h) => (groups[h.source] ||= []).push(h));
    const mixed = [];
    for (let i = 0; mixed.length < d.headlines.length; i++) Object.values(groups).forEach((g) => g[i] && mixed.push(g[i]));
    for (const h of mixed.slice(0, 12)) {
      const li = el('li');
      li.append(el('span', 'src', h.source));
      const a = el('a', null, h.title);
      if (/^https?:\/\//.test(h.link)) { a.href = h.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      li.append(a); list.append(li);
    }
    if (!d.headlines.length) list.append(el('li', 'muted', 'Kaynaklara ulaşılamadı.'));
    $('#newsMeta').textContent = `kaynaklar: ${d.sources.join(', ')}${d.failedSources.length ? ` · ulaşılamayan: ${d.failedSources.join(', ')}` : ''}`;
  } catch (e) { $('#newsList').innerHTML = ''; $('#newsList').append(el('li', 'muted', `Haberler alınamadı: ${e.message}`)); }
}

async function loadWeather() {
  const box = $('#weatherBox');
  try {
    const d = await api('/api/tools/weather');
    data.weather = d;
    box.innerHTML = '';
    const row = el('div', 'row');
    row.append(el('span', 'big', `${d.now.temp}°`));
    const info = el('div');
    info.append(el('div', null, d.now.condition));
    info.append(el('div', 'muted small', `hissedilen ${d.now.feels}° · nem %${d.now.humidity} · rüzgâr ${d.now.wind} km/s`));
    row.append(info); box.append(row);
    box.append(el('div', 'muted small', d.place));
    const days = el('div', 'days');
    const fmt = new Intl.DateTimeFormat('tr-TR', { weekday: 'short' });
    for (const day of d.days) {
      const c = el('div', 'day');
      c.append(el('div', 'muted', fmt.format(new Date(`${day.date}T12:00:00`))));
      c.append(el('div', null, `${day.max}° / ${day.min}°`));
      c.append(el('div', 'muted', day.condition));
      days.append(c);
    }
    box.append(days);
  } catch (e) { box.textContent = `Hava alınamadı: ${e.message}`; }
}

async function loadFx() {
  try {
    const d = await api('/api/tools/fx');
    data.fx = d;
    const tb = $('#fxTable tbody'); tb.innerHTML = '';
    for (const r of d.rates) {
      const tr = el('tr');
      tr.append(el('td', null, `${r.unit > 1 ? r.unit + ' ' : ''}${r.code}`));
      tr.append(el('td', 'muted small', r.name));
      tr.append(el('td', 'num', r.selling != null ? r.selling.toFixed(4) : '—'));
      tb.append(tr);
    }
    $('#fxMeta').textContent = `TCMB döviz satış · bülten ${d.bulletinDate}`;
  } catch (e) { $('#fxTable tbody').innerHTML = `<tr><td class="muted">Kurlar alınamadı</td></tr>`; }
}

function tickClock() {
  const now = new Date();
  $('#clockTime').textContent = now.toLocaleTimeString('tr-TR');
  $('#clockDate').textContent = now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

async function loadSecurity() {
  const box = $('#netBox');
  try {
    const d = await api('/api/security/netinfo');
    data.net = d;
    box.innerHTML = '';
    box.append(el('div', null, `makine: ${d.hostname}`));
    box.append(el('div', 'muted', d.platform));
    box.append(el('div', null, `yerel IPv4: ${d.localIPv4.join(', ') || '—'}`));
    for (const i of d.interfaces) {
      const addrs = i.addresses.filter((a) => a.family === 'IPv4' || !a.internal).map((a) => a.address).join(', ');
      if (addrs) box.append(el('div', 'iface muted', `${i.name}: ${addrs}`));
    }
  } catch (e) { box.textContent = `Ağ bilgisi alınamadı: ${e.message}`; }
  try {
    const list = await api('/api/security/integrations');
    const ul = $('#integrations'); ul.innerHTML = '';
    for (const it of list) ul.append(el('li', 'muted', `${it.name} — ${it.description} [${it.status}]`));
    if (!list.length) ul.append(el('li', 'muted', 'Henüz bağlı araç yok.'));
  } catch {}
}

$('#urlForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = $('#urlInput').value.trim();
  const out = $('#urlResult');
  if (!url) return;
  out.textContent = 'kontrol ediliyor…';
  try {
    const r = await api('/api/security/url-check', { method: 'POST', body: { url } });
    out.innerHTML = '';
    const v = el('div', 'verdict'); v.dataset.level = r.level;
    v.append(el('div', null, `${r.registeredDomain || url} → şüphe: ${r.level.toUpperCase()} (puan ${r.score})`));
    if (r.findings.length) {
      const ul = el('ul');
      r.findings.forEach((f) => ul.append(el('li', null, f.text)));
      v.append(ul);
    } else v.append(el('div', 'muted', 'Basit kurallarda şüphe bulunmadı (bu, güvenli olduğunun garantisi değildir).'));
    v.append(el('div', 'muted', r.method));
    out.append(v);
    announce(r.spoken, 'url_kontrol', []);
  } catch (err) { out.textContent = err.message; }
});

// Kart düğmeleri (fare, dokunma ve el kontrolü aynı yoldan gelir)
const actions = {
  'news-brief': () => ask('Gündemi özetle'),
  'weather-read': () => (data.weather ? announce(data.weather.spoken, 'hava_durumu', ['Open-Meteo']) : ask('Hava nasıl?')),
  'fx-read': () => (data.fx ? announce(data.fx.spoken, 'doviz_kurlari', ['TCMB']) : ask('Döviz kurları nedir?')),
  'clock-read': () => {
    const n = new Date();
    announce(`Saat ${n.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}. Bugün ${n.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}.`, 'saat_tarih', []);
  },
  'vision-ask': () => visionAsk(),
  'camera-toggle': () => toggleCamera().catch(() => {}),
  'hands-toggle': () => toggleHands(),
  'net-read': () => (data.net ? announce(data.net.spoken, 'yerel_ag_bilgisi', []) : loadSecurity()),
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (b && actions[b.dataset.action]) actions[b.dataset.action]();
});

// ── Açılış ────────────────────────────────────────────────────────
async function boot() {
  renderAll();
  tickClock(); setInterval(tickClock, 1000);
  try {
    const h = await api('/api/health');
    ui.badge.dataset.mode = h.brain.mode;
    ui.badge.textContent = h.brain.mode === 'gemini' ? `BEYİN: ${h.brain.model}` : 'BEYİN: DEMO';
    ui.badge.title = h.brain.mode === 'gemini' ? 'Google Gemini' : 'Gemini anahtarı yok: hazır cevaplar + anahtarsız gerçek veriler';
    setState('hazir');
  } catch (e) {
    ui.badge.textContent = 'BEYİN: BAĞLANTI YOK';
    setState('hata', `Sunucuya ulaşılamadı: ${e.message}`);
  }
  loadNews(); loadWeather(); loadFx(); loadSecurity();
  setInterval(loadNews, 10 * 60 * 1000);
  setInterval(loadFx, 30 * 60 * 1000);
  setInterval(loadWeather, 15 * 60 * 1000);
}
boot();
