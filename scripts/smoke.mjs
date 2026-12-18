// Çalışan sunucuya hızlı duman testi: npm run check  (önce npm start ya da npm run dev ile başlat)
const base = process.env.ALPER_URL || `http://127.0.0.1:${process.env.PORT || 3001}`;
const token = process.env.ACCESS_TOKEN || '';
const headers = { 'content-type': 'application/json', ...(token ? { 'x-alper-token': token } : {}) };

const checks = [
  ['sağlık', 'GET', '/api/health', null, (d) => d.ok && `beyin: ${d.brain.mode}${d.brain.model ? ' / ' + d.brain.model : ''}`],
  ['saat', 'GET', '/api/tools/time', null, (d) => d.time && d.spoken],
  ['hava', 'GET', '/api/tools/weather', null, (d) => d.now && d.spoken],
  ['döviz', 'GET', '/api/tools/fx', null, (d) => d.rates?.length && `${d.rates.length} kur, bülten ${d.bulletinDate}`],
  ['gündem', 'GET', '/api/tools/news?perSource=2', null, (d) => d.headlines?.length && `${d.headlines.length} başlık · ${d.sources.join(', ')}`],
  ['yerel ağ', 'GET', '/api/security/netinfo', null, (d) => d.interfaces && d.spoken],
  ['url kontrol', 'POST', '/api/security/url-check', { url: 'http://192.168.1.1/giris' }, (d) => d.ok && `şüphe ${d.level} (${d.score})`],
  ['sohbet', 'POST', '/api/chat', { messages: [{ role: 'user', text: 'Alper saat kaç' }] }, (d) => d.reply],
];

let fail = 0;
for (const [name, method, path, body, ok] of checks) {
  try {
    const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json();
    const msg = res.ok && ok(data);
    if (!msg) throw new Error(data.error || `HTTP ${res.status}`);
    console.log(`✔ ${name.padEnd(12)} ${String(msg).slice(0, 110)}`);
  } catch (e) {
    fail++;
    console.log(`✖ ${name.padEnd(12)} ${e.message}`);
  }
}
console.log(fail ? `\n${fail} kontrol başarısız.` : '\nHepsi tamam.');
process.exit(fail ? 1 : 0);
