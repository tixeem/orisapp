/** Météo Open-Meteo : gratuite et sans clé, comme dans Azur. */
const LABELS: [number[], string][] = [
  [[0], 'ciel dégagé'], [[1], 'plutôt dégagé'], [[2], 'partiellement nuageux'], [[3], 'couvert'], [[45, 48], 'brouillard'],
  [[51, 53, 55, 56, 57], 'bruine'], [[61, 63, 65, 66, 67], 'pluie'], [[71, 73, 75, 77], 'neige'],
  [[80, 81, 82], 'averses'], [[85, 86], 'averses de neige'], [[95, 96, 99], 'orage'],
];
const label = (code: number) => LABELS.find(([c]) => c.includes(code))?.[1] ?? 'temps variable';

async function getJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('la météo ne répond pas');
  return res.json();
}

export async function weather(city: string): Promise<string> {
  const geo = await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=fr`);
  const p = geo.results?.[0];
  if (!p) return `Ville introuvable : ${city}.`;
  const w = await getJson(
    `https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&timezone=auto&forecast_days=7`
    + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  );
  const r = Math.round;
  const days = w.daily.time.map((d: string, i: number) =>
    `${d} : ${label(w.daily.weather_code[i])}, ${r(w.daily.temperature_2m_min[i])} à ${r(w.daily.temperature_2m_max[i])} °C, pluie ${w.daily.precipitation_probability_max[i] ?? 0} %`);
  return `${p.name} (${[p.admin2, p.country].filter(Boolean).join(', ')}). Maintenant : ${label(w.current.weather_code)}, ${r(w.current.temperature_2m)} °C, `
    + `ressenti ${r(w.current.apparent_temperature)} °C, vent ${r(w.current.wind_speed_10m)} km/h.\nPrévisions :\n${days.join('\n')}`;
}
