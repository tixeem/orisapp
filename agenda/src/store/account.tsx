import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { accentOf } from '../theme';
import { addDays, addMonths, parse, stamp, startOfDay } from '../utils/date';

/* ---------- Types ---------- */

export type Account = {
  prenom: string;
  nom: string;
  accent: string;
  customAccent?: string;
  createdAt: number;
};

export type Agenda = { id: string; name: string; color: string; visible: boolean };

export type Repeat = 'none' | 'day' | 'week' | 'month' | 'year';

export type AgendaEvent = {
  id: string;
  title: string;
  agendaId: string;
  allDay: boolean;
  /** "AAAA-MM-JJTHH:mm", heure locale. */
  start: string;
  end: string;
  location: string;
  notes: string;
  /** Rappel en minutes avant le début (null = aucun). */
  alert: number | null;
  repeat: Repeat;
};

/** Une apparition d'un événement (les événements répétés en ont plusieurs). */
export type Occurrence = { ev: AgendaEvent; start: Date; end: Date; key: string };

export const AGENDA_COLORS = ['#3D7BFA', '#8E7CF0', '#2CB5C8', '#34C77B', '#F2545B', '#FF9F0A', '#F27BA6', '#A2845E'];

export const REPEAT_LABELS: Record<Repeat, string> = {
  none: 'Jamais', day: 'Chaque jour', week: 'Chaque semaine', month: 'Chaque mois', year: 'Chaque année',
};

export const ALERTS: { value: number | null; label: string }[] = [
  { value: null, label: 'Aucun' },
  { value: 0, label: "À l'heure" },
  { value: 5, label: '5 min avant' },
  { value: 15, label: '15 min avant' },
  { value: 30, label: '30 min avant' },
  { value: 60, label: '1 h avant' },
  { value: 1440, label: 'La veille' },
];

const K = { account: 'orisagenda.account', agendas: 'orisagenda.agendas', events: 'orisagenda.events', notifs: 'orisagenda.notifs' };

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

const DEFAULT_AGENDAS: Agenda[] = [
  { id: 'perso', name: 'Perso', color: '#3D7BFA', visible: true },
  { id: 'college', name: 'Collège', color: '#FF9F0A', visible: true },
  { id: 'sport', name: 'Sport', color: '#34C77B', visible: true },
  { id: 'anniv', name: 'Anniversaires', color: '#F27BA6', visible: true },
];

/* ---------- Répétitions ---------- */

function shift(d: Date, repeat: Repeat, n: number): Date {
  if (repeat === 'day') return addDays(d, n);
  if (repeat === 'week') return addDays(d, 7 * n);
  if (repeat === 'month') { const x = addMonths(d, n); x.setHours(d.getHours(), d.getMinutes()); return x; }
  if (repeat === 'year') { const x = addMonths(d, 12 * n); x.setHours(d.getHours(), d.getMinutes()); return x; }
  return d;
}

/** Toutes les apparitions des événements entre `from` (inclus) et `to` (exclu), triées. */
export function occurrences(events: AgendaEvent[], from: Date, to: Date): Occurrence[] {
  const out: Occurrence[] = [];
  for (const ev of events) {
    const s0 = parse(ev.start);
    const e0 = parse(ev.end);
    const len = Math.max(0, e0.getTime() - s0.getTime());
    const push = (s: Date) => {
      const e = new Date(s.getTime() + len);
      // Un événement « toute la journée » couvre jusqu'à la fin de son dernier jour.
      const endCmp = ev.allDay ? addDays(startOfDay(e), 1) : e;
      if (s < to && (endCmp > from || (len === 0 && s >= from))) out.push({ ev, start: s, end: e, key: `${ev.id}@${s.getTime()}` });
    };
    if (ev.repeat === 'none') {
      push(s0);
      continue;
    }
    // Saute directement près de la période demandée pour les répétitions quotidiennes/hebdo.
    let n = 0;
    const step = ev.repeat === 'day' ? 1 : ev.repeat === 'week' ? 7 : 0;
    if (step && from > s0) n = Math.max(0, Math.floor((from.getTime() - s0.getTime() - len) / (step * 864e5)) - 1);
    for (let guard = 0; guard < 800; guard++, n++) {
      const s = shift(s0, ev.repeat, n);
      if (s >= to) break;
      push(s);
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime() || Number(b.ev.allDay) - Number(a.ev.allDay));
}

/** Apparitions qui touchent un jour donné. */
export function dayOccurrences(events: AgendaEvent[], day: Date): Occurrence[] {
  const d0 = startOfDay(day);
  return occurrences(events, d0, addDays(d0, 1));
}

/* ---------- Rappels (notifications locales) ---------- */

let handlerSet = false;
function ensureHandler() {
  if (handlerSet || Platform.OS === 'web') return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function askNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    ensureHandler();
    const perm = await Notifications.getPermissionsAsync();
    if (perm.granted) return true;
    if (!perm.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

function alertText(ev: AgendaEvent, start: Date): string {
  if (ev.allDay) return 'Toute la journée';
  const t = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`;
  return ev.location ? `${t} · ${ev.location}` : `À ${t}`;
}

/** Reprogramme les rappels des 30 prochains jours (iOS en garde 64 au maximum). */
async function syncNotifications(events: AgendaEvent[], agendas: Agenda[]) {
  if (Platform.OS === 'web') return;
  try {
    const old: string[] = JSON.parse((await AsyncStorage.getItem(K.notifs)) ?? '[]');
    await Promise.all(old.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
    const withAlert = events.filter((e) => e.alert != null && agendas.find((a) => a.id === e.agendaId)?.visible !== false);
    if (!withAlert.length) {
      await AsyncStorage.setItem(K.notifs, '[]');
      return;
    }
    if (!(await askNotifications())) return;
    const now = new Date();
    const list = occurrences(withAlert, addDays(now, -1), addDays(now, 31))
      .map((o) => {
        const base = o.ev.allDay ? new Date(o.start.getFullYear(), o.start.getMonth(), o.start.getDate(), 9, 0) : o.start;
        return { o, at: new Date(base.getTime() - (o.ev.alert ?? 0) * 60_000) };
      })
      .filter((x) => x.at > now)
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, 60);
    const ids: string[] = [];
    for (const { o, at } of list) {
      const id = await Notifications.scheduleNotificationAsync({
        content: { title: o.ev.title || 'Événement', body: alertText(o.ev, o.start), sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
      }).catch(() => null);
      if (id) ids.push(id);
    }
    await AsyncStorage.setItem(K.notifs, JSON.stringify(ids));
  } catch {
    // Les rappels sont un plus : on ne bloque jamais l'app pour eux.
  }
}

/* ---------- Contexte ---------- */

type Ctx = {
  ready: boolean;
  account: Account | null;
  accent: string;
  agendas: Agenda[];
  events: AgendaEvent[];
  /** Événements des agendas affichés seulement. */
  visibleEvents: AgendaEvent[];
  createAccount: (a: Omit<Account, 'createdAt'>) => Promise<void>;
  updateAccount: (patch: Partial<Account>) => void;
  deleteAccount: () => Promise<void>;
  saveEvent: (ev: AgendaEvent) => void;
  deleteEvent: (id: string) => void;
  saveAgenda: (a: Agenda) => void;
  deleteAgenda: (id: string) => void;
};

const AccountContext = createContext<Ctx | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [agendas, setAgendas] = useState<Agenda[]>(DEFAULT_AGENDAS);
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const [a, g, e] = await Promise.all([K.account, K.agendas, K.events].map((k) => AsyncStorage.getItem(k)));
        if (a) setAccount(JSON.parse(a));
        if (g) setAgendas(JSON.parse(g));
        if (e) setEvents(JSON.parse(e));
      } catch {
        // données illisibles : on repart de zéro
      }
      loaded.current = true;
      setReady(true);
    })();
  }, []);

  // Sauvegarde + rappels à chaque changement (après le premier chargement).
  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(K.agendas, JSON.stringify(agendas)).catch(() => {});
    AsyncStorage.setItem(K.events, JSON.stringify(events)).catch(() => {});
    const t = setTimeout(() => syncNotifications(events, agendas), 600);
    return () => clearTimeout(t);
  }, [events, agendas]);

  const createAccount = useCallback(async (a: Omit<Account, 'createdAt'>) => {
    const acc = { ...a, createdAt: Date.now() };
    await AsyncStorage.setItem(K.account, JSON.stringify(acc));
    setAccount(acc);
  }, []);

  const updateAccount = useCallback((patch: Partial<Account>) => {
    setAccount((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(K.account, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const deleteAccount = useCallback(async () => {
    await AsyncStorage.multiRemove([K.account, K.agendas, K.events]);
    setEvents([]);
    setAgendas(DEFAULT_AGENDAS);
    setAccount(null);
  }, []);

  const saveEvent = useCallback((ev: AgendaEvent) => {
    setEvents((prev) => (prev.some((e) => e.id === ev.id) ? prev.map((e) => (e.id === ev.id ? ev : e)) : [...prev, ev]));
  }, []);
  const deleteEvent = useCallback((id: string) => setEvents((prev) => prev.filter((e) => e.id !== id)), []);

  const saveAgenda = useCallback((a: Agenda) => {
    setAgendas((prev) => (prev.some((x) => x.id === a.id) ? prev.map((x) => (x.id === a.id ? a : x)) : [...prev, a]));
  }, []);
  const deleteAgenda = useCallback((id: string) => {
    setAgendas((prev) => (prev.length <= 1 ? prev : prev.filter((x) => x.id !== id)));
    setEvents((prev) => prev.filter((e) => e.agendaId !== id));
  }, []);

  const value = useMemo<Ctx>(() => {
    const shown = new Set(agendas.filter((a) => a.visible).map((a) => a.id));
    return {
      ready, account, accent: accentOf(account), agendas, events,
      visibleEvents: events.filter((e) => shown.has(e.agendaId) || !agendas.some((a) => a.id === e.agendaId)),
      createAccount, updateAccount, deleteAccount, saveEvent, deleteEvent, saveAgenda, deleteAgenda,
    };
  }, [ready, account, agendas, events, createAccount, updateAccount, deleteAccount, saveEvent, deleteEvent, saveAgenda, deleteAgenda]);

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): Ctx {
  const c = useContext(AccountContext);
  if (!c) throw new Error('useAccount hors du AccountProvider');
  return c;
}

/** Couleur d'un événement (celle de son agenda). */
export function useColorOf() {
  const { agendas, accent } = useAccount();
  return useCallback((ev: AgendaEvent) => agendas.find((a) => a.id === ev.agendaId)?.color ?? accent, [agendas, accent]);
}

/** Nouvel événement vide, le jour donné, à l'heure pleine suivante. */
export function blankEvent(day: Date, agendaId: string): AgendaEvent {
  const now = new Date();
  const s = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.min(22, now.getHours() + 1), 0);
  return {
    id: newId(), title: '', agendaId, allDay: false, start: stamp(s), end: stamp(new Date(s.getTime() + 3600_000)),
    location: '', notes: '', alert: 15, repeat: 'none',
  };
}
