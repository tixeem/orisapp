/**
 * Rédaction automatique des fiches de révision, sans IA ni serveur :
 * on analyse ce que les profs écrivent dans le cahier de texte (contenus de séance)
 * pour en tirer chapitres, définitions, vocabulaire, formules et cartes de révision.
 */
import type { Homework, Seance } from '../api/types';

export type Card = { q: string; a: string };

export type Fiche = {
  subject: string;
  teacher: string;
  from: string;
  to: string;
  count: number;
  chapters: string[];
  keyPoints: string[];
  vocab: { term: string; def: string }[];
  formulas: string[];
  timeline: { date: string; text: string }[];
  nextTest: Homework | null;
  cards: Card[];
};

const ADMIN = /\b(exercices?|exos?|p\.\s?\d|pages?\s?\d|devoirs?|à faire|a faire|correction|corrigé|cahier|manuel|photocopie|fiche d'exercice|évaluation|contrôle|interro|ds\b|dm\b|rendre|apporter|lire|relire|terminer|finir|revoir|réviser|apprendre)/i;
const CHAPTER = /^(chapitre|chap\.?|leçon|lecon|thème|theme|séquence|sequence|partie|unité|unite|unit|module|objet d'étude|dossier)\b/i;
const NUMBERED = /^((?:[IVX]{1,4}|\d{1,2}|[A-H])[.)\-–]\s+)(\S.{2,80})$/;
const DEFINITION = /\b(est (?:un|une|le|la|l'|l’|ce|celui|celle)|sont (?:des|les)|se définit|on appelle|on nomme|désigne|signifie|correspond à|permet de)\b/i;

function cleanLine(l: string) {
  return l.replace(/^[\s•\-–*·>]+/, '').replace(/\s+/g, ' ').trim();
}

function sentences(text: string): string[] {
  return text
    .split(/\n|(?<=[.!?])\s+(?=[A-ZÀ-Ý])/)
    .map(cleanLine)
    .filter((s) => s.length >= 3);
}

function uniq<T>(arr: T[], key: (x: T) => string = (x) => String(x).toLowerCase()): T[] {
  const seen = new Set<string>();
  return arr.filter((x) => {
    const k = key(x);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function isTitleCase(s: string) {
  const letters = s.replace(/[^A-Za-zÀ-ÿ]/g, '');
  return letters.length >= 4 && letters === letters.toUpperCase() && s.length <= 80 && !/[=+≈≤≥]/.test(s);
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function shorten(s: string, n = 150) {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

/** Sujet d'une phrase de définition (« La photosynthèse est… » → « la photosynthèse »). */
function definitionSubject(s: string): string | null {
  const m = s.match(DEFINITION);
  if (!m || m.index == null) return null;
  const subj = s.slice(0, m.index).replace(/[,:;]+$/, '').trim();
  const words = subj.split(/\s+/).length;
  if (!subj || words > 7 || /^(il|elle|on|cela|ceci|ce|c'|qui|que)$/i.test(subj)) return null;
  return subj;
}

export function buildFiche(subject: string, seances: Seance[], homework: Homework[], today: string): Fiche {
  const list = seances.filter((s) => s.subject === subject).sort((a, b) => a.date.localeCompare(b.date));
  const chapters: string[] = [];
  const keyPoints: string[] = [];
  const vocab: { term: string; def: string }[] = [];
  const formulas: string[] = [];
  const timeline: { date: string; text: string }[] = [];

  for (const s of list) {
    const lines = s.content.split('\n').map(cleanLine).filter(Boolean);
    const useful = lines.filter((l) => !ADMIN.test(l) || CHAPTER.test(l));
    timeline.push({ date: s.date, text: shorten((useful[0] ?? lines[0] ?? '').replace(/:$/, ''), 140) });

    for (const l of lines) {
      if (CHAPTER.test(l) && l.length <= 100) {
        chapters.push(cap(l.replace(/[:.]+$/, '')));
        continue;
      }
      const num = l.match(NUMBERED);
      if ((num && !ADMIN.test(l) && l.length <= 90 && !l.includes('=')) || (isTitleCase(l) && !ADMIN.test(l))) {
        chapters.push(cap((num ? num[2] : l.charAt(0) + l.slice(1).toLowerCase()).replace(/[:.]+$/, '')));
        continue;
      }
      if (ADMIN.test(l)) continue;
      if (/[=≈≤≥]/.test(l) && /\d|[+\-*/^²³]/.test(l) && l.length <= 90) {
        formulas.push(l);
        continue;
      }
      const v = l.match(/^([^:=]{2,45}?)\s*[:=–-]\s+(.{6,220})$/);
      if (v && v[1].split(/\s+/).length <= 5 && !/\d{1,2}h/.test(v[1])) {
        vocab.push({ term: cap(v[1].trim()), def: cap(v[2].trim()) });
        continue;
      }
      for (const sent of sentences(l)) {
        if (DEFINITION.test(sent) && sent.length <= 260 && !ADMIN.test(sent)) keyPoints.push(cap(sent));
      }
    }
  }

  const tests = homework
    .filter((h) => h.subject === subject && h.isTest && h.dueDate >= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const v = uniq(vocab, (x) => x.term.toLowerCase());
  const k = uniq(keyPoints);
  const f = uniq(formulas);
  const cards: Card[] = [
    ...v.map((x) => ({ q: x.term, a: x.def })),
    ...k.flatMap((s) => {
      const subj = definitionSubject(s);
      return subj ? [{ q: `Qu'est-ce que ${subj.replace(/^(le|la|les|l'|l’|un|une|des)\s*/i, (m) => m.toLowerCase())} ?`, a: s }] : [];
    }),
    ...f.flatMap((x) => {
      const [left] = x.split(/[=≈]/);
      return left && left.trim().length <= 30 ? [{ q: `Complète : ${left.trim()} = ?`, a: x }] : [];
    }),
  ];

  return {
    subject,
    teacher: list[list.length - 1]?.teacher ?? '',
    from: list[0]?.date ?? '',
    to: list[list.length - 1]?.date ?? '',
    count: list.length,
    chapters: uniq([...chapters].reverse()).reverse().slice(-12),
    keyPoints: k.slice(-20),
    vocab: v.slice(-30),
    formulas: f.slice(-15),
    timeline: timeline.reverse(),
    nextTest: tests[0] ?? null,
    cards: uniq(cards, (c) => c.q.toLowerCase()),
  };
}

/** Cartes à partir d'une fiche écrite par l'élève : chaque ligne « terme : définition ». */
export function cardsFromText(body: string): Card[] {
  return body
    .split('\n')
    .map(cleanLine)
    .map((l) => l.match(/^([^:=]{2,60}?)\s*[:=]\s+(.{2,})$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ q: cap(m[1].trim()), a: cap(m[2].trim()) }));
}

/** Transforme une fiche automatique en texte modifiable. */
export function ficheToText(f: Fiche): string {
  const parts: string[] = [];
  if (f.chapters.length) parts.push('CHAPITRES', ...f.chapters.map((c) => `• ${c}`), '');
  if (f.keyPoints.length) parts.push('À RETENIR', ...f.keyPoints.map((c) => `• ${c}`), '');
  if (f.vocab.length) parts.push('VOCABULAIRE', ...f.vocab.map((v) => `${v.term} : ${v.def}`), '');
  if (f.formulas.length) parts.push('FORMULES', ...f.formulas, '');
  return parts.join('\n').trim();
}
