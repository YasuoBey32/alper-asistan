import { config } from '../config.js';

export function getDateTime() {
  const now = new Date();
  const tz = config.timezone;
  const fmt = (o) => new Intl.DateTimeFormat('tr-TR', { timeZone: tz, ...o }).format(now);
  return {
    timezone: tz,
    date: fmt({ day: 'numeric', month: 'long', year: 'numeric' }),
    weekday: fmt({ weekday: 'long' }),
    time: fmt({ hour: '2-digit', minute: '2-digit' }),
    iso: now.toISOString(),
    spoken: `Saat ${fmt({ hour: '2-digit', minute: '2-digit' })}. Bugün ${fmt({ day: 'numeric', month: 'long', year: 'numeric' })}, ${fmt({ weekday: 'long' })}.`,
  };
}
