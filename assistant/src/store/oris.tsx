import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { Mode, Source } from '../api/gemini';
import type { Memory } from '../api/oris';
import { AccentName, ACCENTS } from '../theme';
import { newId } from '../utils/text';
import { DEFAULT_VOICE } from '../utils/voice';

export type Message = {
  id: string; role: 'user' | 'oris' | 'erreur'; text: string; at: number; sources?: Source[];
  /** Ce qu'Oris a fait pour cette réponse (rappel créé, souvenir ajouté…). */
  actions?: string[];
  /** Message vocal en cours de transcription. */
  pending?: boolean;
};

export type Settings = {
  nom: string;
  accent: AccentName;
  /** Lire les réponses à voix haute. */
  parler: boolean;
  /** Après sa réponse, Oris réécoute tout seul. */
  mainsLibres: boolean;
  /** « gemini:Nom » pour une voix naturelle, sinon l'identifiant d'une voix de l'iPhone. */
  voice: string;
  /** Vitesse de réflexion. */
  mode: Mode;
};

const DEFAULTS: Settings = { nom: '', accent: 'indigo', parler: true, mainsLibres: false, voice: DEFAULT_VOICE, mode: 'rapide' };
const K = { settings: 'orisassistant.reglages', memories: 'orisassistant.memoire', messages: 'orisassistant.messages', key: 'orisassistant.gemini' };
const MAX_MESSAGES = 100;
const MAX_MEMORIES = 150;
const web = Platform.OS === 'web';

async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const save = (key: string, value: unknown) => { AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {}); };

/** Un état gardé sur le téléphone, dont la valeur à jour est toujours lisible dans `ref`. */
function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const ref = useRef<T>(initial);
  const set = useCallback((next: T, persist = true) => {
    ref.current = next;
    setValue(next);
    if (persist) save(key, next);
  }, [key]);
  return { value, ref, set };
}

type Ctx = {
  ready: boolean;
  accent: string;
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  geminiKey: string | null;
  setGeminiKey: (key: string | null) => Promise<void>;
  memories: Memory[];
  getMemories: () => Memory[];
  remember: (text: string) => string;
  forget: (id: string) => boolean;
  clearMemories: () => void;
  messages: Message[];
  getMessages: () => Message[];
  addMessage: (m: Omit<Message, 'id' | 'at'>) => Message;
  updateMessage: (id: string, patch: Partial<Message>) => void;
  removeMessage: (id: string) => void;
  clearMessages: () => void;
};

const Context = createContext<Ctx | null>(null);

export function OrisProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [geminiKey, setKey] = useState<string | null>(null);
  const { value: settings, ref: settingsRef, set: setSettings } = useStored<Settings>(K.settings, DEFAULTS);
  const { value: memories, ref: memoriesRef, set: setMemories } = useStored<Memory[]>(K.memories, []);
  const { value: messages, ref: messagesRef, set: setMessages } = useStored<Message[]>(K.messages, []);

  useEffect(() => {
    (async () => {
      const [s, mem, msg, key] = await Promise.all([
        load<Partial<Settings>>(K.settings, {}),
        load<Memory[]>(K.memories, []),
        load<Message[]>(K.messages, []),
        (web ? AsyncStorage.getItem(K.key) : SecureStore.getItemAsync(K.key)).catch(() => null),
      ]);
      setSettings({ ...DEFAULTS, ...s }, false);
      setMemories(mem, false);
      setMessages(msg.filter((m) => !m.pending), false);
      setKey(key);
      setReady(true);
    })();
  }, [setSettings, setMemories, setMessages]);

  const actions = useMemo(() => ({
    update: (patch: Partial<Settings>) => setSettings({ ...settingsRef.current, ...patch }),
    setGeminiKey: async (key: string | null) => {
      if (key) await (web ? AsyncStorage.setItem(K.key, key) : SecureStore.setItemAsync(K.key, key));
      else await (web ? AsyncStorage.removeItem(K.key) : SecureStore.deleteItemAsync(K.key));
      setKey(key);
    },
    getMemories: () => memoriesRef.current,
    remember: (text: string) => {
      const known = memoriesRef.current;
      if (known.some((m) => m.text.toLowerCase() === text.toLowerCase())) return 'Je le savais déjà.';
      if (known.length >= MAX_MEMORIES) return 'Échec : ma mémoire est pleine, il faut en effacer une partie.';
      const id = newId().slice(0, 6);
      setMemories([...known, { id, text, at: Date.now() }]);
      return `Retenu (id ${id}).`;
    },
    forget: (id: string) => {
      const next = memoriesRef.current.filter((m) => m.id !== id);
      if (next.length === memoriesRef.current.length) return false;
      setMemories(next);
      return true;
    },
    clearMemories: () => setMemories([]),
    getMessages: () => messagesRef.current,
    addMessage: (m: Omit<Message, 'id' | 'at'>) => {
      const full = { ...m, id: newId(), at: Date.now() };
      setMessages([...messagesRef.current, full].slice(-MAX_MESSAGES));
      return full;
    },
    updateMessage: (id: string, patch: Partial<Message>) => setMessages(messagesRef.current.map((m) => (m.id === id ? { ...m, ...patch } : m))),
    removeMessage: (id: string) => setMessages(messagesRef.current.filter((m) => m.id !== id)),
    clearMessages: () => setMessages([]),
  }), [setSettings, settingsRef, setMemories, memoriesRef, setMessages, messagesRef]);

  const value = useMemo<Ctx>(() => ({
    ready, settings, geminiKey, memories, messages, accent: ACCENTS[settings.accent] ?? ACCENTS.indigo, ...actions,
  }), [ready, settings, geminiKey, memories, messages, actions]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useOris(): Ctx {
  const c = useContext(Context);
  if (!c) throw new Error('useOris doit être utilisé dans <OrisProvider>');
  return c;
}
