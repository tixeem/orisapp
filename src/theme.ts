export const ACCENTS = {
  violet: '#7C6CF6',
  menthe: '#2EC4A0',
  corail: '#FF6B6B',
  ocean: '#3B9BFF',
  soleil: '#F5A524',
} as const;

export type AccentName = keyof typeof ACCENTS;

export const colors = {
  bg: '#0B1020',
  surface: '#141B2E',
  surface2: '#1C2540',
  border: '#26304D',
  text: '#F4F6FB',
  muted: '#8E98B5',
  faint: '#5B6684',
  good: '#3DDC97',
  warn: '#F5A524',
  bad: '#FF6B6B',
};

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };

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
