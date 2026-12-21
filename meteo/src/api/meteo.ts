/** Météo via Open-Meteo : gratuit, sans clé, sans compte. */

export type Place = {
  id: string;
  name: string;
  region?: string;
  country?: string;
  lat: number;
  lon: number;
};

export type Kind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';

export type Hour = { time: string; temp: number; code: number; prob: number; isDay: boolean; visibility: number };
export type Day = {
  date: string; code: number; max: number; min: number; prob: number; rain: number;
  sunrise: string; sunset: string; uv: number;
};

export type Forecast = {
  /** Décalage horaire de la ville (s) : les heures renvoyées sont en heure locale de la ville. */
  offset: number;
  fetchedAt: number;
  current: {
    time: string; temp: number; feels: number; humidity: number; dew: number; isDay: boolean;
    code: number; wind: number; gusts: number; windDir: number; pressure: number; uv: number; precip: number;
  };
  hours: Hour[];
  days: Day[];
  /** Précipitations par quart d'heure (mm). */
  quarter: { time: string; mm: number }[];
};

const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const GEO = 'https://geocoding-api.open-meteo.com/v1/search';

async function getJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Erreur ${res.status}`);
  return res.json();
}

export async function forecast(lat: number, lon: number): Promise<Forecast> {
  const q = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    timezone: 'auto',
    forecast_days: '10',
    current: [
      'temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'dew_point_2m', 'is_day', 'weather_code',
      'wind_speed_10m', 'wind_gusts_10m', 'wind_direction_10m', 'pressure_msl', 'uv_index', 'precipitation',
    ].join(','),
    hourly: ['temperature_2m', 'weather_code', 'precipitation_probability', 'is_day', 'visibility'].join(','),
    daily: [
      'weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max',
      'precipitation_sum', 'sunrise', 'sunset', 'uv_index_max',
    ].join(','),
    minutely_15: 'precipitation',
  });
  const d = await getJson(`${FORECAST}?${q}`);
  const c = d.current ?? {};
  const h = d.hourly ?? {};
  const dy = d.daily ?? {};
  const m = d.minutely_15 ?? {};
  const n = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0);
  return {
    offset: n(d.utc_offset_seconds),
    fetchedAt: Date.now(),
    current: {
      time: c.time,
      temp: n(c.temperature_2m),
      feels: n(c.apparent_temperature),
      humidity: n(c.relative_humidity_2m),
      dew: n(c.dew_point_2m),
      isDay: c.is_day !== 0,
      code: n(c.weather_code),
      wind: n(c.wind_speed_10m),
      gusts: n(c.wind_gusts_10m),
      windDir: n(c.wind_direction_10m),
      pressure: n(c.pressure_msl),
      uv: n(c.uv_index),
      precip: n(c.precipitation),
    },
    hours: (h.time ?? []).map((t: string, i: number) => ({
      time: t,
      temp: n(h.temperature_2m?.[i]),
      code: n(h.weather_code?.[i]),
      prob: n(h.precipitation_probability?.[i]),
      isDay: h.is_day?.[i] !== 0,
      visibility: n(h.visibility?.[i]),
    })),
    days: (dy.time ?? []).map((t: string, i: number) => ({
      date: t,
      code: n(dy.weather_code?.[i]),
      max: n(dy.temperature_2m_max?.[i]),
      min: n(dy.temperature_2m_min?.[i]),
      prob: n(dy.precipitation_probability_max?.[i]),
      rain: n(dy.precipitation_sum?.[i]),
      sunrise: dy.sunrise?.[i] ?? '',
      sunset: dy.sunset?.[i] ?? '',
      uv: n(dy.uv_index_max?.[i]),
    })),
    quarter: (m.time ?? []).map((t: string, i: number) => ({ time: t, mm: n(m.precipitation?.[i]) })),
  };
}

export async function searchPlaces(name: string): Promise<Place[]> {
  if (name.trim().length < 2) return [];
  const q = new URLSearchParams({ name: name.trim(), count: '10', language: 'fr', format: 'json' });
  const d = await getJson(`${GEO}?${q}`);
  return (d.results ?? []).map((r: any) => ({
    id: String(r.id),
    name: r.name,
    region: r.admin1,
    country: r.country,
    lat: r.latitude,
    lon: r.longitude,
  }));
}

/* ---------- Temps local de la ville ---------- */

/** « Maintenant » dans le fuseau de la ville, exprimé comme une heure UTC (pour comparer aux heures d'Open-Meteo). */
export function cityNow(f: Forecast): number {
  return Date.now() + f.offset * 1000;
}
export function localMs(iso: string): number {
  return Date.parse(iso.length === 16 ? `${iso}:00Z` : `${iso}Z`);
}
export function hhmm(iso: string): string {
  return iso.slice(11, 16);
}

/* ---------- Codes météo (OMM) ---------- */

export function kindOf(code: number): Kind {
  if (code === 0 || code === 1) return 'clear';
  if (code === 2) return 'partly';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloudy';
}

const LABELS: Record<number, string> = {
  0: 'Ciel dégagé', 1: 'Plutôt dégagé', 2: 'Partiellement nuageux', 3: 'Couvert',
  45: 'Brouillard', 48: 'Brouillard givrant',
  51: 'Bruine légère', 53: 'Bruine', 55: 'Bruine dense', 56: 'Bruine verglaçante', 57: 'Bruine verglaçante',
  61: 'Pluie faible', 63: 'Pluie', 65: 'Forte pluie', 66: 'Pluie verglaçante', 67: 'Pluie verglaçante',
  71: 'Neige faible', 73: 'Neige', 75: 'Fortes chutes de neige', 77: 'Grains de neige',
  80: 'Averses', 81: 'Averses', 82: 'Fortes averses', 85: 'Averses de neige', 86: 'Fortes averses de neige',
  95: 'Orage', 96: 'Orage et grêle', 99: 'Orage et grêle',
};

export function labelOf(code: number, isDay = true): string {
  if (!isDay && (code === 0 || code === 1)) return code === 0 ? 'Nuit claire' : 'Plutôt dégagé';
  return LABELS[code] ?? 'Nuageux';
}

export function isWet(k: Kind) {
  return k === 'rain' || k === 'drizzle' || k === 'snow' || k === 'storm';
}

/* ---------- Petits textes ---------- */

export const DAYS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
export const DAYS_LONG = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

export function dayName(date: string, i: number): string {
  if (i === 0) return "Aujourd'hui";
  return DAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
}

export function windDirName(deg: number): string {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return names[Math.round(((deg % 360) / 45)) % 8];
}

export function uvLevel(uv: number): string {
  if (uv < 3) return 'Faible';
  if (uv < 6) return 'Modéré';
  if (uv < 8) return 'Élevé';
  if (uv < 11) return 'Très élevé';
  return 'Extrême';
}

export function deg(v: number) {
  const r = Math.round(v);
  return `${Object.is(r, -0) ? 0 : r}°`;
}

/** Résumé en une phrase des prochaines heures. */
export function summary(f: Forecast): string {
  const now = cityNow(f);
  const next = f.hours.filter((h) => localMs(h.time) > now).slice(0, 12);
  const curKind = kindOf(f.current.code);
  const label = labelOf(f.current.code, f.current.isDay);
  if (isWet(curKind)) {
    const stop = next.find((h) => !isWet(kindOf(h.code)) && h.prob < 40);
    return stop ? `${label} jusqu'à ${parseInt(hhmm(stop.time), 10)} h environ.` : `${label} dans les prochaines heures.`;
  }
  const wet = next.find((h) => isWet(kindOf(h.code)) && h.prob >= 40);
  if (wet) {
    const what = kindOf(wet.code) === 'snow' ? 'Neige' : kindOf(wet.code) === 'storm' ? 'Orages' : 'Pluie';
    return `${label}. ${what} attendue vers ${parseInt(hhmm(wet.time), 10)} h.`;
  }
  if (f.current.gusts >= 50) return `${label}. Rafales jusqu'à ${Math.round(f.current.gusts)} km/h.`;
  const later = next.find((h) => kindOf(h.code) !== curKind);
  if (later) return `${label} maintenant, ${labelOf(later.code, later.isDay).toLowerCase()} vers ${parseInt(hhmm(later.time), 10)} h.`;
  return `${label} pour les prochaines heures.`;
}

/** Couleur d'une température (pour les barres min/max). */
export function tempColor(t: number): string {
  const stops: [number, string][] = [
    [-10, '#8E8CF8'], [0, '#5AC8FA'], [8, '#64D2FF'], [14, '#5BD68A'], [20, '#FFD60A'], [26, '#FF9F0A'], [32, '#FF453A'],
  ];
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1];
      const [t1, c1] = stops[i];
      return mix(c0, c1, (t - t0) / (t1 - t0));
    }
  }
  return stops[stops.length - 1][1];
}

function mix(a: string, b: string, k: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}
