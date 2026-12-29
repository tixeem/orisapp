import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { File } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Linking, Platform } from 'react-native';
import { ask, Audio, transcribe, Turn, warmUp } from '../api/gemini';
import { buildTools, Effects, systemPrompt, TOOL_LABELS } from '../api/oris';
import { useOris } from '../store/oris';
import { Phrases } from '../utils/phrases';
import { level, SilenceDetector } from '../utils/silence';
import { forDisplay } from '../utils/text';
import { bestPhoneVoice, Speaker } from '../utils/voice';

export type Phase = 'repos' | 'ecoute' | 'reflexion' | 'parole';

const RECORDING = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000, isMeteringEnabled: true };
/** Nombre de messages renvoyés à Gemini pour qu'il suive la conversation. */
const CONTEXT = 16;
const AWAKE = 'oris';
const VOICE_MESSAGE = 'Message vocal';

const buzz = (style: Haptics.ImpactFeedbackStyle) => { if (Platform.OS !== 'web') Haptics.impactAsync(style).catch(() => {}); };
const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Une erreur est survenue.');

/** Rend le son au haut-parleur : micro ouvert, iOS ferait parler Oris dans l'écouteur, tout bas. */
const playbackMode = () => setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});

/**
 * Toute la conversation : écouter, comprendre, agir, répondre.
 * Pour aller vite, Gemini écoute directement l'enregistrement, sa réponse s'affiche au fil de l'eau,
 * et la voix démarre dès la première phrase.
 */
export function useAssistant() {
  const store = useOris();
  const latest = useRef(store);
  useEffect(() => { latest.current = store; });

  const [phase, setPhaseState] = useState<Phase>('repos');
  const phaseRef = useRef<Phase>('repos');
  /** Petit texte sous l'orbe : action en cours ou problème de micro. */
  const [hint, setHint] = useState<string | null>(null);
  /** Réponse en train de s'écrire. */
  const [draft, setDraft] = useState<string | null>(null);
  const draftRef = useRef('');
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Volume du micro ou de la voix d'Oris (0 à 1). Animé hors de React pour rester fluide. */
  const [volume] = useState(() => new Animated.Value(0));

  const recorder = useAudioRecorder(RECORDING);
  /** Chaque nouvelle action change de numéro : les réponses des précédentes sont ignorées. */
  const turn = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const speaker = useRef<Speaker | null>(null);
  const micOn = useRef(false);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const setVolume = useCallback((v: number) => {
    Animated.timing(volume, { toValue: v, duration: 90, useNativeDriver: true }).start();
  }, [volume]);

  /** Affiche la réponse au fil de l'eau, sans redessiner l'écran à chaque syllabe reçue. */
  const write = useCallback((text: string) => {
    draftRef.current = text;
    if (draftTimer.current) return;
    draftTimer.current = setTimeout(() => {
      draftTimer.current = null;
      setDraft(draftRef.current ? forDisplay(draftRef.current) : null);
    }, 50);
  }, []);
  const clearDraft = useCallback(() => {
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = null;
    draftRef.current = '';
    setDraft(null);
  }, []);

  /** Coupe tout ce qui est en cours et renvoie le numéro de la nouvelle action. */
  const reset = useCallback(async () => {
    const id = ++turn.current;
    abort.current?.abort();
    abort.current = null;
    speaker.current?.stop();
    speaker.current = null;
    setHint(null);
    setVolume(0);
    // Interrompu en pleine réponse : on garde ce qu'il avait déjà dit.
    const partial = forDisplay(draftRef.current);
    clearDraft();
    if (partial) latest.current.addMessage({ role: 'oris', text: `${partial}…` });
    if (micOn.current) {
      micOn.current = false;
      await recorder.stop().catch(() => {});
      await playbackMode();
    }
    return id;
  }, [clearDraft, recorder, setVolume]);

  const cancel = useCallback(async () => {
    setPhase('repos');
    await reset();
  }, [reset, setPhase]);

  const listenRef = useRef<() => Promise<void>>(async () => {});

  /** `voice` : la question vient d'être posée au micro (message encore en cours de transcription). */
  const answer = useCallback(async (id: number, voice?: { audio: Audio; messageId: string }) => {
    const s = latest.current;
    const key = s.geminiKey;
    if (!key) return;
    const ctrl = new AbortController();
    abort.current = ctrl;
    setPhase('reflexion');
    const effects: Effects = { sources: [], open: null, actions: [] };

    const makeSpeaker = () => {
      if (!latest.current.settings.parler) return null;
      const sp: Speaker = new Speaker({
        voice: latest.current.settings.voice, key, onLevel: setVolume,
        onStart: () => { if (speaker.current === sp) setPhase('parole'); },
        onFallback: () => { if (speaker.current === sp) setHint("Voix naturelle en pause, j'emprunte celle de l'appareil."); },
      });
      return sp;
    };
    speaker.current = makeSpeaker();
    const phrases = new Phrases((chunk) => speaker.current?.push(chunk));

    // La transcription sert à l'affichage et à la suite de la conversation : elle se fait en parallèle.
    let answered = false;
    const heard = voice ? transcribe(key, voice.audio, ctrl.signal).then((text) => {
      if (text || answered || turn.current !== id) {
        s.updateMessage(voice.messageId, { text: text || VOICE_MESSAGE, pending: false });
        return true;
      }
      s.removeMessage(voice.messageId);
      clearDraft();
      void cancel().then(() => setHint("Je n'ai rien entendu."));
      return false;
    }, () => {
      s.updateMessage(voice.messageId, { text: VOICE_MESSAGE, pending: false });
      return true;
    }) : null;

    try {
      const history: Turn[] = s.getMessages()
        .filter((m) => m.role !== 'erreur' && !m.pending)
        .slice(-CONTEXT)
        .map((m) => ({ role: m.role as Turn['role'], text: m.text }));
      const text = forDisplay(await ask({
        key, history, audio: voice?.audio, mode: s.settings.mode, signal: ctrl.signal,
        system: systemPrompt({ nom: s.settings.nom, memories: s.getMemories() }),
        tools: buildTools({ key, signal: ctrl.signal, effects, remember: s.remember, forget: s.forget }),
        onTool: (name) => { if (turn.current === id) setHint(TOOL_LABELS[name] ?? null); },
        onText: (delta) => {
          if (turn.current !== id) return;
          if (!draftRef.current) setHint(null);
          write(draftRef.current + delta);
          phrases.push(delta);
        },
        onReset: () => {
          if (turn.current !== id) return;
          clearDraft();
          phrases.reset();
          speaker.current?.stop();
          speaker.current = makeSpeaker();
          setPhase('reflexion');
        },
      }));
      if (turn.current !== id) return;
      answered = true;
      phrases.end();
      clearDraft();
      s.addMessage({
        role: 'oris', text,
        sources: effects.sources.length ? effects.sources : undefined,
        actions: effects.actions.length ? effects.actions : undefined,
      });
      buzz(Haptics.ImpactFeedbackStyle.Light);
      if (speaker.current) {
        await speaker.current.done();
        if (turn.current !== id) return;
      }
      setPhase('repos');
      setHint(null);
      if (effects.open) {
        await Linking.openURL(effects.open).catch(() => setHint("Impossible d'ouvrir cette appli."));
      } else if (voice && latest.current.settings.mainsLibres && latest.current.settings.parler && AppState.currentState === 'active') {
        await listenRef.current();
      }
    } catch (e) {
      if (turn.current !== id) return;
      speaker.current?.stop();
      clearDraft();
      setHint(null);
      // Sans transcription, « Réessayer » n'aurait rien à renvoyer.
      if (heard && !(await heard)) return;
      if (turn.current !== id) return;
      s.addMessage({ role: 'erreur', text: messageOf(e) });
      setPhase('repos');
    }
  }, [cancel, clearDraft, setPhase, setVolume, write]);

  const send = useCallback(async (text: string) => {
    const t = text.trim();
    if (!t) return;
    const id = await reset();
    if (turn.current !== id) return;
    latest.current.addMessage({ role: 'user', text: t });
    await answer(id);
  }, [answer, reset]);

  const retry = useCallback(async (errorId: string) => {
    const id = await reset();
    if (turn.current !== id) return;
    latest.current.removeMessage(errorId);
    if (latest.current.getMessages().at(-1)?.role === 'user') await answer(id);
  }, [answer, reset]);

  /** Redit une réponse. */
  const replay = useCallback(async (text: string) => {
    const id = await reset();
    if (turn.current !== id) return;
    const s = latest.current;
    const sp: Speaker = new Speaker({
      voice: s.settings.voice, key: s.geminiKey, onLevel: setVolume, onStart: () => { if (speaker.current === sp) setPhase('parole'); },
    });
    speaker.current = sp;
    setPhase('reflexion');
    setHint('Je prépare ma voix');
    const phrases = new Phrases((chunk) => sp.push(chunk));
    phrases.push(`${text} `);
    phrases.end();
    await sp.done();
    if (turn.current !== id) return;
    setHint(null);
    setPhase('repos');
  }, [reset, setPhase, setVolume]);

  const listen = useCallback(async () => {
    const id = await reset();
    try {
      const { granted } = await AudioModule.requestRecordingPermissionsAsync();
      if (turn.current !== id) return;
      if (!granted) {
        setPhase('repos');
        setHint('Autorise le micro dans les réglages de ton appareil.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (turn.current !== id) return;
      recorder.record();
      micOn.current = true;
      setPhase('ecoute');
      buzz(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      if (turn.current !== id) return;
      setPhase('repos');
      setHint("Le micro n'a pas démarré. Réessaie.");
    }
  }, [recorder, reset, setPhase]);
  useEffect(() => { listenRef.current = listen; }, [listen]);

  /** Fin de l'écoute : on envoie l'enregistrement tel quel. */
  const finish = useCallback(async () => {
    if (!micOn.current) return;
    const id = turn.current;
    micOn.current = false;
    setPhase('reflexion');
    setVolume(0);
    buzz(Haptics.ImpactFeedbackStyle.Light);
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) throw new Error("L'enregistrement n'a pas marché. Réessaie.");
      const file = new File(uri);
      const [data] = await Promise.all([file.base64(), playbackMode()]);
      // Ta voix ne reste pas sur le téléphone.
      try { file.delete(); } catch { /* iOS videra le cache */ }
      if (turn.current !== id) return;
      const { id: messageId } = latest.current.addMessage({ role: 'user', text: '', pending: true });
      await answer(id, { audio: { data, mimeType: Platform.OS === 'web' ? 'audio/webm' : 'audio/m4a' }, messageId });
    } catch (e) {
      if (turn.current !== id) return;
      setPhase('repos');
      setHint(messageOf(e));
    }
  }, [answer, recorder, setPhase, setVolume]);

  // Pendant l'écoute : l'orbe suit la voix, et Oris devine quand tu as fini.
  useEffect(() => {
    if (phase !== 'ecoute') return;
    const detector = new SilenceDetector();
    const timer = setInterval(() => {
      const db = recorder.getStatus().metering;
      if (db == null) return;
      setVolume(level(db));
      const verdict = detector.push(db, Date.now());
      if (verdict === 'attendre') return;
      clearInterval(timer);
      if (verdict === 'fini') void finish();
      else void cancel().then(() => { if (phaseRef.current === 'repos') setHint("Je n'ai rien entendu."); });
    }, 80);
    return () => clearInterval(timer);
  }, [phase, recorder, finish, cancel, setVolume]);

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

  // Tout ce qui peut être préparé d'avance l'est : la première réponse part plus vite.
  const { geminiKey } = store;
  useEffect(() => {
    void playbackMode();
    void bestPhoneVoice();
    if (geminiKey) warmUp(geminiKey);
  }, [geminiKey]);

  useEffect(() => () => {
    turn.current++;
    abort.current?.abort();
    speaker.current?.stop();
    if (draftTimer.current) clearTimeout(draftTimer.current);
  }, []);

  /** Un appui sur l'orbe : parler, envoyer, ou couper la parole à Oris. */
  const tap = useCallback(() => {
    const p = phaseRef.current;
    if (p === 'ecoute') void finish();
    else if (p === 'repos') void listen();
    else void cancel();
  }, [cancel, finish, listen]);

  return { phase, hint, draft, volume, tap, send, retry, replay, cancel };
}
