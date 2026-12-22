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

type Opts = { subject?: string; level: 'courte' | 'complete'; classe?: string };

/** Ce qui fait une bonne fiche change selon la matière. */
const GUIDES: [RegExp, string][] = [
  [/math/i, 'Maths : pour chaque propriété, donne ses conditions ("si… alors…"), puis un exemple calculé ligne par ligne. Mets les savoir-faire dans "methodes".'],
  [/phys|chimi/i, "Physique-chimie : donne chaque formule avec le nom et l'unité de chaque grandeur, les conversions utiles et un calcul rédigé."],
  [/svt|vie et de la terre|biolog/i, 'SVT : explique les mécanismes comme une chaîne de causes ("A, donc B, ce qui entraîne C") et relie chaque notion à une observation ou une expérience du cours.'],
  [/hist|géo|geo|emc|civique/i, 'Histoire-géo-EMC : pour chaque événement, donne le contexte, les causes, les acteurs, le déroulement et les conséquences. En géographie, cite des lieux et des chiffres du cours.'],
  [/fran[cç]ais|litt/i, "Français : en grammaire, donne la règle, l'astuce pour la reconnaître et une phrase d'exemple analysée. En littérature, donne l'auteur, l'époque, le genre, les thèmes et des citations du cours avec leur effet."],
  [/angl|espagn|allem|ital|lv\d|langue|latin|grec/i, "Langues : donne la règle, sa construction, l'emploi et des phrases avec leur traduction. Mets le vocabulaire dans \"definitions\" (mot étranger, puis traduction)."],
  [/techno|nsi|snt|informat/i, "Technologie et informatique : explique à quoi sert chaque élément, comment il fonctionne et donne un cas concret."],
  [/\bses\b|[ée]cono|social/i, 'SES : définis précisément chaque notion, explique le mécanisme et illustre-le avec un chiffre ou un cas du cours.'],
];

function guide(subject?: string): string {
  const hit = subject ? GUIDES.find(([re]) => re.test(subject)) : null;
  if (hit) return `- ${hit[1]}`;
  if (subject) return '- Adapte la fiche à ce qui est évalué dans cette matière.';
  return `- Applique le conseil qui correspond à la matière :\n${GUIDES.map(([, t]) => `  · ${t}`).join('\n')}`;
}

/**
 * La fiche est demandée en deux moitiés, écrites en même temps : l'attente est
 * celle de la plus longue des deux, pas de leur somme.
 */
type Half = 'cours' | 'entrainement';

const FORMAT: Record<Half, string> = {
  cours: `{
  "illisible": ["passage du cours que tu n'as pas pu lire, avec l'endroit (ex. bas de la page 2)"],
  "titre": "titre court du chapitre",
  "matiere": "nom de la matière",
  "resume": "l'idée générale du chapitre en 2 phrases simples, comme si tu l'expliquais à un ami",
  "parties": [{ "titre": "titre de la partie", "points": ["point avec **mot-clé**"], "exemple": "exemple concret ou chaîne vide" }],
  "definitions": [{ "terme": "mot", "definition": "définition simple et exacte", "exemple": "exemple ou chaîne vide" }],
  "tableaux": [{ "titre": "ce qu'on compare", "colonnes": ["", "A", "B"], "lignes": [["critère", "valeur pour A", "valeur pour B"]] }],
  "formules": ["formule ou règle, avec la signification de chaque lettre, son unité et quand l'utiliser"],
  "dates": [{ "date": "date", "evenement": "ce qui s'est passé et pourquoi c'est important" }],
  "methodes": [{ "titre": "Comment …", "etapes": ["étape 1", "étape 2"] }],
  "a_retenir": ["les choses les plus importantes"]
}`,
  entrainement: `{
  "pieges": ["erreur fréquente, puis la bonne façon de faire"],
  "astuces": ["moyen mnémotechnique ou astuce pour retenir"],
  "cartes": [{ "question": "question", "reponse": "réponse courte" }],
  "quiz": [{ "question": "question", "choix": ["A", "B", "C", "D"], "bonne": 0, "explication": "pourquoi" }],
  "controle": [{ "question": "question comme au contrôle", "points": 3, "corrige": "réponse rédigée qui aurait tous les points" }]
}`,
};

const PROMPT = (opts: Opts, half: Half) => {
  const court = opts.level === 'courte';
  const brevet = /^\s*3/.test(opts.classe ?? '');
  const task = half === 'cours'
    ? `tu rédiges une fiche qui permet à un élève de comprendre, de retenir et de réussir son contrôle${brevet ? ' et le brevet' : ''} sans rouvrir son cahier.
Fiche ${court ? "COURTE : seulement l'essentiel, phrases très brèves" : 'COMPLÈTE : toutes les notions du cours, bien expliquées'}.`
    : `tu prépares les exercices qui permettent à un élève de vérifier qu'il sait son cours avant le contrôle${brevet ? ' et le brevet' : ''}.`;
  const rules = half === 'cours'
    ? `Qualité :
- Explique le pourquoi et le comment, pas seulement le quoi. Un point comme "La photosynthèse est importante" est inutile ; écris "**Photosynthèse** : la plante fabrique sa matière organique à partir d'eau et de CO₂, grâce à la **lumière**".
- Suis l'ordre et le plan du cours. Une partie = une notion. ${court ? '2 à 3 points' : '3 à 6 points'} par partie, chacun court, précis et compréhensible seul.
- Des mots simples. Mets les mots techniques dans "definitions".
- Va droit au but : ne répète pas la même information dans deux rubriques. "a_retenir" résume les ${court ? '3' : '4 à 6'} idées à savoir par cœur.
- Mets en gras 1 à 3 mots-clés par point avec **double astérisque**, uniquement dans les points, les définitions et "a_retenir".
- Fais un tableau quand le cours permet de comparer ou de classer. 2 à 4 colonnes, 2 à 6 lignes, cellules de quelques mots.
${guide(opts.subject)}`
    : `Exercices :
- Ne pose des questions que sur ce qui est dans le cours, en couvrant toutes ses notions.
- ${court ? '6' : '10 à 14'} cartes variées : définition, explication, application, exemple à reconnaître. Une seule information par carte.
- ${court ? '4' : '6 à 8'} questions de quiz, de la plus facile à la plus difficile. 4 choix de même longueur ; les mauvaises réponses reprennent les vraies confusions des élèves. "bonne" est l'index de la seule bonne réponse, à partir de 0 : vérifie-le. L'explication tient en une phrase.
- ${court ? '1 question' : '2 ou 3 questions'} "controle" à rédiger, à justifier ou à calculer, comme un vrai professeur. Corrigé complet mais sans longueur.
- ${court ? '1 ou 2' : '2 à 4'} pièges et 1 à 3 astuces vraiment utiles.`;
  return `Tu es un excellent professeur${opts.classe ? ` de ${opts.classe}` : ''} en France. À partir du cours fourni (photos, PDF ou texte), ${task}
${opts.subject ? `Matière : ${opts.subject}.` : 'Déduis la matière du contenu.'}

Lis tout le cours, y compris les marges, les schémas, les encadrés et ce qui est souligné : c'est souvent le plus important.
Les faits, dates, chiffres, noms et formules viennent du cours : recopie-les exactement et n'invente rien. Tu peux ajouter un exemple simple si le cours n'en donne pas. ${half === 'cours' ? 'Si un passage est illisible, ne devine pas : signale-le dans "illisible".' : 'Ne pose pas de question sur un passage illisible.'}

${rules}

Écriture : français correct, au tutoiement, sans emoji. Jamais de LaTeX ni de signe $ : écris les maths en texte (x², √2, 3/4, ×, ≤, →, H₂O).
${half === 'cours' ? 'Si tout le cours est illisible ou vide, renvoie le titre "Cours illisible" et explique-le dans "resume".\n' : ''}
Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour :
${FORMAT[half]}
Mets un tableau vide pour une rubrique qui ne s'applique pas à ce cours.`;
};

function parseJson(text: string): Json {
  const clean = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  const body = clean.slice(Math.max(0, clean.indexOf('{')), clean.lastIndexOf('}') + 1);
  // Dernier essai : un antislash isolé (ex. « \\sqrt ») rend le JSON invalide.
  for (const t of [clean, body, body.replace(/\\(?!["\\/bfnrtu])/g, '\\\\')]) {
    try {
      return JSON.parse(t);
    } catch {}
  }
  throw new GeminiError(0, 'Gemini a renvoyé une réponse inattendue. Réessaie.');
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
/** Texte sans le gras **…** (cartes et quiz s'affichent en texte simple). */
const plain = (v: unknown) => str(v).replace(/\*\*(.+?)\*\*/g, '$1');

type Draft = Omit<GeneratedFiche, 'id' | 'createdAt' | 'source'>;

/** Mélange les choix : les modèles mettent souvent la bonne réponse au même endroit. */
function shuffle<Q extends { choices: string[]; answer: number }>(q: Q): Q {
  // « Toutes les réponses », « A et B »… n'ont de sens qu'à leur place.
  if (q.choices.some((c) => /(toutes|aucune|ci-dessus|précédent)|^[A-D] et [A-D]/i.test(c))) return q;
  const order = q.choices.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [order[i], order[k]] = [order[k], order[i]];
  }
  return { ...q, choices: order.map((i) => q.choices[i]), answer: order.indexOf(q.answer) };
}

function normalize(j: Json): Draft {
  return {
    title: str(j.titre) || 'Fiche de révision',
    subject: str(j.matiere),
    summary: str(j.resume),
    sections: arr<Json>(j.parties)
      .map((p) => ({
        title: str(p?.titre),
        points: arr<unknown>(p?.points).map(str).filter(Boolean),
        example: plain(p?.exemple) || undefined,
      }))
      .filter((p) => p.title || p.points.length),
    definitions: arr<Json>(j.definitions)
      .map((d) => ({ term: str(d?.terme), def: str(d?.definition), example: plain(d?.exemple) || undefined }))
      .filter((d) => d.term && d.def),
    methods: arr<Json>(j.methodes)
      .map((m) => ({ title: str(m?.titre), steps: arr<unknown>(m?.etapes).map(str).filter(Boolean) }))
      .filter((m) => m.steps.length),
    pitfalls: arr<unknown>(j.pieges).map(str).filter(Boolean),
    tips: arr<unknown>(j.astuces).map(str).filter(Boolean),
    quiz: arr<Json>(j.quiz)
      .map((x) => {
        const choices = arr<unknown>(x?.choix).map(str).filter(Boolean).slice(0, 5);
        const answer = Number(x?.bonne);
        return { q: plain(x?.question), choices: choices.map(plain), answer: Number.isInteger(answer) ? answer : -1, why: plain(x?.explication) };
      })
      .filter((x) => x.q && x.choices.length >= 2 && x.answer >= 0 && x.answer < x.choices.length)
      .map(shuffle),
    formulas: arr<unknown>(j.formules).map(str).filter(Boolean),
    dates: arr<Json>(j.dates)
      .map((d) => ({ date: str(d?.date), event: plain(d?.evenement) }))
      .filter((d) => d.date && d.event),
    keyPoints: arr<unknown>(j.a_retenir).map(str).filter(Boolean),
    cards: arr<Json>(j.cartes)
      .map((c) => ({ q: plain(c?.question), a: plain(c?.reponse) }))
      .filter((c, i, all) => c.q && c.a && all.findIndex((o) => o.q === c.q) === i),
    tables: arr<Json>(j.tableaux)
      .map((t) => {
        const columns = arr<unknown>(t?.colonnes).map(plain).slice(0, 4);
        const rows = arr<unknown>(t?.lignes)
          .map((r) => arr<unknown>(r).map((c) => plain(typeof c === 'number' ? String(c) : c)))
          .filter((r) => r.some(Boolean))
          .map((r) => columns.map((_, i) => r[i] ?? ''));
        return { title: plain(t?.titre), columns, rows };
      })
      .filter((t) => t.columns.length >= 2 && t.rows.length),
    exam: arr<Json>(j.controle)
      .map((x) => ({ q: plain(x?.question), points: Number(x?.points) > 0 ? Number(x.points) : undefined, answer: str(x?.corrige) }))
      .filter((x) => x.q && x.answer),
    unclear: arr<unknown>(j.illisible).map(plain).filter(Boolean),
  };
}

export async function generateFiche(
  key: string,
  sources: CoursSource[],
  opts: Opts,
): Promise<Draft> {
  const cours: Json[] = [];
  for (const s of sources) {
    if (s.kind === 'text') cours.push({ text: `Cours :\n${s.text}` });
    else cours.push({ inlineData: { mimeType: s.mimeType, data: s.base64 } });
  }

  // Gemini refuse les envois de plus de 20 Mo : on prévient avant d'envoyer.
  const size = cours.reduce((n, p) => n + (p.inlineData?.data?.length ?? p.text?.length ?? 0), 0);
  if (size > 18 * 1024 * 1024) {
    throw new GeminiError(413, 'Ton cours est trop lourd pour Gemini. Enlève quelques photos ou coupe le PDF en plusieurs parties.');
  }

  const models = (await listModels(key)).slice(0, 4);
  const half = (h: Half) => ask(key, models, [...cours, { text: PROMPT(opts, h) }], 0.3, 120_000);
  const [lesson, training] = await Promise.all([
    half('cours'),
    // Sans exercices, la fiche reste utile : on ne perd pas tout pour une moitié.
    half('entrainement').catch(() => ({})),
  ]);
  return normalize({ ...training, ...lesson });
}

/** Réflexion réduite : recopier et organiser un cours n'en demande pas beaucoup, et c'est ce qui prend le plus de temps. */
function thinking(model: string): Json {
  return version(model) >= 3
    ? { includeThoughts: true, thinkingLevel: 'low' }
    : { includeThoughts: true, thinkingBudget: 1024 };
}

/**
 * Envoie la demande et lit la réponse au fil de l'eau (« SSE »).
 * iOS coupe une connexion qui ne reçoit rien pendant 60 s : une longue fiche
 * attendue d'un bloc échouait donc à tous les coups. Les résumés de réflexion
 * (`thoughts`) font aussi circuler des données avant le début de la rédaction.
 */
async function send(url: string, parts: Json[], temperature: number, think: Json | null, signal: AbortSignal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json', temperature,
        ...(think ? { thinkingConfig: think } : null),
      },
    }),
    signal,
  });
  return { ok: res.ok, status: res.status, raw: await res.text() };
}

/** Rassemble les morceaux d'une réponse en flux. */
function readStream(raw: string): { text: string; blocked: boolean; finished: boolean; error: Json | null } {
  const out = { text: '', blocked: false, finished: false, error: null as Json | null };
  for (const line of raw.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    let j: Json;
    try {
      j = JSON.parse(line.slice(5));
    } catch {
      continue;
    }
    if (j.error) out.error = j;
    const cand = j.candidates?.[0];
    for (const part of arr<Json>(cand?.content?.parts)) if (!part.thought && typeof part.text === 'string') out.text += part.text;
    if (cand?.finishReason) out.finished = true;
    if (j.promptFeedback?.blockReason || cand?.finishReason === 'SAFETY') out.blocked = true;
  }
  return out;
}

function parseError(raw: string): Json {
  try {
    const j = JSON.parse(raw);
    return Array.isArray(j) ? j[0] : j;
  } catch {
    return {};
  }
}

/** Pose une question à Gemini et renvoie son JSON, en essayant les modèles l'un après l'autre. */
async function ask(key: string, models: string[], parts: Json[], temperature: number, timeout: number): Promise<Json> {
  let last: GeminiError | null = null;
  let cuts = 0;
  // On tente le meilleur modèle, puis les suivants s'il échoue (quota gratuit épuisé, modèle indisponible…).
  for (const model of models) {
    const url = `${BASE}/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
    let think: Json | null = thinking(model);
    let r: Awaited<ReturnType<typeof send>> | null = null;
    while (!r) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout);
      try {
        r = await send(url, parts, temperature, think, ctrl.signal);
        // Ce modèle ne sait pas régler sa réflexion : on redemande sans.
        if (r.status === 400 && think && /think|thought/i.test(r.raw)) {
          think = null;
          r = null;
        }
      } catch {
        if (ctrl.signal.aborted) {
          last = new GeminiError(408, 'Gemini met trop de temps à répondre. Réessaie avec moins de pages.');
          break;
        }
        // Coupure réseau : une deuxième chance, puis on prévient.
        if (++cuts > 1) {
          throw new GeminiError(-1, "La connexion avec Gemini a été coupée. Garde Oris ouvert pendant la rédaction et réessaie.");
        }
        await new Promise((ok) => setTimeout(ok, 1500));
      } finally {
        clearTimeout(timer);
      }
    }
    if (!r) continue;

    const s = readStream(r.raw);
    if (!r.ok || s.error) {
      last = toError(r.ok ? Number(s.error?.error?.code) || 500 : r.status, r.ok ? s.error : parseError(r.raw));
      // Clé refusée ou envoi trop gros : inutile d'essayer un autre modèle.
      if (last.status === 401 || last.status === 413) throw last;
      continue;
    }
    if (s.blocked && !s.text) throw new GeminiError(0, 'Gemini a refusé ce contenu. Essaie avec un autre cours.');
    if (!s.text) {
      last = new GeminiError(0, "Gemini n'a rien répondu. Réessaie.");
      continue;
    }
    try {
      return parseJson(s.text);
    } catch {
      last = new GeminiError(0, s.finished ? 'Gemini a renvoyé une fiche incomplète. Réessaie.' : 'La réponse de Gemini a été coupée. Réessaie.');
    }
  }
  throw last ?? new GeminiError(0, 'Gemini est indisponible.');
}
