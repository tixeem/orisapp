const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Décode du base64 en texte UTF-8 (École Directe encode les contenus ainsi). */
/** Encode une chaîne ASCII en base64. */
export function encodeAsciiBase64(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 3) {
    const a = input.charCodeAt(i);
    const b = i + 1 < input.length ? input.charCodeAt(i + 1) : NaN;
    const c = i + 2 < input.length ? input.charCodeAt(i + 2) : NaN;
    const n = (a << 16) | ((b || 0) << 8) | (c || 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += Number.isNaN(b) ? '=' : B64[(n >> 6) & 63];
    out += Number.isNaN(c) ? '=' : B64[n & 63];
  }
  return out;
}

export function decodeBase64(input: string | null | undefined): string {
  if (!input) return '';
  const clean = input.replace(/[^A-Za-z0-9+/]/g, '');
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of clean) {
    buffer = (buffer << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    let cp: number;
    if (b < 0x80) cp = b;
    else if (b >= 0xf0) cp = ((b & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
    else if (b >= 0xe0) cp = ((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
    else if (b >= 0xc0) cp = ((b & 0x1f) << 6) | (bytes[i++] & 0x3f);
    else cp = 0xfffd;
    out += String.fromCodePoint(cp);
  }
  return out;
}

const ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", eacute: 'é', egrave: 'è',
  ecirc: 'ê', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', ucirc: 'û', ugrave: 'ù',
  icirc: 'î', iuml: 'ï', euml: 'ë', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', hellip: '…',
  Eacute: 'É', Agrave: 'À', oelig: 'œ', euro: '€', deg: '°', ndash: '–', mdash: '—',
};

/** Transforme du HTML simple en texte lisible. */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h\d)>/gi, '\n\n')
    .replace(/<\/(div|li|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-zA-Z]+);/g, (m, name) => ENTITIES[name] ?? m)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** "15,5" -> 15.5 ; renvoie null si ce n'est pas un nombre. */
export function parseFrNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  const s = v.trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

export function formatAvg(v: number | null | undefined, digits = 2): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return v.toFixed(digits).replace('.', ',');
}

const SUBJECT_NAMES: [RegExp, string][] = [
  [/^MATH/, 'Mathématiques'],
  [/^FRAN/, 'Français'],
  [/^HIST.*G[EÉ]O|^HISTOIRE-G/, 'Histoire-Géographie'],
  [/^(ANGLAIS|AGL)/, 'Anglais'],
  [/^(ESPAGNOL|ESP)/, 'Espagnol'],
  [/^(ALLEMAND|ALL)/, 'Allemand'],
  [/^ITALIEN/, 'Italien'],
  [/^LATIN/, 'Latin'],
  [/^GREC/, 'Grec'],
  [/^(SCIENCES? VIE|SVT)/, 'SVT'],
  [/^(PHYSIQUE|PH-CH|PHY)/, 'Physique-Chimie'],
  [/^(ED\.?\s*PHYSIQUE|EPS)/, 'EPS'],
  [/^TECHNO/, 'Technologie'],
  [/^(ARTS PLA|ARTS PLASTIQUES)/, 'Arts plastiques'],
  [/^(EDUCATION MUSICALE|ED\.?\s*MUSIC|MUSIQUE)/, 'Éducation musicale'],
  [/^(ENS\.? MORAL|EMC|ENSEIGNEMT MORAL)/, 'EMC'],
  [/^PHILO/, 'Philosophie'],
  [/^(SC\.? ECONO|SES)/, 'SES'],
  [/^NSI/, 'NSI'],
  [/^SNT/, 'SNT'],
  [/^ENSEIGN.*SCIENTIFIQUE/, 'Enseignement scientifique'],
  [/^VIE DE CLASSE/, 'Vie de classe'],
];

/** "MATHEMATIQUES" -> "Mathématiques" ; autre texte tout en majuscules -> "Première lettre en majuscule". */
export function prettySubject(name: string | null | undefined): string {
  const raw = (name ?? '').trim();
  if (!raw) return '';
  const up = raw.toUpperCase();
  for (const [re, label] of SUBJECT_NAMES) if (re.test(up)) return label;
  if (raw !== up) return raw;
  const lower = raw.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** "M. PETIT" -> "M. Petit", "Mme MARTIN-ROUX" -> "Mme Martin-Roux". */
export function prettyPerson(name: string | null | undefined): string {
  return (name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[A-ZÀ-ÖØ-Þ]{2,}/g, (w) => w.charAt(0) + w.slice(1).toLowerCase());
}
