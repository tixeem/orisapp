import * as Speech from 'expo-speech';
import { forSpeech } from './text';

export type VoiceInfo = { id: string; name: string; enhanced: boolean; region: string };

/** Voix françaises installées sur le téléphone, les plus naturelles d'abord. */
export async function frenchVoices(): Promise<VoiceInfo[]> {
  const all = await Speech.getAvailableVoicesAsync().catch(() => []);
  return all
    .filter((v) => /^fr/i.test(v.language))
    .map((v) => ({ id: v.identifier, name: v.name, enhanced: v.quality === Speech.VoiceQuality.Enhanced, region: v.language.slice(3) || 'FR' }))
    .sort((a, b) => Number(b.enhanced) - Number(a.enhanced) || Number(b.region === 'FR') - Number(a.region === 'FR') || a.name.localeCompare(b.name));
}

let best: Promise<string | undefined> | null = null;
const bestVoice = () => (best ??= frenchVoices().then((v) => {
  // Au premier lancement iOS renvoie parfois une liste vide : on redemandera.
  if (!v.length) best = null;
  return v[0]?.id;
}));

let current = 0;

/** Lit un texte. La promesse se termine quand la voix s'arrête, même si elle est coupée. */
export async function say(text: string, voice: string | null): Promise<void> {
  const id = ++current;
  const clean = forSpeech(text);
  if (!clean) return;
  const chosen = voice ?? (await bestVoice());
  if (id !== current) return;
  await new Promise<void>((done) => {
    Speech.speak(clean.slice(0, 3900), {
      language: 'fr-FR', voice: chosen, rate: 1.02, pitch: 0.96,
      onDone: () => done(), onStopped: () => done(), onError: () => done(),
    });
  });
}

export async function shutUp(): Promise<void> {
  current++;
  await Speech.stop().catch(() => {});
}
