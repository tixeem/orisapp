/**
 * Devine quand la personne a fini de parler, à partir du volume du micro (en dB, 0 = très fort).
 * Le seuil s'adapte au bruit de fond.
 */
export type Verdict = 'attendre' | 'fini' | 'rien';

export class SilenceDetector {
  private start: number | null = null;
  private floor: number | null = null;
  private loud = 0;
  private lastVoice: number | null = null;

  constructor(private pause = 1500, private patience = 8000, private max = 60_000) {}

  push(db: number, now: number): Verdict {
    this.start ??= now;
    if (now - this.start > this.max) return this.lastVoice ? 'fini' : 'rien';
    // Les toutes premières mesures valent parfois -160 : le micro n'est pas encore prêt.
    if (db > -100) {
      this.floor = this.floor == null ? db : Math.min(db, this.floor + 0.2);
      const threshold = Math.min(-22, Math.max(-45, this.floor + 12));
      this.loud = db > threshold ? this.loud + 1 : 0;
      // Deux mesures fortes de suite : c'est une voix, pas un choc.
      if (this.loud >= 2) this.lastVoice = now;
    }
    if (this.lastVoice == null) return now - this.start > this.patience ? 'rien' : 'attendre';
    return now - this.lastVoice > this.pause ? 'fini' : 'attendre';
  }
}

/** Volume ramené entre 0 et 1, pour animer l'orbe. */
export function level(db: number | undefined): number {
  if (db == null) return 0;
  return Math.max(0, Math.min(1, (db + 50) / 42));
}
