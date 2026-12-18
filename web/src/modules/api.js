// Sunucu ile konuşan ince katman. Erişim parolası açıksa x-alper-token başlığı eklenir.
const TOKEN_KEY = 'alper.token';

export async function api(path, { method = 'GET', body } = {}, retried = false) {
  const headers = { 'content-type': 'application/json' };
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers['x-alper-token'] = token;
  const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401 && !retried) {
    const t = window.prompt('ALPER erişim parolası:');
    if (t) {
      localStorage.setItem(TOKEN_KEY, t.trim());
      return api(path, { method, body }, true);
    }
  }
  const data = await res.json().catch(() => ({ error: `Sunucu yanıtı okunamadı (HTTP ${res.status}).` }));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
