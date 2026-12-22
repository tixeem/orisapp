import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { GeneratedFiche } from '../api/types';

/* ---------- Clé Gemini (reste sur le téléphone) ---------- */

const KEY_NAME = 'oris.gemini';
const web = Platform.OS === 'web';

export async function getGeminiKey(): Promise<string | null> {
  return web ? AsyncStorage.getItem(KEY_NAME) : SecureStore.getItemAsync(KEY_NAME);
}

export async function setGeminiKey(key: string | null): Promise<void> {
  if (key) await (web ? AsyncStorage.setItem(KEY_NAME, key) : SecureStore.setItemAsync(KEY_NAME, key));
  else await (web ? AsyncStorage.removeItem(KEY_NAME) : SecureStore.deleteItemAsync(KEY_NAME));
}

/* ---------- Historique des fiches ---------- */

const listKey = (studentId: number) => `oris.fichesia.${studentId}`;
const legacyKey = (studentId: number) => `oris.fiches.${studentId}`;

/** Les fiches écrites à la main dans l'ancienne version deviennent des fiches de l'historique. */
async function migrate(studentId: number): Promise<GeneratedFiche[]> {
  const raw = await AsyncStorage.getItem(legacyKey(studentId));
  if (!raw) return [];
  const old: { id: string; subject: string; title: string; body: string; updatedAt: number }[] = JSON.parse(raw);
  const out = old.map<GeneratedFiche>((f) => {
    const lines = f.body.split('\n').map((l) => l.replace(/^[\s•\-–*]+/, '').trim()).filter(Boolean);
    const defs = lines
      .map((l) => l.match(/^([^:=]{2,60}?)\s*[:=]\s+(.{2,})$/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => ({ term: m[1].trim(), def: m[2].trim() }));
    return {
      id: f.id,
      createdAt: f.updatedAt,
      source: 'texte',
      title: f.title || 'Ma fiche',
      subject: f.subject,
      summary: '',
      sections: lines.length ? [{ title: 'Mes notes', points: lines }] : [],
      definitions: defs,
      formulas: [],
      dates: [],
      keyPoints: [],
      cards: defs.map((d) => ({ q: d.term, a: d.def })),
    };
  });
  await AsyncStorage.setItem(listKey(studentId), JSON.stringify(out));
  await AsyncStorage.removeItem(legacyKey(studentId));
  return out;
}

export async function loadFiches(studentId: number): Promise<GeneratedFiche[]> {
  const raw = await AsyncStorage.getItem(listKey(studentId));
  const list: GeneratedFiche[] = raw ? JSON.parse(raw) : await migrate(studentId);
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getFiche(studentId: number, id: string): Promise<GeneratedFiche | null> {
  return (await loadFiches(studentId)).find((f) => f.id === id) ?? null;
}

export async function saveFiche(studentId: number, fiche: GeneratedFiche): Promise<void> {
  const list = await loadFiches(studentId);
  await AsyncStorage.setItem(listKey(studentId), JSON.stringify([fiche, ...list.filter((f) => f.id !== fiche.id)]));
}

export async function deleteFiche(studentId: number, id: string): Promise<void> {
  const list = await loadFiches(studentId);
  await AsyncStorage.setItem(listKey(studentId), JSON.stringify(list.filter((f) => f.id !== id)));
}

/** Texte brut d'une fiche (pour la partager). */
export function ficheToText(f: GeneratedFiche): string {
  const out: string[] = [`${f.title}${f.subject ? ` — ${f.subject}` : ''}`, ''];
  if (f.summary) out.push(f.summary, '');
  for (const s of f.sections) {
    out.push(s.title.toUpperCase(), ...s.points.map((p) => `• ${p}`));
    if (s.example) out.push(`  Exemple : ${s.example}`);
    out.push('');
  }
  if (f.definitions.length) {
    out.push('DÉFINITIONS', ...f.definitions.map((d) => `${d.term} : ${d.def}${d.example ? ` (ex. : ${d.example})` : ''}`), '');
  }
  for (const m of f.methods ?? []) out.push(`MÉTHODE — ${m.title}`, ...m.steps.map((x, i) => `${i + 1}. ${x}`), '');
  if (f.pitfalls?.length) out.push('PIÈGES À ÉVITER', ...f.pitfalls.map((x) => `✗ ${x}`), '');
  if (f.tips?.length) out.push('ASTUCES', ...f.tips.map((x) => `→ ${x}`), '');
  if (f.formulas.length) out.push('FORMULES', ...f.formulas.map((x) => `• ${x}`), '');
  if (f.dates.length) out.push('DATES', ...f.dates.map((d) => `${d.date} : ${d.event}`), '');
  for (const t of f.tables ?? []) out.push(t.title.toUpperCase(), ...[t.columns, ...t.rows].map((r) => r.join(' | ')), '');
  if (f.keyPoints.length) out.push('À RETENIR', ...f.keyPoints.map((p) => `★ ${p}`), '');
  if (f.exam?.length) out.push('COMME AU CONTRÔLE', ...f.exam.flatMap((x, i) => [`${i + 1}. ${x.q}`, `   Corrigé : ${x.answer}`]), '');
  out.push('Rédigée avec Oris cours');
  // Le gras **…** n'a pas de sens dans un texte partagé.
  return out.join('\n').replace(/\*\*(.+?)\*\*/g, '$1');
}
