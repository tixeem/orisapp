import {
  AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState,
} from 'expo-audio';
import { File } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { ask, transcribe, Turn } from '../api/gemini';
import { buildTools, Effects, systemPrompt, TOOL_LABELS } from '../api/oris';
import { useOris } from '../store/oris';
import { level, SilenceDetector } from '../utils/silence';
import { forDisplay } from '../utils/text';
import { say, shutUp } from '../utils/voice';

export type Phase = 'repos' | 'ecoute' | 'reflexion' | 'parole';

const RECORDING = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000, isMeteringEnabled: true };
/** Nombre de messages renvoyés à Gemini pour qu'il suive la conversation. */
const CONTEXT = 24;
const AWAKE = 'oris';

const buzz = (style: Haptics.ImpactFeedbackStyle) => { if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {}); };
const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Une erreur est survenue.');

/** Rend le son au haut-parleur : micro ouvert, iOS ferait parler Oris dans l'écouteur, tout bas. */
const playbackMode = () => setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});

/** Toute la conversation : écouter, comprendre, agir, répondre. */
export function useAssistant() {
  const store = useOris();
  const latest = useRef(store);
  useEffect(() => { latest.current = store; });

  const [phase, setPhaseState] = useState<Phase>('repos');
  const phaseRef = useRef<Phase>('repos');
  /** Petit texte sous l'orbe : action en cours ou problème de micro. */
  const [hint, setHint] = useState<string | null>(null);
  const recorder = useAudioRecorder(RECORDING);
  const recording = useAudioRecorderState(recorder, 100);
  const detector = useRef<SilenceDetector | null>(null);
  /** Chaque nouvelle action change de numéro : les réponses des précédentes sont ignorées. */
  const turn = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const micOn = useRef(false);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  /** Coupe tout ce qui est en cours et renvoie le numéro de la nouvelle action. */
  const reset = useCallback(async () => {
    const id = ++turn.current;
    abort.current?.abort();
    abort.current = null;
    detector.current = null;
    setHint(null);
    await shutUp();
    if (micOn.current) {
      micOn.current = false;
      await recorder.stop().catch(() => {});
      await playbackMode();
    }
    return id;
  }, [recorder]);

  const cancel = useCallback(async () => {
    setPhase('repos');
    await reset();
  }, [reset, setPhase]);

  const listenRef = useRef<() => Promise<void>>(async () => {});

  const answer = useCallback(async (id: number, spoken: boolean) => {
    const s = latest.current;
    const key = s.geminiKey;
    if (!key) return;
    const ctrl = new AbortController();
    abort.current = ctrl;
    setPhase('reflexion');
    const effects: Effects = { sources: [], open: null };
    try {
      const history: Turn[] = s.getMessages()
        .filter((m) => m.role !== 'erreur')
        .slice(-CONTEXT)
        .map((m) => ({ role: m.role as Turn['role'], text: m.text }));
      const text = forDisplay(await ask({
        key, history, signal: ctrl.signal,
        system: systemPrompt({ nom: s.settings.nom, memories: s.getMemories() }),
        tools: buildTools({ key, signal: ctrl.signal, effects, remember: s.remember, forget: s.forget }),
        onTool: (name) => { if (turn.current === id) setHint(TOOL_LABELS[name] ?? null); },
      }));
      if (turn.current !== id) return;
      setHint(null);
      s.addMessage({ role: 'oris', text, sources: effects.sources.length ? effects.sources : undefined });
      buzz(Haptics.ImpactFeedbackStyle.Light);
      if (latest.current.settings.parler) {
        setPhase('parole');
        await say(text, latest.current.settings.voix);
        if (turn.current !== id) return;
      }
      setPhase('repos');
      if (effects.open) {
        await Linking.openURL(effects.open).catch(() => setHint("Impossible d'ouvrir cette appli."));
      } else if (spoken && latest.current.settings.mainsLibres && AppState.currentState === 'active') {
        await listenRef.current();
      }
    } catch (e) {
      if (turn.current !== id) return;
      setHint(null);
      s.addMessage({ role: 'erreur', text: messageOf(e) });
      setPhase('repos');
    }
  }, [setPhase]);

  const send = useCallback(async (text: string) => {
    const t = text.trim();
    if (!t) return;
    const id = await reset();
    if (turn.current !== id) return;
    latest.current.addMessage({ role: 'user', text: t });
    await answer(id, false);
  }, [answer, reset]);

  const retry = useCallback(async (errorId: string) => {
    const id = await reset();
    if (turn.current !== id) return;
    latest.current.removeMessage(errorId);
    if (latest.current.getMessages().at(-1)?.role === 'user') await answer(id, false);
  }, [answer, reset]);

  const listen = useCallback(async () => {
    const id = await reset();
    try {
      const { granted } = await AudioModule.requestRecordingPermissionsAsync();
      if (turn.current !== id) return;
      if (!granted) {
        setPhase('repos');
        setHint("Autorise le micro dans les réglages de l'iPhone.");
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (turn.current !== id) return;
      recorder.record();
      micOn.current = true;
      detector.current = new SilenceDetector();
      setPhase('ecoute');
      buzz(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      if (turn.current !== id) return;
      setPhase('repos');
      setHint("Le micro n'a pas démarré. Réessaie.");
    }
  }, [recorder, reset, setPhase]);
  useEffect(() => { listenRef.current = listen; }, [listen]);

  /** Fin de l'écoute : on transcrit, puis on répond. */
  const finish = useCallback(async () => {
    if (!micOn.current) return;
    const id = turn.current;
    micOn.current = false;
    detector.current = null;
    setPhase('reflexion');
    buzz(Haptics.ImpactFeedbackStyle.Light);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      await recorder.stop();
      await playbackMode();
      const uri = recorder.uri;
      const key = latest.current.geminiKey;
      if (!uri || !key) throw new Error("L'enregistrement n'a pas marché. Réessaie.");
      const file = new File(uri);
      const audio = await file.base64();
      // Ta voix ne reste pas sur le téléphone.
      try { file.delete(); } catch { /* le cache sera vidé par iOS */ }
      const text = await transcribe(key, audio, Platform.OS === 'web' ? 'audio/webm' : 'audio/m4a', ctrl.signal);
      if (turn.current !== id) return;
      if (!text) {
        setPhase('repos');
        setHint("Je n'ai rien entendu.");
        return;
      }
      latest.current.addMessage({ role: 'user', text });
      await answer(id, true);
    } catch (e) {
      if (turn.current !== id) return;
      setPhase('repos');
      setHint(messageOf(e));
    }
  }, [answer, recorder, setPhase]);

  // Arrête l'écoute tout seul quand la personne a fini de parler.
  const { metering, durationMillis } = recording;
  useEffect(() => {
    if (phaseRef.current !== 'ecoute' || !detector.current || metering == null) return;
    const verdict = detector.current.push(metering, Date.now());
    if (verdict === 'fini') void finish();
    else if (verdict === 'rien') {
      void cancel().then(() => { if (phaseRef.current === 'repos') setHint("Je n'ai rien entendu."); });
    }
  }, [metering, durationMillis, finish, cancel]);

  // On n'écoute jamais en arrière-plan.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background' && phaseRef.current === 'ecoute') void cancel();
    });
    return () => sub.remove();
  }, [cancel]);

  // L'écran reste allumé pendant l'échange.
  const busy = phase !== 'repos';
  useEffect(() => {
    if (!busy || Platform.OS === 'web') return;
    activateKeepAwakeAsync(AWAKE).catch(() => {});
    return () => { void Promise.resolve(deactivateKeepAwake(AWAKE)).catch(() => {}); };
  }, [busy]);

  useEffect(() => { void playbackMode(); }, []);

  useEffect(() => () => {
    turn.current++;
    abort.current?.abort();
    void shutUp();
  }, []);

  /** Un appui sur l'orbe : parler, envoyer, ou couper la parole à Oris. */
  const tap = useCallback(() => {
    const p = phaseRef.current;
    if (p === 'ecoute') void finish();
    else if (p === 'reflexion') void cancel();
    else void listen();
  }, [cancel, finish, listen]);

  return { phase, hint, volume: phase === 'ecoute' ? level(metering) : 0, tap, send, retry, cancel };
}
