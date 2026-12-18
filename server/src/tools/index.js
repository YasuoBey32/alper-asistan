// Araç kayıt defteri: Gemini function calling bildirimleri + uygulayıcılar tek yerde.
import { getNewsBriefing } from './news.js';
import { getWeather } from './weather.js';
import { getFxRates } from './fx.js';
import { getDateTime } from './clock.js';
import { getLocalNetworkInfo } from '../security/netinfo.js';
import { checkUrl } from '../security/urlcheck.js';

export const tools = {
  gundem_brifingi: {
    description: 'Türkçe haber kaynaklarının (TRT Haber, Anadolu Ajansı, BBC Türkçe, DW Türkçe, Hürriyet) RSS akışlarından güncel başlıkları getirir. Gündem, haberler, brifing istendiğinde kullan.',
    parameters: {
      type: 'object',
      properties: {
        perSource: { type: 'integer', description: 'Kaynak başına başlık sayısı (1-10, varsayılan 4)' },
      },
    },
    run: (a) => getNewsBriefing(a),
  },
  hava_durumu: {
    description: 'Bir şehrin anlık hava durumunu ve 3 günlük tahminini getirir (Open-Meteo). Şehir verilmezse varsayılan şehir kullanılır.',
    parameters: {
      type: 'object',
      properties: { city: { type: 'string', description: 'Şehir adı, örn. Afyonkarahisar, İstanbul' } },
    },
    run: (a) => getWeather(a),
  },
  doviz_kurlari: {
    description: 'TCMB gösterge döviz kurlarını getirir (dolar, euro, sterlin vb. Türk lirası karşılığı).',
    parameters: {
      type: 'object',
      properties: {
        codes: { type: 'array', items: { type: 'string' }, description: 'İsteğe bağlı para birimi kodları, örn. ["USD","EUR"]' },
      },
    },
    run: (a) => getFxRates(a),
  },
  saat_tarih: {
    description: 'Şu anki saati, tarihi ve günü verir (kullanıcının saat dilimiyle).',
    parameters: { type: 'object', properties: {} },
    run: () => getDateTime(),
  },
  yerel_ag_bilgisi: {
    description: 'ALPER sunucusunun çalıştığı bilgisayarın yerel ağ bilgisini (yerel IP, ağ arayüzleri) verir. Tarama yapmaz.',
    parameters: { type: 'object', properties: {} },
    run: () => getLocalNetworkInfo(),
  },
  url_kontrol: {
    description: 'Bir bağlantının oltalama/şüpheli olup olmadığını basit kurallarla (punycode, IP adresli URL, şüpheli uzantı, çok alt alan, marka taklidi) kontrol eder. Siteye bağlanmaz.',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'Kontrol edilecek adres' } },
      required: ['url'],
    },
    run: (a) => checkUrl(a.url),
  },
};

export const functionDeclarations = Object.entries(tools).map(([name, t]) => ({
  name, description: t.description, parameters: t.parameters,
}));

export async function runTool(name, args = {}) {
  const tool = tools[name];
  if (!tool) return { error: `Bilinmeyen araç: ${name}` };
  try {
    return await tool.run(args || {});
  } catch (e) {
    return { error: `${name} çalışırken hata: ${e.message}` };
  }
}
