import type { UiIconName } from '../components/WeatherIcon';

export type SectionId =
  | 'heures' | 'pluie' | 'jours'
  | 'uv' | 'soleil' | 'vent' | 'precip' | 'ressenti' | 'humidite' | 'visibilite' | 'pression';
export type Section = { id: SectionId; on: boolean };

export const SECTIONS: Record<SectionId, { label: string; hint: string; icon: UiIconName; tile?: boolean }> = {
  heures: { label: 'Heure par heure', hint: 'Résumé et prochaines 24 h', icon: 'clock' },
  pluie: { label: 'Pluie dans les 2 h', hint: "S'affiche seulement s'il va pleuvoir", icon: 'umbrella' },
  jours: { label: 'Prévisions sur 10 jours', hint: 'Températures min. et max.', icon: 'calendar' },
  uv: { label: 'Indice UV', hint: 'Tuile', icon: 'sun', tile: true },
  soleil: { label: 'Lever et coucher', hint: 'Tuile', icon: 'sunrise', tile: true },
  vent: { label: 'Vent', hint: 'Tuile avec boussole', icon: 'wind', tile: true },
  precip: { label: 'Précipitations', hint: 'Tuile', icon: 'drop', tile: true },
  ressenti: { label: 'Ressenti', hint: 'Tuile', icon: 'thermo', tile: true },
  humidite: { label: 'Humidité', hint: 'Tuile', icon: 'humidity', tile: true },
  visibilite: { label: 'Visibilité', hint: 'Tuile', icon: 'eye', tile: true },
  pression: { label: 'Pression', hint: 'Tuile', icon: 'gauge', tile: true },
};

export const DEFAULT_LAYOUT: Section[] = (Object.keys(SECTIONS) as SectionId[]).map((id) => ({ id, on: true }));

/** Garde le choix enregistré et ajoute à leur place les blocs qui manquent. */
export function normalizeLayout(list?: Section[] | null): Section[] {
  const seen = new Set<SectionId>();
  const out: Section[] = [];
  for (const s of list ?? []) {
    if (s && s.id in SECTIONS && !seen.has(s.id)) {
      seen.add(s.id);
      out.push({ id: s.id, on: s.on !== false });
    }
  }
  DEFAULT_LAYOUT.forEach((s, i) => {
    if (!seen.has(s.id)) out.splice(Math.min(i, out.length), 0, s);
  });
  return out;
}
