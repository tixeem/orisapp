import type { TextStyle } from 'react-native';

export const ACCENTS = {
  indigo: '#3D7BFA',
  violet: '#8E7CF0',
  ocean: '#2CB5C8',
  menthe: '#34C77B',
  corail: '#F2545B',
} as const;

export type AccentName = keyof typeof ACCENTS;

/** Texte lisible (noir ou blanc) sur une couleur de fond #RRGGBB. */
export function textOn(bg: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(bg);
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16);
  const lin = (c: number) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.45 ? '#000000' : '#FFFFFF';
}

export const ACCENT_LABELS: Record<AccentName, string> = {
  indigo: 'Encre',
  violet: 'Violet',
  ocean: 'Sarcelle',
  menthe: 'Vert',
  corail: 'Rouge',
};

/** Couleurs système iOS (mode sombre, listes groupées). */
export const colors = {
  bg: '#000000',
  surface: '#1C1C1E',
  surface2: '#2C2C2E',
  surface3: '#3A3A3C',
  border: '#FFFFFF14',
  borderStrong: '#38383A',
  text: '#FFFFFF',
  muted: '#98989F',
  faint: '#636366',
  good: '#30D158',
  warn: '#FF9F0A',
  bad: '#FF453A',
};

export const radius = { sm: 8, md: 12, lg: 14, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

/** Échelle typographique. */
export const type = {
  display: { fontSize: 48, fontWeight: '600', letterSpacing: -1.2 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: 0.3 },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: 0.2 },
  headline: { fontSize: 17, fontWeight: '600', letterSpacing: -0.4 },
  /** Réponses d'Oris : un peu plus grandes que le reste. */
  speech: { fontSize: 19, fontWeight: '400', letterSpacing: -0.35, lineHeight: 28 },
  body: { fontSize: 17, fontWeight: '400', letterSpacing: -0.4 },
  callout: { fontSize: 15, fontWeight: '400', letterSpacing: -0.2 },
  caption: { fontSize: 13, fontWeight: '400' },
  /** En-tête de groupe, en minuscules (pas de capitales espacées). */
  overline: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2 },
} satisfies Record<string, TextStyle>;

export type TypeName = keyof typeof type;

/** Ajoute de la transparence à une couleur hexadécimale (#RRGGBB). */
export function alpha(hex: string, a: number): string {
  const n = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex.slice(0, 7)}${n}`;
}

/** Décale la teinte d'une couleur #RRGGBB (en degrés) et l'éclaircit (0 à 1). */
export function shift(hex: string, degrees: number, light = 0): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const H = (((h * 60 + degrees) % 360) + 360) % 360;
  const L = l + (1 - l) * light;
  const a = s * Math.min(L, 1 - L);
  const f = (k: number) => {
    const x = (k + H / 30) % 12;
    return Math.round(255 * (L - a * Math.max(-1, Math.min(x - 3, 9 - x, 1)))).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
