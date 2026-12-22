// Types normalisés utilisés par toute l'application (indépendants du format École Directe).

export type Student = {
  id: number;
  prenom: string;
  nom: string;
  classe: string;
  /** Identifiant de la classe (pour la liste des destinataires). */
  classeId?: number;
  etablissement: string;
};

export type Period = {
  code: string;
  name: string;
  closed: boolean;
};

export type Grade = {
  id: string;
  subjectCode: string;
  subject: string;
  title: string;
  /** Valeur numérique, ou null si la note n'est pas un nombre (Abs, Disp…). */
  value: number | null;
  raw: string;
  outOf: number;
  coef: number;
  date: string; // YYYY-MM-DD
  period: string; // code de période
  classAvg: number | null;
  significant: boolean;
  simulated?: boolean;
};

export type SubjectInfo = {
  code: string;
  name: string;
  coef: number;
  teacher: string;
  /** Moyenne de classe officielle de la matière (École Directe), si fournie. */
  classAverage?: number | null;
};

export type GradesData = {
  periods: Period[];
  grades: Grade[];
  /** Coefficients des matières par période. */
  subjects: Record<string, SubjectInfo[]>;
  /** Moyenne de classe officielle par période, si l'établissement la publie. */
  classAverage: Record<string, number | null>;
};

export type Homework = {
  id: number;
  dueDate: string; // YYYY-MM-DD
  subject: string;
  givenOn: string;
  done: boolean;
  isTest: boolean;
  content: string;
  teacher: string;
};

export type Lesson = {
  id: string;
  start: string; // ISO local "YYYY-MM-DDTHH:mm"
  end: string;
  subject: string;
  teacher: string;
  room: string;
  color: string;
  cancelled: boolean;
  label: string;
};

export type MessageBox = 'received' | 'sent';

export type MessageSummary = {
  id: number;
  subject: string;
  /** Expéditeur (reçus) ou destinataires (envoyés). */
  from: string;
  date: string;
  read: boolean;
};

export type MessageDetail = MessageSummary & {
  content: string;
  files: string[];
  /** Expéditeur, pour pouvoir répondre. */
  sender?: { id: number; type: string };
};

/** Personne à qui l'élève peut écrire. */
export type Contact = {
  id: number;
  type: string;
  name: string;
  /** Matière ou fonction. */
  detail: string;
  group: 'Professeurs' | 'Vie scolaire';
  /** Objet brut renvoyé par École Directe, renvoyé tel quel à l'envoi. */
  raw: Record<string, unknown>;
};

/** Une partie du cours envoyée à Gemini. */
export type CoursSource =
  | { kind: 'text'; text: string }
  | { kind: 'image' | 'pdf'; mimeType: string; base64: string; name: string; uri?: string };

/** Fiche de révision rédigée par Gemini (ou importée d'une ancienne version d'Oris). */
export type GeneratedFiche = {
  id: string;
  createdAt: number;
  source: 'photo' | 'pdf' | 'texte' | 'mixte';
  title: string;
  subject: string;
  summary: string;
  sections: { title: string; points: string[]; example?: string }[];
  definitions: { term: string; def: string; example?: string }[];
  formulas: string[];
  dates: { date: string; event: string }[];
  keyPoints: string[];
  cards: { q: string; a: string }[];
  /** Méthodes / savoir-faire, étape par étape. */
  methods?: { title: string; steps: string[] }[];
  /** Erreurs fréquentes à éviter. */
  pitfalls?: string[];
  /** Astuces pour mémoriser. */
  tips?: string[];
  /** Quiz à choix multiples (index de la bonne réponse). */
  quiz?: { q: string; choices: string[]; answer: number; why: string }[];
  /** Tableaux de comparaison ou de synthèse. */
  tables?: { title: string; columns: string[]; rows: string[][] }[];
  /** Questions comme au contrôle, avec un corrigé rédigé. */
  exam?: { q: string; points?: number; answer: string }[];
  /** Passages du cours que Gemini n'a pas réussi à lire. */
  unclear?: string[];
};
