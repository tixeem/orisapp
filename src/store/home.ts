import type { IconName } from '../components/Icon';

export type HomeSectionId = 'moyenne' | 'travail' | 'raccourcis' | 'fiches' | 'cours' | 'notes';
export type HomeSection = { id: HomeSectionId; on: boolean };

export const HOME_SECTIONS: Record<HomeSectionId, { label: string; hint: string; icon: IconName }> = {
  moyenne: { label: 'Moyenne générale', hint: 'Moyenne et objectif', icon: 'target' },
  travail: { label: 'Espace travail', hint: 'Minuteur de travail', icon: 'clock' },
  raccourcis: { label: 'Devoirs et messages', hint: 'À rendre et non lus', icon: 'book' },
  fiches: { label: 'Fiches de révision', hint: 'Accès à Oris cours', icon: 'cards' },
  cours: { label: 'Prochains cours', hint: 'Le prochain jour', icon: 'calendar' },
  notes: { label: 'Dernières notes', hint: 'Les 4 plus récentes', icon: 'chart' },
};

export const DEFAULT_HOME: HomeSection[] = (Object.keys(HOME_SECTIONS) as HomeSectionId[]).map((id) => ({ id, on: true }));

/** Remet la liste en ordre : garde le choix de l'élève, ajoute les sections manquantes. */
export function normalizeHome(list?: HomeSection[] | null): HomeSection[] {
  const seen = new Set<HomeSectionId>();
  const out: HomeSection[] = [];
  for (const s of list ?? []) {
    if (s && s.id in HOME_SECTIONS && !seen.has(s.id)) {
      seen.add(s.id);
      out.push({ id: s.id, on: s.on !== false });
    }
  }
  // Une nouvelle section apparaît à sa place par défaut, pas tout en bas.
  DEFAULT_HOME.forEach((s, i) => {
    if (!seen.has(s.id)) out.splice(Math.min(i, out.length), 0, s);
  });
  return out;
}
