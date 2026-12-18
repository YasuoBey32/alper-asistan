// Konuşma geçmişi tarayıcıda (localStorage) tutulur. Görseller asla kaydedilmez.
const KEY = 'alper.history.v1';
const MAX = 200;

export const history = {
  load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
  },
  save(list) {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
  },
  clear() { localStorage.removeItem(KEY); },
};
