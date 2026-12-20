import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import {
  answerDoubleAuth, DoubleAuthKey, EDClient, EDError, login, LoginNeeds2FA,
} from '../api/ecoledirecte';
import { DEMO_STUDENT, DemoClient } from '../api/demo';
import type { Student } from '../api/types';
import { ACCENTS, AccentName } from '../theme';

export type Profile = {
  pseudo: string;
  emoji: string;
  avatarUri: string | null;
  objectif: number;
  accent: AccentName;
};

type Creds = { identifiant: string; motdepasse: string; fa: DoubleAuthKey[]; studentId?: number };

type Api = Pick<EDClient, 'grades' | 'homework' | 'setHomeworkDone' | 'timetable' | 'messages' | 'message'>;

type State = {
  ready: boolean;
  mode: 'ed' | 'demo' | null;
  student: Student | null;
  students: Student[];
  profile: Profile | null;
  accent: string;
  api: Api;
  signIn(identifiant: string, motdepasse: string): Promise<LoginNeeds2FA | null>;
  answer2fa(challenge: LoginNeeds2FA, rawChoice: string): Promise<void>;
  startDemo(): Promise<void>;
  switchStudent(id: number): Promise<void>;
  saveProfile(p: Profile): Promise<void>;
  signOut(): Promise<void>;
};

const CREDS_KEY = 'oris.creds';
const DEMO_KEY = 'oris.demo';
const profileKey = (s: Student, mode: string) => `oris.profile.${mode}.${s.id}`;

// SecureStore n'existe pas sur le web : on retombe sur AsyncStorage (mode démo seulement en pratique).
const secure = {
  get: (k: string) => (Platform.OS === 'web' ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v)),
  del: (k: string) => (Platform.OS === 'web' ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k)),
};

export const DEFAULT_PROFILE = (s: Student): Profile => ({
  pseudo: s.prenom,
  emoji: '🦊',
  avatarUri: null,
  objectif: 14,
  accent: 'violet',
});

const Ctx = createContext<State | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<'ed' | 'demo' | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [student, setStudent] = useState<Student | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const client = useRef<EDClient | DemoClient | null>(null);
  const creds = useRef<Creds | null>(null);

  const loadProfile = useCallback(async (s: Student, m: string) => {
    const raw = await AsyncStorage.getItem(profileKey(s, m));
    setProfile(raw ? JSON.parse(raw) : null);
  }, []);

  const finishLogin = useCallback(
    async (token: string, list: Student[], c: Creds) => {
      const chosen = list.find((s) => s.id === c.studentId) ?? list[0];
      client.current = new EDClient(token, chosen.id);
      creds.current = { ...c, studentId: chosen.id };
      await secure.set(CREDS_KEY, JSON.stringify(creds.current));
      setStudents(list);
      setStudent(chosen);
      setMode('ed');
      await loadProfile(chosen, 'ed');
    },
    [loadProfile],
  );

  /** Reconnexion silencieuse avec les identifiants enregistrés. */
  const relogin = useCallback(async () => {
    const c = creds.current;
    if (!c) throw new EDError(0, 'Session expirée.');
    const r = await login(c.identifiant, c.motdepasse, c.fa);
    if (r.kind !== 'ok') throw new EDError(250, 'Une nouvelle vérification de sécurité est demandée. Reconnecte-toi.');
    const chosen = r.students.find((s) => s.id === c.studentId) ?? r.students[0];
    client.current = new EDClient(r.token, chosen.id);
  }, []);

  // Restauration au lancement.
  useEffect(() => {
    (async () => {
      try {
        if ((await AsyncStorage.getItem(DEMO_KEY)) === '1') {
          client.current = new DemoClient();
          setMode('demo');
          setStudents([DEMO_STUDENT]);
          setStudent(DEMO_STUDENT);
          await loadProfile(DEMO_STUDENT, 'demo');
          return;
        }
        const raw = await secure.get(CREDS_KEY);
        if (raw) {
          const c: Creds = JSON.parse(raw);
          const r = await login(c.identifiant, c.motdepasse, c.fa);
          if (r.kind === 'ok') await finishLogin(r.token, r.students, c);
        }
      } catch {
        // Pas de réseau ou identifiants changés : retour à l'écran de connexion.
      } finally {
        setReady(true);
      }
    })();
  }, [finishLogin, loadProfile]);

  const api = useMemo<Api>(() => {
    const run = async <T,>(fn: (c: EDClient | DemoClient) => Promise<T>): Promise<T> => {
      if (!client.current) throw new EDError(0, 'Non connecté.');
      try {
        return await fn(client.current);
      } catch (e) {
        if (e instanceof EDError && e.isAuthError && mode === 'ed') {
          await relogin();
          return fn(client.current!);
        }
        throw e;
      }
    };
    return {
      grades: () => run((c) => c.grades()),
      homework: () => run((c) => c.homework()),
      setHomeworkDone: (id, done) => run((c) => c.setHomeworkDone(id, done)),
      timetable: (a, b) => run((c) => c.timetable(a, b)),
      messages: () => run((c) => c.messages()),
      message: (id) => run((c) => c.message(id)),
    };
    // `student` dans les dépendances : les écrans rechargent quand on change d'élève.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, relogin, student]);

  const value: State = {
    ready,
    mode,
    student,
    students,
    profile,
    accent: ACCENTS[profile?.accent ?? 'violet'],
    api,
    async signIn(identifiant, motdepasse) {
      const saved = await secure.get(CREDS_KEY);
      const prev: Creds | null = saved ? JSON.parse(saved) : null;
      // On réutilise la clé de double authentification si c'est le même compte.
      const fa = prev && prev.identifiant === identifiant ? prev.fa : [];
      const r = await login(identifiant, motdepasse, fa);
      if (r.kind === '2fa') {
        creds.current = { identifiant, motdepasse, fa: [] };
        return r;
      }
      await finishLogin(r.token, r.students, { identifiant, motdepasse, fa, studentId: prev?.studentId });
      return null;
    },
    async answer2fa(challenge, rawChoice) {
      const c = creds.current;
      if (!c) throw new EDError(0, 'Recommence la connexion.');
      const key = await answerDoubleAuth(challenge.token, rawChoice);
      const r = await login(c.identifiant, c.motdepasse, [key]);
      if (r.kind !== 'ok') throw new EDError(250, 'La vérification a échoué, réessaie.');
      await finishLogin(r.token, r.students, { ...c, fa: [key] });
    },
    async startDemo() {
      await AsyncStorage.setItem(DEMO_KEY, '1');
      client.current = new DemoClient();
      setMode('demo');
      setStudents([DEMO_STUDENT]);
      setStudent(DEMO_STUDENT);
      await loadProfile(DEMO_STUDENT, 'demo');
    },
    async switchStudent(id) {
      const s = students.find((x) => x.id === id);
      if (!s || !(client.current instanceof EDClient) || !creds.current) return;
      client.current = new EDClient(client.current.token, s.id);
      creds.current = { ...creds.current, studentId: s.id };
      await secure.set(CREDS_KEY, JSON.stringify(creds.current));
      setStudent(s);
      await loadProfile(s, 'ed');
    },
    async saveProfile(p) {
      if (!student || !mode) return;
      await AsyncStorage.setItem(profileKey(student, mode), JSON.stringify(p));
      setProfile(p);
    },
    async signOut() {
      await secure.del(CREDS_KEY);
      await AsyncStorage.removeItem(DEMO_KEY);
      client.current = null;
      creds.current = null;
      setMode(null);
      setStudent(null);
      setStudents([]);
      setProfile(null);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession hors de SessionProvider');
  return v;
}
