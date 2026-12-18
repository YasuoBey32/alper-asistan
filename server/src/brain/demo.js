// DEMO beyni: Gemini anahtarı yokken basit niyet eşleme + gerçek (anahtarsız) veriler.
import { runTool } from '../tools/index.js';
import { briefingText } from '../tools/news.js';
import { config } from '../config.js';

const lower = (s) => s.toLocaleLowerCase('tr');

function cityFrom(text) {
  // "istanbul'da hava", "ankara için hava", "hava izmir"
  const m = text.match(/([a-zçğıöşü]+)['’]?(?:da|de|ta|te)\s+hava/i)
    || text.match(/([a-zçğıöşü]+)\s+için\s+hava/i)
    || text.match(/hava(?:\s+durumu)?\s+([a-zçğıöşü]{3,})/i);
  const stop = new Set(['bugün', 'yarın', 'şimdi', 'nasıl', 'durumu', 'şu', 'an', 'burada', 'dışarıda']);
  const c = m?.[1];
  return c && !stop.has(lower(c)) ? c : undefined;
}

const INTENTS = [
  {
    test: (t) => /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|tr|xyz|top|io|me|ly|zip|tk)\b)/i.test(t) && /(kontrol|güvenli|şüpheli|bak|incele|tara)/.test(t),
    run: async (t) => {
      const url = t.match(/(https?:\/\/\S+|www\.\S+|[a-z0-9.-]+\.[a-z]{2,}\S*)/i)?.[1];
      return ['url_kontrol', { url }];
    },
  },
  { test: (t) => /(gündem|haber|brifing|manşet)/.test(t), run: async () => ['gundem_brifingi', { perSource: 3 }] },
  { test: (t) => /(hava|sıcaklık|derece|yağmur|kar yağ)/.test(t), run: async (t) => ['hava_durumu', { city: cityFrom(t) }] },
  { test: (t) => /(kur|dolar|euro|avro|sterlin|döviz)/.test(t), run: async () => ['doviz_kurlari', {}] },
  { test: (t) => /(saat|tarih|bugün günlerden|hangi gün)/.test(t), run: async () => ['saat_tarih', {}] },
  { test: (t) => /(ip adres|yerel ağ|ağ bilgi|arayüz)/.test(t), run: async () => ['yerel_ag_bilgisi', {}] },
];

export async function askDemo(history, image) {
  const last = history.filter((m) => m.role === 'user').at(-1)?.text || '';
  const t = lower(last).replace(/^alper[,!. ]*/, '');

  if (image) {
    return { reply: 'Kamera karesini aldım ama görüntüyü yorumlamak için Gemini anahtarı gerekiyor. DEMO modundayım; server/.env içine GEMINI_API_KEY ekleyince ne gördüğümü anlatabilirim.', tools: [] };
  }
  for (const intent of INTENTS) {
    if (intent.test(t)) {
      const [name, args] = await intent.run(t);
      const result = await runTool(name, args);
      if (result?.error) return { reply: result.error, tools: [{ name, args, result }] };
      const reply = name === 'gundem_brifingi' ? briefingText(result, 2) : (result.spoken || result.error || 'Tamam.');
      return { reply, tools: [{ name, args, result }] };
    }
  }
  if (/^(merhaba|selam|hey|günaydın|iyi akşamlar|alper)\b/.test(t) || !t) {
    return { reply: `Merhaba ${config.userName}, ben ALPER. Şu an DEMO modundayım: gündem, hava, döviz, saat, yerel ağ bilgisi ve bağlantı kontrolü gerçek verilerle çalışıyor. Serbest sohbet için Gemini anahtarı ekleyebilirsin.`, tools: [] };
  }
  if (/(kimsin|nesin|ne yapabilirsin|yardım)/.test(t)) {
    return { reply: 'Ben ALPER, Türkçe sesli kişisel asistanınım. Bana gündemi, hava durumunu, döviz kurlarını, saati sorabilir, bir bağlantının şüpheli olup olmadığını kontrol ettirebilirsin. Kamera ve el kontrolü de arayüzde hazır.', tools: [] };
  }
  if (/(teşekkür|sağ ol|eyvallah)/.test(t)) return { reply: 'Rica ederim, buradayım.', tools: [] };
  return {
    reply: 'DEMO modunda serbest sohbeti anlayamıyorum. "Gündemi özetle", "Afyon\'da hava nasıl", "Dolar kaç", "Saat kaç" ya da "şu bağlantıyı kontrol et: ..." diyebilirsin. Gemini anahtarı ekleyince her şeyi konuşabiliriz.',
    tools: [],
  };
}
