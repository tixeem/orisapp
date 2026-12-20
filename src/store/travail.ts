import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ymd } from '../utils/date';

/** Session de travail chronométrée. Le temps se calcule à partir de l'heure de fin : il continue app fermée. */
export type WorkSession = {
  startedAt: number;
  durationMs: number;
  /** Heure de fin prévue (si la session tourne). */
  endAt: number | null;
  /** Temps restant figé (si la session est en pause). */
  pausedLeft: number | null;
  subject: string;
  task: string;
  notifId?: string | null;
};

export type WorkLog = { date: string; minutes: number; subject: string; task: string };

const CUR = (id: number) => `oris.travail.cur.${id}`;
const LOG = (id: number) => `oris.travail.log.${id}`;

let handlerSet = false;
function ensureHandler() {
  if (handlerSet || Platform.OS === 'web') return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
}

export function timeLeft(s: WorkSession, now = Date.now()): number {
  if (s.pausedLeft != null) return s.pausedLeft;
  return Math.max(0, (s.endAt ?? now) - now);
}

export async function getSession(id: number): Promise<WorkSession | null> {
  const raw = await AsyncStorage.getItem(CUR(id));
  return raw ? (JSON.parse(raw) as WorkSession) : null;
}

async function save(id: number, s: WorkSession | null) {
  if (s) await AsyncStorage.setItem(CUR(id), JSON.stringify(s));
  else await AsyncStorage.removeItem(CUR(id));
}

/** Programme la notification « session terminée » (si l'élève l'a autorisée). */
async function schedule(ms: number, subject: string): Promise<string | null> {
  if (Platform.OS === 'web' || ms < 1000) return null;
  try {
    ensureHandler();
    const perm = await Notifications.getPermissionsAsync();
    let ok = perm.granted;
    if (!ok && perm.canAskAgain) ok = (await Notifications.requestPermissionsAsync()).granted;
    if (!ok) return null;
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Session terminée',
        body: subject ? `Bravo, ta session de ${subject} est finie. Fais une pause !` : 'Bravo, ta session est finie. Fais une pause !',
        sound: true,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.round(ms / 1000) },
    });
  } catch {
    return null;
  }
}

async function unschedule(idNotif?: string | null) {
  if (!idNotif || Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(idNotif).catch(() => {});
}

export async function startSession(id: number, minutes: number, subject: string, task: string): Promise<WorkSession> {
  const ms = minutes * 60_000;
  const s: WorkSession = {
    startedAt: Date.now(), durationMs: ms, endAt: Date.now() + ms, pausedLeft: null, subject, task,
  };
  s.notifId = await schedule(ms, subject);
  await save(id, s);
  return s;
}

export async function pauseSession(id: number, s: WorkSession): Promise<WorkSession> {
  await unschedule(s.notifId);
  const next = { ...s, pausedLeft: timeLeft(s), endAt: null, notifId: null };
  await save(id, next);
  return next;
}

export async function resumeSession(id: number, s: WorkSession): Promise<WorkSession> {
  const left = s.pausedLeft ?? timeLeft(s);
  const next: WorkSession = { ...s, endAt: Date.now() + left, pausedLeft: null };
  next.notifId = await schedule(left, s.subject);
  await save(id, next);
  return next;
}

/** Termine la session (finie ou arrêtée) et note le temps réellement travaillé. */
export async function endSession(id: number, s: WorkSession): Promise<number> {
  await unschedule(s.notifId);
  const worked = Math.round((s.durationMs - timeLeft(s)) / 60_000);
  if (worked >= 1) {
    const log = await getLog(id);
    log.push({ date: ymd(new Date()), minutes: worked, subject: s.subject, task: s.task });
    await AsyncStorage.setItem(LOG(id), JSON.stringify(log.slice(-500)));
  }
  await save(id, null);
  return worked;
}

export async function getLog(id: number): Promise<WorkLog[]> {
  const raw = await AsyncStorage.getItem(LOG(id));
  return raw ? (JSON.parse(raw) as WorkLog[]) : [];
}

/** Minutes travaillées aujourd'hui et sur les 7 derniers jours. */
export function stats(log: WorkLog[]) {
  const today = ymd(new Date());
  const weekAgo = ymd(new Date(Date.now() - 6 * 86_400_000));
  const todayMin = log.filter((l) => l.date === today).reduce((n, l) => n + l.minutes, 0);
  const weekMin = log.filter((l) => l.date >= weekAgo).reduce((n, l) => n + l.minutes, 0);
  // Minutes par jour sur les 7 derniers jours (du plus ancien à aujourd'hui).
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 86_400_000);
    const key = ymd(d);
    return { date: d, minutes: log.filter((l) => l.date === key).reduce((n, l) => n + l.minutes, 0) };
  });
  // Série : jours consécutifs avec au moins une session, en finissant aujourd'hui ou hier.
  const set = new Set(log.map((l) => l.date));
  let streak = 0;
  for (let i = set.has(today) ? 0 : 1; set.has(ymd(new Date(Date.now() - i * 86_400_000))); i++) streak++;
  return { todayMin, weekMin, sessions: log.filter((l) => l.date === today).length, days, streak };
}

export function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}
