// Hava durumu: Open-Meteo (anahtarsız). https://open-meteo.com
import { fetchJson, cached } from '../lib/http.js';
import { config } from '../config.js';

const WMO = {
  0: 'açık', 1: 'çoğunlukla açık', 2: 'parçalı bulutlu', 3: 'kapalı',
  45: 'sisli', 48: 'kırağılı sis', 51: 'hafif çisenti', 53: 'çisenti', 55: 'yoğun çisenti',
  56: 'dondurucu çisenti', 57: 'yoğun dondurucu çisenti',
  61: 'hafif yağmurlu', 63: 'yağmurlu', 65: 'şiddetli yağmurlu', 66: 'dondurucu yağmur', 67: 'şiddetli dondurucu yağmur',
  71: 'hafif karlı', 73: 'karlı', 75: 'yoğun karlı', 77: 'kar taneli',
  80: 'hafif sağanak', 81: 'sağanak', 82: 'şiddetli sağanak', 85: 'kar sağanağı', 86: 'yoğun kar sağanağı',
  95: 'gök gürültülü fırtına', 96: 'dolulu fırtına', 99: 'şiddetli dolulu fırtına',
};

async function geocode(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=tr&format=json`;
  const data = await fetchJson(url);
  const r = data?.results?.[0];
  if (!r) throw new Error(`"${city}" adlı yer bulunamadı`);
  return { name: r.name, admin: r.admin1, country: r.country, lat: r.latitude, lon: r.longitude };
}

export async function getWeather({ city } = {}) {
  const q = (city || config.defaultCity).trim();
  return cached(`wx:${q.toLocaleLowerCase('tr')}`, 10 * 60 * 1000, async () => {
    const place = await geocode(q);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
      `&forecast_days=3&timezone=${encodeURIComponent(config.timezone)}`;
    const d = await fetchJson(url);
    const c = d.current;
    const days = d.daily.time.map((t, i) => ({
      date: t,
      max: Math.round(d.daily.temperature_2m_max[i]),
      min: Math.round(d.daily.temperature_2m_min[i]),
      rainChance: d.daily.precipitation_probability_max?.[i] ?? null,
      condition: WMO[d.daily.weather_code[i]] ?? 'bilinmiyor',
    }));
    const now = {
      temp: Math.round(c.temperature_2m),
      feels: Math.round(c.apparent_temperature),
      humidity: c.relative_humidity_2m,
      wind: Math.round(c.wind_speed_10m),
      condition: WMO[c.weather_code] ?? 'bilinmiyor',
      observedAt: c.time,
    };
    return {
      place: [place.name, place.admin && place.admin !== place.name ? place.admin : null, place.country].filter(Boolean).join(', '),
      now,
      days,
      source: 'Open-Meteo',
      spoken: `${place.name} için hava raporu: şu an ${now.temp} derece, hava ${now.condition}. Hissedilen ${now.feels} derece. Bugün en yüksek ${days[0].max}, en düşük ${days[0].min} derece bekleniyor.`,
    };
  });
}
