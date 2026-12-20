/**
 * Rédaction des fiches de révision avec l'API Gemini de Google (offre gratuite).
 * Chaque élève utilise sa propre clé, créée gratuitement sur Google AI Studio,
 * et gardée uniquement sur son téléphone (SecureStore).
 */
import type { CoursSource, GeneratedFiche } from './types';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const GEMINI_KEY_URL = 'https://aistudio.google.com/apikey';

export class GeminiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Json = any;

/** Modèles « flash » qui acceptent generateContent, du plus récent au plus ancien. */
let modelsCache: { key: string; list: string[] } | null = null;

function version(name: string): number {
  const m = name.match(/gemini-(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

async function listModels(key: string): Promise<string[]> {
  if (modelsCache?.key === key) return modelsCache.list;
  const res = await fetch(`${BASE}/models?pageSize=200&key=${encodeURIComponent(key)}`).catch(() => {
    throw new GeminiError(-1, 'Impossible de joindre Gemini. Vérifie ta connexion.');
  });
  const json: Json = await res.json().catch(() => ({}));
  if (!res.ok) throw toError(res.status, json);
  const all: { name: string; methods: string[] }[] = (json.models ?? []).map((m: Json) => ({
    name: String(m.name ?? '').replace(/^models\//, ''),
    methods: m.supportedGenerationMethods ?? [],
  }));
  const usable = all.filter(
    (m) => m.methods.includes('generateContent') && /^gemini-[\d.]+-flash/.test(m.name)
      && !/(image|tts|audio|live|embedding|thinking|computer)/.test(m.name),
  );
  const score = (n: string) =>
    version(n) * 10 - (/lite/.test(n) ? 3 : 0) - (/(preview|exp)/.test(n) ? 5 : 0) - (/-\d{3,}$/.test(n) ? 1 : 0);
  const list = usable.map((m) => m.name).sort((a, b) => score(b) - score(a));
  if (!list.length) list.push('gemini-2.5-flash', 'gemini-2.5-flash-lite');
  modelsCache = { key, list };
  return list;
}

function toError(status: number, json: Json): GeminiError {
  const msg: string = json?.error?.message ?? '';
  const reason: string = JSON.stringify(json?.error?.details ?? '');
  if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(msg + reason)) {
    return new GeminiError(401, "Ta clé Gemini n'est pas valide. Vérifie-la dans les réglages d'Oris cours.");
  }
  if (status === 401 || status === 403) {
    if (/location|region|country/i.test(msg)) return new GeminiError(403, "Gemini n'est pas disponible depuis ce pays.");
    return new GeminiError(401, "Ta clé Gemini est refusée. Crée-en une nouvelle sur Google AI Studio.");
  }
  if (status === 429) return new GeminiError(429, 'Limite gratuite de Gemini atteinte. Réessaie dans une minute.');
  if (status === 413 || /payload size|too large/i.test(msg)) return new GeminiError(413, 'Ton cours est trop lourd. Essaie avec moins de photos ou un PDF plus court.');
  if (status >= 500) return new GeminiError(status, 'Gemini est momentanément indisponible. Réessaie dans un instant.');
  return new GeminiError(status, msg ? `Gemini (${status}) : ${msg}` : `Erreur Gemini (${status}).`);
}

/** Vérifie qu'une clé fonctionne (sans consommer de quota de génération). */
export async function checkKey(key: string): Promise<void> {
  modelsCache = null;
  await listModels(key.trim());
}

const PROMPT = (opts: { subject?: string; level: 'courte' | 'complete'; classe?: string }) => `Tu es un professeur qui rédige des fiches de révision pour un élève${opts.classe ? ` de ${opts.classe}` : ''} en France.
À partir du cours fourni (photos, PDF ou texte), rédige une fiche de révision ${opts.level === 'courte' ? "courte et synthétique (l'essentiel seulement)" : 'complète et détaillée'}, en français, claire et fidèle au cours.
${opts.subject ? `La matière est : ${opts.subject}.` : 'Déduis la matière du contenu.'}
N'invente rien qui ne soit pas dans le cours ou qui ne soit pas indispensable pour le comprendre.
Si le cours est illisible ou vide, renvoie un titre "Cours illisible" et explique-le dans "resume".

Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, de cette forme :
{
  "titre": "titre court du chapitre",
  "matiere": "nom de la matière",
  "resume": "résumé du cours en 2 à 4 phrases",
  "parties": [{ "titre": "titre de la partie", "points": ["idée clé", "idée clé"] }],
  "definitions": [{ "terme": "mot", "definition": "définition simple" }],
  "formules": ["formule ou règle importante, avec sa signification"],
  "dates": [{ "date": "date", "evenement": "ce qui s'est passé" }],
  "a_retenir": ["les 3 à 6 choses les plus importantes"],
  "cartes": [{ "question": "question de révision", "reponse": "réponse courte" }]
}
Mets des tableaux vides pour les rubriques qui ne s'appliquent pas. Fais entre ${opts.level === 'courte' ? '6 et 10' : '10 et 20'} cartes de révision variées.`;

function parseJson(text: string): Json {
  const clean = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  try {
    return JSON.parse(clean);
  } catch {
    const a = clean.indexOf('{');
    const b = clean.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(clean.slice(a, b + 1));
    throw new GeminiError(0, "Gemini a renvoyé une réponse inattendue. Réessaie.");
  }
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

function normalize(j: Json): Omit<GeneratedFiche, 'id' | 'createdAt' | 'source'> {
  return {
    title: str(j.titre) || 'Fiche de révision',
    subject: str(j.matiere),
    summary: str(j.resume),
    sections: arr<Json>(j.parties)
      .map((p) => ({ title: str(p?.titre), points: arr<unknown>(p?.points).map(str).filter(Boolean) }))
      .filter((p) => p.title || p.points.length),
    definitions: arr<Json>(j.definitions)
      .map((d) => ({ term: str(d?.terme), def: str(d?.definition) }))
      .filter((d) => d.term && d.def),
    formulas: arr<unknown>(j.formules).map(str).filter(Boolean),
    dates: arr<Json>(j.dates)
      .map((d) => ({ date: str(d?.date), event: str(d?.evenement) }))
      .filter((d) => d.date && d.event),
    keyPoints: arr<unknown>(j.a_retenir).map(str).filter(Boolean),
    cards: arr<Json>(j.cartes)
      .map((c) => ({ q: str(c?.question), a: str(c?.reponse) }))
      .filter((c) => c.q && c.a),
  };
}

export async function generateFiche(
  key: string,
  sources: CoursSource[],
  opts: { subject?: string; level: 'courte' | 'complete'; classe?: string },
): Promise<Omit<GeneratedFiche, 'id' | 'createdAt' | 'source'>> {
  const parts: Json[] = [];
  for (const s of sources) {
    if (s.kind === 'text') parts.push({ text: `Cours :\n${s.text}` });
    else parts.push({ inlineData: { mimeType: s.mimeType, data: s.base64 } });
  }
  parts.push({ text: PROMPT(opts) });

  // Gemini refuse les envois de plus de 20 Mo : on prévient avant d'envoyer.
  const size = parts.reduce((n, p) => n + (p.inlineData?.data?.length ?? p.text?.length ?? 0), 0);
  if (size > 18 * 1024 * 1024) {
    throw new GeminiError(413, 'Ton cours est trop lourd pour Gemini. Enlève quelques photos ou coupe le PDF en plusieurs parties.');
  }

  const models = await listModels(key);
  let last: GeminiError | null = null;
  // On tente le meilleur modèle, puis les suivants s'il échoue (quota gratuit épuisé, modèle indisponible…).
  for (const model of models.slice(0, 4)) {
    let res: Response;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 120_000);
    try {
      res = await fetch(`${BASE}/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
        }),
        signal: ctrl.signal,
      });
    } catch {
      clearTimeout(timer);
      if (ctrl.signal.aborted) {
        last = new GeminiError(408, 'Gemini met trop de temps à répondre. Réessaie avec moins de pages.');
        continue;
      }
      throw new GeminiError(-1, 'Impossible de joindre Gemini. Vérifie ta connexion.');
    }
    clearTimeout(timer);
    const json: Json = await res.json().catch(() => ({}));
    if (!res.ok) {
      last = toError(res.status, json);
      // Clé refusée ou envoi trop gros : inutile d'essayer un autre modèle.
      if (last.status === 401 || last.status === 413) throw last;
      continue;
    }
    const cand = json.candidates?.[0];
    const text = arr<Json>(cand?.content?.parts)
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('');
    if (!text) {
      if (json.promptFeedback?.blockReason || cand?.finishReason === 'SAFETY') {
        throw new GeminiError(0, 'Gemini a refusé ce contenu. Essaie avec un autre cours.');
      }
      last = new GeminiError(0, "Gemini n'a rien répondu. Réessaie.");
      continue;
    }
    try {
      return normalize(parseJson(text));
    } catch (e) {
      last = e instanceof GeminiError ? e : new GeminiError(0, 'Gemini a renvoyé une fiche incomplète. Réessaie.');
    }
  }
  throw last ?? new GeminiError(0, 'Gemini est indisponible.');
}
