// Döviz kurları: TCMB gösterge kurları (today.xml, anahtarsız).
import { XMLParser } from 'fast-xml-parser';
import { fetchText, cached } from '../lib/http.js';

const TCMB_URL = 'https://www.tcmb.gov.tr/kurlar/today.xml';
const SPOKEN = { USD: 'dolar', EUR: 'euro', GBP: 'sterlin' };
const WANTED = ['USD', 'EUR', 'GBP', 'CHF', 'JPY', 'SAR', 'RUB', 'CNY'];

const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

export async function getFxRates({ codes } = {}) {
  const all = await cached('fx', 15 * 60 * 1000, async () => {
    const xml = await fetchText(TCMB_URL);
    const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' }).parse(xml);
    const root = doc.Tarih_Date;
    const list = [].concat(root.Currency || []);
    const rates = list
      .filter((c) => WANTED.includes(c.CurrencyCode))
      .map((c) => ({
        code: c.CurrencyCode,
        name: String(c.Isim).trim(),
        unit: Number(c.Unit) || 1,
        buying: num(c.ForexBuying),
        selling: num(c.ForexSelling),
      }));
    return { bulletinDate: root.Tarih, bulletinNo: root.Bulten_No, rates };
  });
  const want = (codes || []).map((c) => String(c).toUpperCase()).filter(Boolean);
  const rates = want.length ? all.rates.filter((r) => want.includes(r.code)) : all.rates;
  const pick = (code) => rates.find((r) => r.code === code);
  const parts = ['USD', 'EUR', 'GBP'].map(pick).filter(Boolean)
    .map((r) => `${SPOKEN[r.code]} ${r.selling?.toFixed(2).replace('.', ',')} lira`);
  return {
    ...all,
    rates,
    source: 'TCMB gösterge kurları',
    note: 'TCMB kurları iş günlerinde 15:30 civarı yayımlanır; hafta sonu son bülten gösterilir.',
    spoken: parts.length
      ? `TCMB'nin ${all.bulletinDate} tarihli bültenine göre döviz satış kurları: ${parts.join(', ')}.`
      : `TCMB ${all.bulletinDate} bülteni alındı.`,
  };
}
