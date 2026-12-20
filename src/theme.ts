import type { TextStyle } from 'react-native';

export const ACCENTS = {
  indigo: '#6D7CFF',
  violet: '#9B7BFF',
  ocean: '#3FA2F6',
  menthe: '#2BC9A4',
  corail: '#FF7369',
} as const;

export type AccentName = keyof typeof ACCENTS;

export const ACCENT_LABELS: Record<AccentName, string> = {
  indigo: 'Indigo',
  violet: 'Violet',
  ocean: 'Océan',
  menthe: 'Menthe',
  corail: 'Corail',
};

export const colors = {
  bg: '#080B16',
  surface: '#10152A',
  surface2: '#171D35',
  surface3: '#1F2643',
  border: '#FFFFFF12',
  borderStrong: '#FFFFFF1F',
  text: '#F3F5FB',
  muted: '#8B93AD',
  faint: '#555E7A',
  good: '#34D399',
  warn: '#FBBF24',
  bad: '#F87171',
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

/** Échelle typographique. */
export const type = {
  display: { fontSize: 44, fontWeight: '700', letterSpacing: -1.6 },
  largeTitle: { fontSize: 30, fontWeight: '700', letterSpacing: -0.8 },
  title: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  headline: { fontSize: 16, fontWeight: '600', letterSpacing: -0.1 },
  body: { fontSize: 15, fontWeight: '400' },
  callout: { fontSize: 14, fontWeight: '400' },
  caption: { fontSize: 12, fontWeight: '500' },
  overline: { fontSize: 11, fontWeight: '600', letterSpacing: 1.1, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

export type TypeName = keyof typeof type;

/** Couleur d'une moyenne /20. */
export function gradeColor(v: number | null | undefined): string {
  if (v == null) return colors.muted;
  if (v >= 14) return colors.good;
  if (v >= 10) return colors.warn;
  return colors.bad;
}

/** Ajoute de la transparence à une couleur hexadécimale (#RRGGBB). */
export function alpha(hex: string, a: number): string {
  const n = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex.slice(0, 7)}${n}`;
}

/** Initiales à partir d'un nom ("Mme Claire Roux" -> "CR"). */
export function initials(name: string): string {
  const words = name
    .replace(/^(M\.|Mme|Mlle|Mr|Mrs|Ms)\s+/i, '')
    .split(/[\s-]+/)
    .filter(Boolean);
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase() || '?';
}

/** Couleur stable dérivée d'un texte (pour les avatars d'expéditeurs, matières…). */
export function hashColor(s: string): string {
  const palette = ['#6D7CFF', '#9B7BFF', '#3FA2F6', '#2BC9A4', '#FF7369', '#F59E0B', '#EC4899', '#14B8A6'];
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}
