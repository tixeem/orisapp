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

/** Couleur d'accent d'un profil (couleur prédéfinie ou personnalisée). */
export function accentOf(p?: { accent?: string; customAccent?: string } | null): string {
  if (p?.accent === 'custom' && p.customAccent && /^#[0-9a-f]{6}$/i.test(p.customAccent)) return p.customAccent;
  return ACCENTS[(p?.accent ?? 'indigo') as AccentName] ?? ACCENTS.indigo;
}

export const ACCENT_LABELS: Record<AccentName, string> = {
  indigo: 'Encre',
  violet: 'Violet',
  ocean: 'Sarcelle',
  menthe: 'Vert',
  corail: 'Rouge',
};

/**
 * Gris légèrement bleutés, du plus profond au plus proche : chaque niveau
 * s'éclaircit d'un cran régulier, ce qui donne la profondeur sans bordures.
 */
export const colors = {
  bg: '#07080B',
  surface: '#15171C',
  surface2: '#20232A',
  surface3: '#2E323C',
  border: '#FFFFFF12',
  borderStrong: '#292D36',
  text: '#F5F7FA',
  muted: '#9BA3B2',
  faint: '#667080',
  good: '#3DD68C',
  warn: '#FFB13D',
  bad: '#FF6161',
};

export const radius = { sm: 8, md: 12, lg: 14, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

/** Échelle typographique. */
export const type = {
  display: { fontSize: 48, fontWeight: '600', letterSpacing: -1.2 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: 0.3 },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: 0.2 },
  headline: { fontSize: 17, fontWeight: '600', letterSpacing: -0.4 },
  body: { fontSize: 17, fontWeight: '400', letterSpacing: -0.4 },
  callout: { fontSize: 15, fontWeight: '400', letterSpacing: -0.2 },
  caption: { fontSize: 13, fontWeight: '400' },
  /** En-tête de groupe, en minuscules (pas de capitales espacées). */
  overline: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2 },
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
  const palette = ['#5E9BFF', '#A08CFF', '#4FC3D9', '#5FD08A', '#FF8A65', '#F5B841', '#F27BA6', '#8FB3D9'];
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}
