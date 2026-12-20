import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';
import {
  answerDoubleAuth, DoubleAuthKey, EDClient, EDError, login, LoginNeeds2FA,
} from '../api/ecoledirecte';
import type { Student } from '../api/types';
import { accentOf, AccentName } from '../theme';
import type { HomeSection } from './home';

export type Profile = {
  pseudo: string;
  avatarUri: string | null;
  objectif: number;
  accent: AccentName | 'custom';
  /** Couleur choisie par l'élève (#RRGGBB) quand accent vaut 'custom'. */
  customAccent?: string;
  /** Notes masquées jusqu'à un appui. */
  hideGrades?: boolean;
  /** Ordre et visibilité des blocs de l'accueil. */
  home?: HomeSection[];
};

type Creds = { identifiant: string; motdepasse: string; fa: DoubleAuthKey[]; studentId?: number };

type Api = Pick<EDClient, 'grades' | 'homework' | 'setHomeworkDone' | 'timetable' | 'messages' | 'message' | 'contacts' | 'sendMessage'>;

type State = {
  ready: boolean;
  student: Student | null;
  students: Student[];
  profile: Profile | null;
  accent: string;
  api: Api;
  /** true si les notes doivent être masquées maintenant. */
  gradesHidden: boolean;
  revealGrades(): void;
  signIn(identifiant: string, motdepasse: string): Promise<LoginNeeds2FA | null>;
  answer2fa(challenge: LoginNeeds2FA, rawChoice: string): Promise<void>;
  switchStudent(id: number): Promise<void>;
  saveProfile(p: Profile): Promise<void>;
  signOut(): Promise<void>;
};

const CREDS_KEY = 'oris.creds';
const profileKey = (s: Student) => `oris.profile.${s.id}`;

// SecureStore n'existe pas sur le web : on retombe sur AsyncStorage.
const secure = {
  get: (k: string) => (Platform.OS === 'web' ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v)),
  del: (k: string) => (Platform.OS === 'web' ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k)),
};

export const DEFAULT_PROFILE = (s: Student): Profile => ({
  pseudo: s.prenom,
  avatarUri: null,
  objectif: 14,
  accent: 'indigo',
});

const Ctx = createContext<State | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [student, setStudent] = useState<Student | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [revealed, setRevealed] = useState(false);

  // Les notes redeviennent masquées dès qu'on quitte l'app.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') setRevealed(false);
    });
    return () => sub.remove();
  }, []);
  const client = useRef<EDClient | null>(null);
  const creds = useRef<Creds | null>(null);

  const loadProfile = useCallback(async (s: Student) => {
    const raw = await AsyncStorage.getItem(profileKey(s));
    setProfile(raw ? { ...DEFAULT_PROFILE(s), ...JSON.parse(raw) } : null);
  }, []);

  const finishLogin = useCallback(
    async (token: string, list: Student[], c: Creds) => {
      const chosen = list.find((s) => s.id === c.studentId) ?? list[0];
      client.current = new EDClient(token, chosen.id);
      creds.current = { ...c, studentId: chosen.id };
      await secure.set(CREDS_KEY, JSON.stringify(creds.current));
      await loadProfile(chosen);
      setStudents(list);
      setStudent(chosen);
    },
    [loadProfile],
  );

  /** Reconnexion silencieuse avec les identifiants enregistrés (jeton expiré). */
  const relogin = useCallback(async () => {
    const c = creds.current;
    if (!c) throw new EDError(0, 'Session expirée.');
    const r = await login(c.identifiant, c.motdepasse, c.fa);
    if (r.kind !== 'ok') throw new EDError(250, 'École Directe demande une nouvelle vérification. Reconnecte-toi.');
    const chosen = r.students.find((s) => s.id === c.studentId) ?? r.students[0];
    client.current = new EDClient(r.token, chosen.id);
  }, []);

  // Restauration de la session au lancement.
  useEffect(() => {
    (async () => {
      try {
        const raw = await secure.get(CREDS_KEY);
        if (raw) {
          const c: Creds = JSON.parse(raw);
          const r = await login(c.identifiant, c.motdepasse, c.fa);
          if (r.kind === 'ok') await finishLogin(r.token, r.students, c);
        }
      } catch {
        // Pas de réseau ou identifiants modifiés : retour à l'écran de connexion.
      } finally {
        setReady(true);
      }
    })();
  }, [finishLogin]);

  const api = useMemo<Api>(() => {
    const run = async <T,>(fn: (c: EDClient) => Promise<T>): Promise<T> => {
      if (!client.current) throw new EDError(0, 'Non connecté.');
      try {
        return await fn(client.current);
      } catch (e) {
        if (e instanceof EDError && e.isAuthError) {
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
      messages: (box) => run((c) => c.messages(box)),
      message: (id, box) => run((c) => c.message(id, box)),
      contacts: (classeId) => run((c) => c.contacts(classeId)),
      sendMessage: (to, subject, body) => run((c) => c.sendMessage(to, subject, body)),
    };
    // `student` dans les dépendances : les écrans rechargent quand on change d'élève.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relogin, student]);

  const value: State = {
    gradesHidden: !!profile?.hideGrades && !revealed,
    revealGrades: () => setRevealed(true),
    ready,
    student,
    students,
    profile,
    accent: accentOf(profile),
    api,
    async signIn(identifiant, motdepasse) {
      const saved = await secure.get(CREDS_KEY);
      const prev: Creds | null = saved ? JSON.parse(saved) : null;
      // Réutilise la clé de double authentification si c'est le même compte.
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
      const { key, result } = await answerDoubleAuth(challenge, rawChoice, c.identifiant, c.motdepasse);
      await finishLogin(result.token, result.students, { ...c, fa: [key] });
    },
    async switchStudent(id) {
      const s = students.find((x) => x.id === id);
      if (!s || !client.current || !creds.current) return;
      client.current = new EDClient(client.current.token, s.id);
      creds.current = { ...creds.current, studentId: s.id };
      await secure.set(CREDS_KEY, JSON.stringify(creds.current));
      await loadProfile(s);
      setStudent(s);
    },
    async saveProfile(p) {
      if (!student) return;
      await AsyncStorage.setItem(profileKey(student), JSON.stringify(p));
      setProfile(p);
    },
    async signOut() {
      await secure.del(CREDS_KEY);
      client.current = null;
      creds.current = null;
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
