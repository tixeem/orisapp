/**
 * Client minimal pour l'API (non officielle) d'École Directe.
 *
 * L'API n'est pas documentée publiquement : les routes ci-dessous sont celles
 * qu'utilise le site web officiel. Elles peuvent changer sans prévenir.
 * Les requêtes partent directement du téléphone : les identifiants ne passent
 * par aucun serveur tiers.
 */
import type {
  Contact, GradesData, Grade, Homework, Lesson, MessageBox, MessageDetail, MessageSummary, Period, Student, SubjectInfo,
} from './types';
import { decodeBase64, encodeAsciiBase64, htmlToText, parseFrNumber, prettyPerson, prettySubject } from '../utils/text';
import { schoolYear } from '../utils/date';

const BASE = 'https://api.ecoledirecte.com/v3';
/** Version du site École Directe envoyée avec chaque requête (paramètre `v`). */
const API_VERSION = '8.1.0';
const USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

export class EDError extends Error {
  constructor(public code: number, message: string) {
    super(message);
  }
  /** Le jeton a expiré : il faut se reconnecter. */
  get isAuthError() {
    return this.code === 520 || this.code === 525 || this.code === 516 || this.code === 401;
  }
}

/** Message d'erreur lisible, avec le code École Directe pour le diagnostic. */
function edError(json: Json, fallback: string): EDError {
  const code = typeof json.code === 'number' ? json.code : 0;
  const base = (json.message || fallback).trim();
  return new EDError(code, code ? `${base} (code ${code})` : base);
}

export type DoubleAuthKey = { cn: string; cv: string };

export type LoginOk = { kind: 'ok'; token: string; students: Student[] };
export type LoginNeeds2FA = {
  kind: '2fa';
  question: string;
  /** Propositions décodées (affichage) et brutes (à renvoyer au serveur). */
  choices: { label: string; raw: string }[];
  /** État interne de la vérification (jetons et GTK). */
  session: AuthSession;
};
export type LoginResult = LoginOk | LoginNeeds2FA;

type Json = Record<string, any>;
type AuthSession = { gtk: Gtk; xToken: string; faToken: string };
type Gtk = { value: string; cookie: string };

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
      cache: 'no-store',
      // Sur iPhone, React Native ajoute sinon tous les cookies stockés (anciens GTK compris)
      // devant le nôtre : École Directe ne reconnaît plus le jeton et répond 505.
      credentials: 'omit',
    });
  } catch {
    throw new EDError(-1, "Impossible de joindre École Directe. Vérifie ta connexion.");
  }
  const text = await res.text();
  let json: Json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new EDError(res.status || -1, `Réponse inattendue du serveur École Directe (HTTP ${res.status}).`);
  }
  return { json, headers: res.headers };
}

/**
 * Récupère le jeton anti-robot "GTK" exigé avant la connexion.
 * École Directe pose deux cookies (GTK et un second de même valeur) : on renvoie
 * la valeur pour l'en-tête X-Gtk et tous les cookies pour l'en-tête Cookie.
 * Sans lui, le serveur répond « identifiant ou mot de passe invalide ».
 */
async function getGtk(): Promise<Gtk> {
  let res: Response;
  try {
    // Paramètre unique + no-store : sur iPhone, une réponse en cache n'aurait pas de cookie neuf.
    res = await fetch(`${BASE}/login.awp?gtk=1&v=${API_VERSION}&_=${Date.now()}`, {
      headers: { 'User-Agent': USER_AGENT, 'Cache-Control': 'no-cache' },
      cache: 'no-store',
      credentials: 'omit',
    });
  } catch {
    throw new EDError(-1, "Impossible de joindre École Directe. Vérifie ta connexion.");
  }
  const raw = res.headers.get('set-cookie') ?? '';
  // Plusieurs Set-Cookie peuvent arriver fusionnés, séparés par des virgules.
  const pairs = raw
    .split(/,\s*(?=[^;,=\s]+=)/)
    .map((c) => c.split(';')[0].trim())
    .filter((c) => c.includes('='));
  const gtk = pairs.find((c) => c.startsWith('GTK='))?.slice(4);
  if (!gtk) {
    throw new EDError(-2, "École Directe n'a pas fourni son jeton de sécurité (GTK). Réessaie dans un instant.");
  }
  return { value: gtk, cookie: pairs.join('; ') };
}

function gtkHeaders(gtk: Gtk): Record<string, string> {
  return { 'X-Gtk': gtk.value, Cookie: gtk.cookie };
}

function tokenFrom(json: Json, headers: Headers): string {
  return headers.get('x-token') || json.token || '';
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
        classeId: acc.profile?.classe?.id || undefined,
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
          classeId: e.classe?.id || undefined,
          etablissement: e.nomEtablissement ?? etab,
        });
      }
    }
  }
  return students;
}

function loginBody(identifiant: string, motdepasse: string, fa: DoubleAuthKey[]) {
  const last = fa[fa.length - 1];
  return {
    identifiant,
    motdepasse,
    isRelogin: false,
    uuid: '',
    fa,
    // Certains serveurs attendent aussi la clé de double authentification à plat.
    ...(last ? { cn: last.cn, cv: last.cv } : {}),
  };
}

function okResult(json: Json, headers: Headers): LoginOk {
  const students = studentsFromAccount(json);
  if (!students.length) throw new EDError(0, 'Aucun élève trouvé sur ce compte.');
  return { kind: 'ok', token: tokenFrom(json, headers), students };
}

export async function login(
  identifiant: string,
  motdepasse: string,
  fa: DoubleAuthKey[] = [],
): Promise<LoginResult> {
  const gtk = await getGtk();
  const { json, headers } = await post('/login.awp', '', loginBody(identifiant, motdepasse, fa), gtkHeaders(gtk));

  if (json.code === 200) return okResult(json, headers);
  if (json.code === 250) {
    // Double authentification : question type « Quel est ton mois de naissance ? ».
    // Les jetons de cette étape arrivent dans les en-têtes x-token et 2fa-token.
    const xToken = headers.get('x-token') || json.token || '';
    const faToken = headers.get('2fa-token') || xToken;
    const q = await post('/connexion/doubleauth.awp', 'verbe=get', {}, {
      ...gtkHeaders(gtk), 'X-Token': xToken, '2FA-Token': faToken,
    });
    if (q.json.code !== 200) throw edError(q.json, 'Double authentification impossible.');
    const props: string[] = q.json.data?.propositions ?? [];
    return {
      kind: '2fa',
      question: decodeBase64(q.json.data?.question),
      choices: props.map((raw) => ({ raw, label: decodeBase64(raw) })),
      session: {
        gtk,
        xToken: q.headers.get('x-token') || xToken,
        faToken: q.headers.get('2fa-token') || faToken,
      },
    };
  }
  throw edError(json, 'Identifiant ou mot de passe incorrect.');
}

/**
 * Répond à la question de sécurité puis termine la connexion.
 * Renvoie aussi la clé (cn/cv) à garder pour les prochaines connexions.
 */
export async function answerDoubleAuth(
  challenge: LoginNeeds2FA,
  rawChoice: string,
  identifiant: string,
  motdepasse: string,
): Promise<{ key: DoubleAuthKey; result: LoginOk }> {
  const { gtk, xToken, faToken } = challenge.session;
  const a = await post('/connexion/doubleauth.awp', 'verbe=post', { choix: rawChoice }, {
    ...gtkHeaders(gtk), 'X-Token': xToken, '2FA-Token': faToken,
  });
  if (a.json.code !== 200 || !a.json.data?.cn) throw edError(a.json, 'Mauvaise réponse à la question de sécurité.');
  const key: DoubleAuthKey = { cn: a.json.data.cn, cv: a.json.data.cv };

  const f = await post('/login.awp', '', loginBody(identifiant, motdepasse, [key]), {
    ...gtkHeaders(gtk),
    'X-Token': a.headers.get('x-token') || xToken,
    '2FA-Token': a.headers.get('2fa-token') || faToken,
  });
  if (f.json.code === 200) return { key, result: okResult(f.json, f.headers) };
  // Repli : connexion complète avec un GTK neuf et la clé obtenue.
  const r = await login(identifiant, motdepasse, [key]);
  if (r.kind === 'ok') return { key, result: r };
  throw edError(f.json, 'La vérification a échoué, réessaie.');
}

/** Client authentifié. Le jeton est renouvelé à chaque réponse. */
export class EDClient {
  constructor(public token: string, public studentId: number) {}

  private async call(path: string, query: string, data: unknown = {}): Promise<any> {
    const { json, headers } = await post(path, query, data, { 'X-Token': this.token });
    const t = tokenFrom(json, headers);
    if (t) this.token = t;
    if (json.code !== 200) throw edError(json, 'Erreur École Directe.');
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
          classAverage: parseFrNumber(d.moyenneClasse),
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

  async messages(box: MessageBox = 'received'): Promise<MessageSummary[]> {
    const q =
      `force=false&typeRecuperation=${box}&idClasseur=0&orderBy=date&order=desc&query=&onlyRead=&page=0&itemsPerPage=100&getAll=0&verbe=get`;
    const data = await this.call(`/eleves/${this.studentId}/messages.awp`, q, { anneeMessages: schoolYear() });
    const list: Json[] = data.messages?.[box] ?? [];
    return list.map((m: Json) => ({
      id: m.id,
      subject: m.subject || '(sans objet)',
      from: box === 'sent' ? recipients(m) : personName(m.from),
      date: m.date,
      read: box === 'sent' ? true : !!m.read,
    }));
  }

  async message(id: number, box: MessageBox = 'received'): Promise<MessageDetail> {
    const mode = box === 'sent' ? 'expediteur' : 'destinataire';
    const m = await this.call(`/eleves/${this.studentId}/messages/${id}.awp`, `verbe=get&mode=${mode}`, {
      anneeMessages: schoolYear(),
    });
    return {
      id: m.id,
      subject: m.subject || '(sans objet)',
      from: box === 'sent' ? recipients(m) : personName(m.from),
      date: m.date,
      read: true,
      content: htmlToText(decodeBase64(m.content)),
      files: (m.files ?? []).map((f: Json) => f.libelle),
      sender: box === 'received' && m.from?.id ? { id: m.from.id, type: m.from.role ?? m.from.type ?? 'P' } : undefined,
    };
  }

  /** Professeurs et personnel à qui l'élève peut écrire. */
  async contacts(classeId?: number): Promise<Contact[]> {
    const get = async (kind: 'professeurs' | 'personnels'): Promise<Contact[]> => {
      const data = await this.call(`/messagerie/contacts/${kind}.awp`, `nom=&idClasse=${classeId ?? 0}&verbe=get`, {});
      const list: Json[] = Array.isArray(data) ? data : data?.contacts ?? [];
      return list
        .filter((c) => c && c.id && c.messagerieActive !== false && !c.estBlackList)
        .map((c) => {
          const matiere = c.matiere || (c.classes ?? []).map((k: Json) => k.matiere).find(Boolean) || '';
          return {
            id: c.id,
            type: c.type ?? (kind === 'professeurs' ? 'P' : 'A'),
            name: personName(c),
            detail: kind === 'professeurs' ? (matiere ? prettySubject(matiere) : 'Professeur') + (c.isPP ? ' · Professeur principal' : '') : c.fonction?.libelle || 'Vie scolaire',
            group: kind === 'professeurs' ? 'Professeurs' : 'Vie scolaire',
            raw: c,
          } as Contact;
        });
    };
    const [p, a] = await Promise.allSettled([get('professeurs'), get('personnels')]);
    const out = [...(p.status === 'fulfilled' ? p.value : []), ...(a.status === 'fulfilled' ? a.value : [])];
    if (!out.length && p.status === 'rejected') throw p.reason;
    return out.sort((x, y) => (x.group === y.group ? x.name.localeCompare(y.name) : x.group === 'Professeurs' ? -1 : 1));
  }

  /** Envoie un message via la messagerie École Directe. */
  async sendMessage(to: Contact[], subject: string, body: string): Promise<void> {
    const html = body
      .split(/\n/)
      .map((l) => `<p>${escapeHtml(l) || '&nbsp;'}</p>`)
      .join('');
    const ascii = html.replace(/[^\x00-\x7F]/gu, (c) => `&#${c.codePointAt(0)};`);
    await this.call(`/eleves/${this.studentId}/messages.awp`, 'verbe=post', {
      message: {
        subject,
        content: encodeAsciiBase64(ascii),
        groupesDestinataires: [{ destinataires: to.map((c) => c.raw), selection: { type: 'P' } }],
        transfertFiles: [],
        files: [],
        from: { role: 'E', id: this.studentId, read: true },
      },
      anneeMessages: '',
    });
  }
}

function personName(p: Json): string {
  if (!p) return '';
  return prettyPerson([p.civilite, p.prenom, p.particule, p.nom].filter(Boolean).join(' ') || p.name || '');
}

function recipients(m: Json): string {
  const to: Json[] = Array.isArray(m.to) ? m.to : [];
  const names = to.map(personName).filter(Boolean);
  if (!names.length) return 'Destinataire';
  return names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ');
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
