// URL şüphe kontrolü: sadece metin üzerinden basit kurallar. Adrese hiçbir istek atılmaz.
// Bu bir ön elemedir; "düşük risk" sonucu sitenin güvenli olduğu anlamına gelmez.

const SUSPICIOUS_TLDS = new Set([
  'zip', 'mov', 'xyz', 'top', 'tk', 'ml', 'ga', 'cf', 'gq', 'click', 'country', 'kim', 'work',
  'rest', 'fit', 'loan', 'cam', 'buzz', 'icu', 'cyou', 'monster', 'sbs', 'lol', 'quest', 'bond',
]);
const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'cutt.ly', 'is.gd', 'ow.ly', 'rebrand.ly', 'shorturl.at', 't.ly', 'rb.gy']);
const SECOND_LEVEL = new Set(['com', 'net', 'org', 'gov', 'edu', 'gen', 'av', 'bel', 'k12', 'co', 'ac', 'biz', 'info', 'web', 'tv']);
const BRANDS = ['edevlet', 'turkiye', 'garanti', 'ziraat', 'akbank', 'isbank', 'yapikredi', 'halkbank', 'vakifbank',
  'enpara', 'papara', 'paypal', 'apple', 'icloud', 'google', 'microsoft', 'instagram', 'facebook', 'whatsapp',
  'netflix', 'trendyol', 'hepsiburada', 'ptt', 'aras', 'yurtici', 'sahibinden', 'binance', 'steam'];
const LURE_WORDS = ['login', 'signin', 'verify', 'secure', 'update', 'account', 'giris', 'dogrula', 'dogrulama',
  'sifre', 'hesap', 'odeme', 'iade', 'kampanya', 'hediye', 'ceza', 'borc'];

const isIPv4 = (h) => /^\d{1,3}(\.\d{1,3}){3}$/.test(h);
const isIPv6 = (h) => h.startsWith('[') || h.includes(':');

function registeredDomain(labels) {
  if (labels.length >= 3 && SECOND_LEVEL.has(labels.at(-2)) && labels.at(-1).length === 2) return labels.slice(-3).join('.');
  return labels.slice(-2).join('.');
}

export function checkUrl(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return { ok: false, error: 'Kontrol edilecek bir adres yazmadın.' };
  let url;
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw);
  try {
    url = new URL(hasScheme ? raw : `https://${raw}`);
  } catch {
    if (/xn--/i.test(raw)) {
      const text = 'Alan adı bozuk punycode (xn--) içeriyor; tarayıcıların bile açamayacağı, büyük olasılıkla taklit bir adres.';
      return {
        ok: true, input: raw, normalized: null, host: null, registeredDomain: null, score: 4, level: 'yüksek',
        findings: [{ score: 4, text }], method: 'Yalnızca adres metni incelendi; siteye bağlanılmadı.',
        spoken: `Şüphe seviyesi yüksek. ${text}`,
      };
    }
    return { ok: false, error: 'Bu geçerli bir URL gibi görünmüyor.' };
  }
  const findings = [];
  const add = (score, text) => findings.push({ score, text });
  const host = url.hostname.toLowerCase();
  const labels = host.replace(/^\[|\]$/g, '').split('.').filter(Boolean);
  const tld = labels.at(-1) || '';
  const rawHost = raw.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').split(/[/?#]/)[0];

  if (!['http:', 'https:'].includes(url.protocol)) add(2, `Alışılmadık protokol: ${url.protocol}`);
  else if (hasScheme && url.protocol === 'http:') add(1, 'Şifresiz bağlantı (http). Girilen bilgiler açıkta gidebilir.');
  if (isIPv4(host) || isIPv6(host)) add(3, 'Alan adı yerine doğrudan IP adresi kullanılmış.');
  if (labels.some((l) => l.startsWith('xn--'))) add(3, 'Punycode (xn--) alan adı: benzer görünen harflerle taklit olabilir.');
  else if (/[^\x00-\x7F]/.test(rawHost)) add(3, 'Alan adında ASCII dışı karakter var: benzer harf (homograf) taklidi olabilir.');
  if (SUSPICIOUS_TLDS.has(tld)) add(2, `Oltalamada sık görülen uzantı: .${tld}`);
  if (!isIPv4(host) && labels.length >= 5) add(2, `Çok fazla alt alan adı (${labels.length} parça).`);
  if (url.username || url.password || rawHost.includes('@')) add(3, 'Adreste "@" var: tarayıcı @ işaretinden sonraki siteye gider.');
  if (url.port && !['80', '443'].includes(url.port)) add(1, `Standart dışı port: ${url.port}`);
  if ((host.replace(/xn--/g, '').match(/-/g) || []).length >= 3) add(1, 'Alan adında çok sayıda tire var.');
  if (raw.length > 120) add(1, `Adres çok uzun (${raw.length} karakter).`);
  if (SHORTENERS.has(host)) add(1, 'Kısaltılmış bağlantı: gerçek hedef görünmüyor.');

  const reg = isIPv4(host) ? host : registeredDomain(labels);
  const regName = reg.split('.')[0];
  const brandHit = BRANDS.find((b) => host.replace(/[-.]/g, '').includes(b) && !regName.replace(/-/g, '').startsWith(b) && regName !== b);
  if (brandHit) add(2, `"${brandHit}" adı geçiyor ama asıl alan adı ${reg}: marka taklidi olabilir.`);
  const pathLower = (url.pathname + url.search).toLowerCase();
  const lure = LURE_WORDS.filter((w) => pathLower.includes(w));
  if (lure.length) add(1, `Yol kısmında yem kelimeler: ${lure.slice(0, 4).join(', ')}`);

  const score = findings.reduce((s, f) => s + f.score, 0);
  const level = score >= 4 ? 'yüksek' : score >= 2 ? 'orta' : 'düşük';
  const spoken = findings.length
    ? `${reg} için şüphe seviyesi ${level}, puan ${score}. ${findings.map((f) => f.text).join(' ')}`
    : `${reg} için basit kurallarda bir şüphe bulmadım. Yine de bu, sitenin güvenli olduğunu garanti etmez.`;
  return {
    ok: true,
    input: raw,
    normalized: url.href,
    host,
    registeredDomain: reg,
    score,
    level,
    findings,
    method: 'Yalnızca adres metni incelendi; siteye bağlanılmadı.',
    spoken,
  };
}
