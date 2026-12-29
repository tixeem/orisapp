import { createAudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { synthesize } from '../api/gemini';
import { envelope, STEP, toWav } from './son';
import { forSpeech } from './text';

export type VoiceInfo = { id: string; name: string; detail: string };

/** Voix naturelles de Gemini. L'identifiant commence par « gemini: ». */
export const NATURAL: VoiceInfo[] = [
  { id: 'gemini:Charon', name: 'Charon', detail: 'Posée, précise' },
  { id: 'gemini:Algieba', name: 'Algieba', detail: 'Douce, veloutée' },
  { id: 'gemini:Orus', name: 'Orus', detail: 'Ferme, assurée' },
  { id: 'gemini:Puck', name: 'Puck', detail: 'Vive, enjouée' },
  { id: 'gemini:Sulafat', name: 'Sulafat', detail: 'Chaleureuse' },
  { id: 'gemini:Aoede', name: 'Aoede', detail: 'Légère, fluide' },
  { id: 'gemini:Kore', name: 'Kore', detail: 'Nette, directe' },
  { id: 'gemini:Leda', name: 'Leda', detail: 'Jeune, claire' },
];
export const DEFAULT_VOICE = NATURAL[0].id;
const natural = (voice: string) => voice.startsWith('gemini:');

/* ---------- Voix de l'iPhone (secours) ---------- */

export async function phoneVoices(): Promise<VoiceInfo[]> {
  const all = await Speech.getAvailableVoicesAsync().catch(() => []);
  return all
    .filter((v) => /^fr/i.test(v.language))
    .map((v) => ({ v, good: v.quality === Speech.VoiceQuality.Enhanced, home: /FR$/i.test(v.language) }))
    .sort((a, b) => Number(b.good) - Number(a.good) || Number(b.home) - Number(a.home) || a.v.name.localeCompare(b.v.name))
    .map(({ v, good, home }) => ({
      id: v.identifier, name: v.name, detail: [good ? 'Haute qualité' : 'Standard', home ? null : /CA$/i.test(v.language) ? 'Québec' : v.language.slice(3)].filter(Boolean).join(' · '),
    }));
}

let best: Promise<string | undefined> | null = null;
export const bestPhoneVoice = () => (best ??= phoneVoices().then((v) => {
  // Au premier lancement iOS renvoie parfois une liste vide : on redemandera.
  if (!v.length) best = null;
  return v[0]?.id;
}));

/* ---------- Voix naturelles ---------- */

type Clip = { uri: string; levels: number[]; duration: number; keep: boolean };
let serial = 0;

async function makeClip(key: string, text: string, voice: string, signal: AbortSignal, name?: string): Promise<Clip> {
  const { data, mimeType } = await synthesize(key, text, voice.slice(7), signal);
  const wav = toWav(data, mimeType);
  const file = new File(Paths.cache, name ?? `oris-voix-${Date.now()}-${serial++}.wav`);
  file.create({ overwrite: true });
  await file.write(wav);
  return { uri: file.uri, ...envelope(wav), keep: !!name };
}

const erase = (c: Clip) => {
  if (c.keep) return;
  try { new File(c.uri).delete(); } catch { /* iOS videra le cache */ }
};

/* ---------- Lecture ---------- */

export type SpeakerOptions = {
  voice: string;
  key: string | null;
  /** Volume de la voix, entre 0 et 1, pour animer l'orbe. */
  onLevel?: (v: number) => void;
  /** Le son commence vraiment. */
  onStart?: () => void;
  /** Les voix naturelles ne répondent plus : on passe à celle de l'iPhone. */
  onFallback?: (error: unknown) => void;
};

/**
 * Dit des morceaux de texte à la suite. Chaque morceau est préparé dès qu'il arrive,
 * pendant que le précédent est encore en train d'être dit.
 */
export class Speaker {
  private queue: Promise<void> = Promise.resolve();
  private ctrl = new AbortController();
  private usePhone: boolean;
  private started = false;
  private cut: (() => void) | null = null;

  constructor(private o: SpeakerOptions) {
    this.usePhone = !natural(o.voice) || !o.key || Platform.OS === 'web';
  }

  get stopped() { return this.ctrl.signal.aborted; }

  push(text: string) {
    const clean = forSpeech(text);
    if (!clean || this.stopped) return;
    const clip = this.usePhone ? null : makeClip(this.o.key!, clean, this.o.voice, this.ctrl.signal);
    // L'erreur est traitée plus bas, à son tour : ceci évite seulement une alerte « non gérée ».
    clip?.catch(() => {});
    this.queue = this.queue.then(async () => {
      if (this.stopped) return;
      const ready = clip ? await clip.catch((e) => {
        if (!this.stopped && !this.usePhone) {
          this.usePhone = true;
          this.o.onFallback?.(e);
        }
        return null;
      }) : null;
      if (this.stopped) { if (ready) erase(ready); return; }
      if (ready) await this.play(ready);
      else await this.phone(clean);
    }).catch(() => {});
  }

  /** Se termine quand tout a été dit, ou que la voix a été coupée. */
  done(): Promise<void> { return this.queue; }

  stop() {
    this.ctrl.abort();
    this.cut?.();
    this.cut = null;
    this.o.onLevel?.(0);
  }

  playFile(clip: Clip) {
    this.queue = this.queue.then(() => (this.stopped ? undefined : this.play(clip)));
  }

  private begin() {
    if (this.started) return;
    this.started = true;
    this.o.onStart?.();
  }

  private play(clip: Clip): Promise<void> {
    return new Promise((resolve) => {
      const player = createAudioPlayer({ uri: clip.uri }, { updateInterval: STEP });
      let over = false;
      const finish = () => {
        if (over) return;
        over = true;
        clearTimeout(guard);
        sub.remove();
        this.cut = null;
        this.o.onLevel?.(0);
        try { player.pause(); player.remove(); } catch { /* déjà libéré */ }
        erase(clip);
        resolve();
      };
      // Au cas où iOS ne préviendrait pas de la fin.
      const guard = setTimeout(finish, clip.duration + 4000);
      const sub = player.addListener('playbackStatusUpdate', (s) => {
        if (s.playing) {
          this.begin();
          this.o.onLevel?.(clip.levels[Math.floor((s.currentTime * 1000) / STEP)] ?? 0);
        }
        if (s.didJustFinish) finish();
      });
      this.cut = finish;
      player.play();
    });
  }

  private async phone(text: string): Promise<void> {
    const voice = natural(this.o.voice) ? await bestPhoneVoice() : this.o.voice;
    if (this.stopped) return;
    this.begin();
    // iOS ne donne pas le volume de sa voix : on imite le rythme des syllabes.
    const t0 = Date.now();
    const pulse = setInterval(() => {
      const t = (Date.now() - t0) / 1000;
      this.o.onLevel?.(0.42 + 0.3 * Math.sin(t * 13) * Math.sin(t * 3.1));
    }, STEP);
    await new Promise<void>((resolve) => {
      this.cut = () => { void Speech.stop().catch(() => {}); resolve(); };
      Speech.speak(text.slice(0, 3900), {
        language: 'fr-FR', voice, rate: 1.03, onDone: () => resolve(), onStopped: () => resolve(), onError: () => resolve(),
      });
    });
    clearInterval(pulse);
    this.cut = null;
    this.o.onLevel?.(0);
  }
}

/** Fait entendre une voix. L'extrait est gardé pour ne pas consommer le quota à chaque écoute. */
export async function preview(voice: string, key: string | null, speaker: Speaker): Promise<void> {
  const text = 'Bonsoir. Je suis Oris. Dis-moi ce que je peux faire pour toi.';
  if (!natural(voice) || !key || Platform.OS === 'web') {
    speaker.push(text);
    return speaker.done();
  }
  const name = `oris-extrait-${voice.slice(7)}.wav`;
  const file = new File(Paths.cache, name);
  let clip: Clip;
  if (file.exists) clip = { uri: file.uri, levels: [], duration: 15_000, keep: true };
  else clip = await makeClip(key, text, voice, new AbortController().signal, name);
  if (speaker.stopped) return;
  speaker.playFile(clip);
  return speaker.done();
}
