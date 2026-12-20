import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Homework, MyFiche, Seance } from '../api/types';
import { addDays, ymd } from '../utils/date';

type Api = { seances(days: string[]): Promise<Seance[]>; homework(): Promise<Homework[]> };

let cache: { api: Api; at: number; data: { seances: Seance[]; homework: Homework[] } } | null = null;

/** Jours de classe (lundi → samedi) des `weeks` dernières semaines, aujourd'hui compris. */
function schoolDays(weeks: number): string[] {
  const days: string[] = [];
  const today = new Date();
  for (let i = weeks * 7; i >= 0; i--) {
    const d = addDays(today, -i);
    if (d.getDay() !== 0) days.push(ymd(d));
  }
  return days;
}

/** Contenus de séance des 6 dernières semaines + devoirs (pour les contrôles à venir). Gardés 10 min. */
export async function getCours(api: Api, force = false) {
  if (!force && cache && cache.api === api && Date.now() - cache.at < 600_000) return cache.data;
  const [seances, homework] = await Promise.all([api.seances(schoolDays(6)), api.homework().catch(() => [] as Homework[])]);
  cache = { api, at: Date.now(), data: { seances, homework } };
  return cache.data;
}

const key = (studentId: number) => `oris.fiches.${studentId}`;

export async function loadMyFiches(studentId: number): Promise<MyFiche[]> {
  const raw = await AsyncStorage.getItem(key(studentId));
  const list: MyFiche[] = raw ? JSON.parse(raw) : [];
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveMyFiche(studentId: number, fiche: MyFiche): Promise<void> {
  const list = await loadMyFiches(studentId);
  const next = [fiche, ...list.filter((f) => f.id !== fiche.id)];
  await AsyncStorage.setItem(key(studentId), JSON.stringify(next));
}

export async function deleteMyFiche(studentId: number, id: string): Promise<void> {
  const list = await loadMyFiches(studentId);
  await AsyncStorage.setItem(key(studentId), JSON.stringify(list.filter((f) => f.id !== id)));
}
