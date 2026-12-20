/**
 * Client minimal pour l'API (non officielle) d'École Directe.
 *
 * L'API n'est pas documentée publiquement : les routes ci-dessous sont celles
 * qu'utilise le site web officiel. Elles peuvent changer sans prévenir.
 * Les requêtes partent directement du téléphone : les identifiants ne passent
 * par aucun serveur tiers.
 */
import type {
  GradesData, Grade, Homework, Lesson, MessageDetail, MessageSummary, Period, Student, SubjectInfo,
} from './types';
import { decodeBase64, htmlToText, parseFrNumber, prettyPerson, prettySubject } from '../utils/text';
import { schoolYear } from '../utils/date';

const BASE = 'https://api.ecoledirecte.com/v3';
const API_VERSION = '4.75.0';
const USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

export class EDError extends Error {
  constructor(public code: number, message: string) {
    super(message);
  }
  /** Le jeton a expiré : il faut se reconnecter. */
  get isAuthError() {
    return this.code === 520 || this.code === 525 || this.code === 516;
  }
}

export type DoubleAuthKey = { cn: string; cv: string };

export type LoginOk = { kind: 'ok'; token: string; students: Student[] };
export type LoginNeeds2FA = {
  kind: '2fa';
  token: string;
  question: string;
  /** Propositions décodées (affichage) et brutes (à renvoyer au serveur). */
  choices: { label: string; raw: string }[];
};
export type LoginResult = LoginOk | LoginNeeds2FA;

type Json = Record<string, any>;

async function post(
  path: string,
  query: string,
  data: unknown,
  headers: Record<string, string> = {},
): Promise<{ json: Json; headers: Headers }> {
  const url = `${BASE}${path}?${query ? `${query}&` : ''}v=${API_VERSION}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json, text/plain, */*',
        'User-Agent': USER_AGENT,
        ...headers,
      },
      body: `data=${encodeURIComponent(JSON.stringify(data ?? {}))}`,
    });
  } catch {
    throw new EDError(-1, "Impossible de joindre École Directe. Vérifie ta connexion.");
  }
  const text = await res.text();
  let json: Json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new EDError(res.status || -1, 'Réponse inattendue du serveur École Directe.');
  }
  return { json, headers: res.headers };
}

/** Récupère le jeton anti-robot "GTK" demandé avant la connexion. */
async function getGtk(): Promise<string | null> {
  try {
    const res = await fetch(`${BASE}/login.awp?gtk=1&v=${API_VERSION}`, {
      headers: { 'User-Agent': USER_AGENT },
    });
    const cookie = res.headers.get('set-cookie') ?? '';
    const m = cookie.match(/GTK=([^;,\s]+)/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function tokenFrom(json: Json, headers: Headers): string {
  return json.token || headers.get('x-token') || headers.get('2fa-token') || '';
}

function studentsFromAccount(json: Json): Student[] {
  const accounts: Json[] = json.data?.accounts ?? [];
  const students: Student[] = [];
  for (const acc of accounts) {
    const etab = acc.nomEtablissement ?? '';
    if (acc.typeCompte === 'E') {
      students.push({
        id: acc.id,
        prenom: prettyPerson(acc.prenom),
        nom: prettyPerson(acc.nom),
        classe: acc.profile?.classe?.libelle ?? '',
        etablissement: etab,
      });
    } else if (Array.isArray(acc.profile?.eleves)) {
      // Compte parent : un élève par enfant.
      for (const e of acc.profile.eleves) {
        students.push({
          id: e.id,
          prenom: prettyPerson(e.prenom),
          nom: prettyPerson(e.nom),
          classe: e.classe?.libelle ?? '',
          etablissement: e.nomEtablissement ?? etab,
        });
      }
    }
  }
  return students;
}

export async function login(
  identifiant: string,
  motdepasse: string,
  fa: DoubleAuthKey[] = [],
): Promise<LoginResult> {
  const gtk = await getGtk();
  const gtkHeaders: Record<string, string> = gtk ? { 'X-Gtk': gtk, Cookie: `GTK=${gtk}` } : {};
  const { json, headers } = await post(
    '/login.awp',
    '',
    { identifiant, motdepasse, isRelogin: false, uuid: '', fa },
    gtkHeaders,
  );
  const token = tokenFrom(json, headers);

  if (json.code === 200) {
    const students = studentsFromAccount(json);
    if (!students.length) throw new EDError(0, 'Aucun élève trouvé sur ce compte.');
    return { kind: 'ok', token, students };
  }
  if (json.code === 250) {
    // Double authentification : question type "Quel est ton mois de naissance ?"
    const auth = { 'X-Token': token, '2FA-Token': token };
    const q = await post('/connexion/doubleauth.awp', 'verbe=get', {}, auth);
    if (q.json.code !== 200) throw new EDError(q.json.code, q.json.message || 'Double authentification impossible.');
    const props: string[] = q.json.data?.propositions ?? [];
    return {
      kind: '2fa',
      token: tokenFrom(q.json, q.headers) || token,
      question: decodeBase64(q.json.data?.question),
      choices: props.map((raw) => ({ raw, label: decodeBase64(raw) })),
    };
  }
  throw new EDError(json.code ?? 0, json.message || 'Identifiant ou mot de passe incorrect.');
}

/** Envoie la réponse à la question de sécurité et renvoie la clé à rejouer au login. */
export async function answerDoubleAuth(token: string, rawChoice: string): Promise<DoubleAuthKey> {
  const auth = { 'X-Token': token, '2FA-Token': token };
  const { json } = await post('/connexion/doubleauth.awp', 'verbe=post', { choix: rawChoice }, auth);
  if (json.code !== 200 || !json.data?.cn) {
    throw new EDError(json.code ?? 0, json.message || 'Mauvaise réponse à la question de sécurité.');
  }
  return { cn: json.data.cn, cv: json.data.cv };
}

/** Client authentifié. Le jeton est renouvelé à chaque réponse. */
export class EDClient {
  constructor(public token: string, public studentId: number) {}

  private async call(path: string, query: string, data: unknown = {}): Promise<any> {
    const { json, headers } = await post(path, query, data, { 'X-Token': this.token });
    const t = tokenFrom(json, headers);
    if (t) this.token = t;
    if (json.code !== 200) throw new EDError(json.code ?? 0, json.message || 'Erreur École Directe.');
    return json.data;
  }

  async grades(): Promise<GradesData> {
    const data = await this.call(`/eleves/${this.studentId}/notes.awp`, 'verbe=get', { anneeScolaire: '' });
    const periods: Period[] = [];
    const subjects: Record<string, SubjectInfo[]> = {};
    const classAverage: Record<string, number | null> = {};
    for (const p of data.periodes ?? []) {
      if (p.annuel) continue; // on calcule nous-mêmes l'annuel si besoin
      periods.push({ code: p.codePeriode, name: p.periode, closed: !!p.cloture });
      const ens = p.ensembleMatieres ?? {};
      classAverage[p.codePeriode] = parseFrNumber(ens.moyenneClasse);
      subjects[p.codePeriode] = (ens.disciplines ?? [])
        .filter((d: Json) => !d.groupeMatiere && !d.sousMatiere)
        .map((d: Json) => ({
          code: d.codeMatiere,
          name: prettySubject(d.discipline),
          coef: parseFrNumber(d.coef) ?? 1,
          teacher: (d.professeurs ?? []).map((x: Json) => prettyPerson(x.nom)).join(', '),
        }));
    }
    const grades: Grade[] = (data.notes ?? []).map((n: Json, i: number) => ({
      id: String(n.id ?? i),
      subjectCode: n.codeMatiere,
      subject: prettySubject(n.libelleMatiere),
      title: n.devoir || 'Évaluation',
      value: parseFrNumber(n.valeur),
      raw: String(n.valeur ?? ''),
      outOf: parseFrNumber(n.noteSur) ?? 20,
      coef: parseFrNumber(n.coef) ?? 1,
      date: n.date,
      period: n.codePeriode,
      classAvg: parseFrNumber(n.moyenneClasse),
      significant: !n.nonSignificatif && !n.enLettre,
    }));
    return { periods, grades, subjects, classAverage };
  }

  async homework(): Promise<Homework[]> {
    const summary: Record<string, Json[]> =
      (await this.call(`/Eleves/${this.studentId}/cahierdetexte.awp`, 'verbe=get')) ?? {};
    const dates = Object.keys(summary).sort();
    const days = await Promise.all(
      dates.map((d) =>
        this.call(`/Eleves/${this.studentId}/cahierdetexte/${d}.awp`, 'verbe=get').catch(() => null),
      ),
    );
    const list: Homework[] = [];
    dates.forEach((date, i) => {
      const detail: Json[] = days[i]?.matieres ?? [];
      for (const item of summary[date]) {
        if (!item.aFaire) continue;
        const d = detail.find((m) => m.aFaire?.idDevoir === item.idDevoir);
        list.push({
          id: item.idDevoir,
          dueDate: date,
          subject: prettySubject(item.matiere),
          givenOn: item.donneLe,
          done: d?.aFaire?.effectue ?? !!item.effectue,
          isTest: !!(item.interrogation || d?.interrogation),
          content: htmlToText(decodeBase64(d?.aFaire?.contenu)),
          teacher: prettyPerson(d?.nomProf?.replace(/^\s*par\s+/i, '')),
        });
      }
    });
    return list;
  }

  async setHomeworkDone(id: number, done: boolean): Promise<void> {
    await this.call(`/Eleves/${this.studentId}/cahierdetexte.awp`, 'verbe=put', {
      idDevoirsEffectues: done ? [id] : [],
      idDevoirsNonEffectues: done ? [] : [id],
    });
  }

  async timetable(from: string, to: string): Promise<Lesson[]> {
    const data: Json[] = await this.call(`/E/${this.studentId}/emploidutemps.awp`, 'verbe=get', {
      dateDebut: from,
      dateFin: to,
      avecTrous: false,
    });
    return (data ?? []).map((c) => ({
      id: String(c.id),
      start: String(c.start_date).replace(' ', 'T'),
      end: String(c.end_date).replace(' ', 'T'),
      subject: prettySubject(c.matiere || c.text),
      teacher: prettyPerson(c.prof),
      room: c.salle ?? '',
      color: c.color || '#7C6CF6',
      cancelled: !!c.isAnnule,
      label: c.typeCours === 'CONGE' ? 'Congés' : c.text ?? '',
    }));
  }

  async messages(): Promise<MessageSummary[]> {
    const q =
      'force=false&typeRecuperation=received&idClasseur=0&orderBy=date&order=desc&query=&onlyRead=&page=0&itemsPerPage=100&getAll=0&verbe=get';
    const data = await this.call(`/eleves/${this.studentId}/messages.awp`, q, { anneeMessages: schoolYear() });
    return (data.messages?.received ?? []).map((m: Json) => ({
      id: m.id,
      subject: m.subject || '(sans objet)',
      from: prettyPerson([m.from?.civilite, m.from?.prenom, m.from?.nom].filter(Boolean).join(' ') || m.from?.name),
      date: m.date,
      read: !!m.read,
    }));
  }

  async message(id: number): Promise<MessageDetail> {
    const m = await this.call(`/eleves/${this.studentId}/messages/${id}.awp`, 'verbe=get&mode=destinataire', {
      anneeMessages: schoolYear(),
    });
    return {
      id: m.id,
      subject: m.subject || '(sans objet)',
      from: prettyPerson([m.from?.civilite, m.from?.prenom, m.from?.nom].filter(Boolean).join(' ') || m.from?.name),
      date: m.date,
      read: true,
      content: htmlToText(decodeBase64(m.content)),
      files: (m.files ?? []).map((f: Json) => f.libelle),
    };
  }
}
