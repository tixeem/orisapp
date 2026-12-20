/** Données fictives pour essayer l'appli sans compte École Directe. */
import type { GradesData, Grade, Homework, Lesson, MessageDetail, MessageSummary, Student } from './types';
import { addDays, parseYmd, startOfWeek, ymd } from '../utils/date';

export const DEMO_STUDENT: Student = {
  id: 0,
  prenom: 'Alex',
  nom: 'Martin',
  classe: '3ème B',
  etablissement: 'Collège démo',
};

const SUBJECTS = [
  { code: 'FRANC', name: 'Français', coef: 4, teacher: 'Mme Bernard', color: '#F2A65A' },
  { code: 'MATHS', name: 'Mathématiques', coef: 4, teacher: 'M. Petit', color: '#5B8CFF' },
  { code: 'HG', name: 'Histoire-Géographie', coef: 3, teacher: 'Mme Roux', color: '#C77DFF' },
  { code: 'ANGL', name: 'Anglais', coef: 3, teacher: 'Mrs Smith', color: '#3DDC97' },
  { code: 'SVT', name: 'SVT', coef: 2, teacher: 'M. Garnier', color: '#7BD389' },
  { code: 'PHYS', name: 'Physique-Chimie', coef: 2, teacher: 'Mme Faure', color: '#FF7A90' },
  { code: 'EPS', name: 'EPS', coef: 2, teacher: 'M. Blanc', color: '#FFD166' },
];

// Petit générateur pseudo-aléatoire stable.
function rng(seed: number) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

function demoGrades(): GradesData {
  const r = rng(42);
  const today = new Date();
  const grades: Grade[] = [];
  const titles = ['Contrôle', 'Interrogation', 'DM', 'Exposé', 'Évaluation'];
  let id = 1;
  for (const period of ['A001', 'A002']) {
    for (const s of SUBJECTS) {
      const count = period === 'A001' ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const daysAgo = period === 'A001' ? 40 + Math.floor(r() * 50) : Math.floor(r() * 35);
        const outOf = r() > 0.8 ? 10 : 20;
        const base = 8 + r() * 10 + (s.code === 'EPS' ? 3 : 0);
        const value = Math.min(outOf, Math.round(((base * outOf) / 20) * 2) / 2);
        grades.push({
          id: String(id++),
          subjectCode: s.code,
          subject: s.name,
          title: `${titles[Math.floor(r() * titles.length)]} ${i + 1}`,
          value,
          raw: String(value).replace('.', ','),
          outOf,
          coef: r() > 0.7 ? 2 : 1,
          date: ymd(addDays(today, -daysAgo)),
          period,
          classAvg: Math.round(((11 + r() * 4) * outOf) / 20 * 10) / 10,
          significant: true,
        });
      }
    }
  }
  const subjects = SUBJECTS.map(({ code, name, coef, teacher }) => ({ code, name, coef, teacher }));
  return {
    periods: [
      { code: 'A001', name: '1er trimestre', closed: true },
      { code: 'A002', name: '2ème trimestre', closed: false },
      { code: 'A003', name: '3ème trimestre', closed: false },
    ],
    grades,
    subjects: { A001: subjects, A002: subjects, A003: subjects },
    classAverage: { A001: 13.1, A002: 13.4, A003: null },
  };
}

function demoHomework(): Homework[] {
  const monday = startOfWeek(new Date());
  const items: [number, string, string, boolean][] = [
    [0, 'Mathématiques', 'Exercices 12 à 15 page 84.', false],
    [1, 'Français', 'Lire le chapitre 3 de « Le Horla » et noter 3 citations.', false],
    [2, 'Histoire-Géographie', 'Contrôle sur la Première Guerre mondiale.', true],
    [3, 'Anglais', 'Apprendre le vocabulaire de l’unité 4.', false],
    [7, 'SVT', 'Terminer le schéma de la cellule.', false],
    [9, 'Physique-Chimie', 'Évaluation : les circuits électriques.', true],
  ];
  return items.map(([day, subject, content, isTest], i) => ({
    id: 1000 + i,
    dueDate: ymd(addDays(monday, day)),
    subject,
    givenOn: ymd(addDays(monday, day - 3)),
    done: false,
    isTest,
    content,
    teacher: SUBJECTS.find((s) => s.name === subject)?.teacher ?? '',
  }));
}

function demoTimetable(from: string, to: string): Lesson[] {
  const lessons: Lesson[] = [];
  const start = parseYmd(from);
  const end = parseYmd(to);
  const slots = ['08:00', '09:00', '10:15', '11:15', '13:30', '14:30', '15:45'];
  for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
    const wd = d.getDay();
    if (wd === 0 || wd === 6) continue;
    const r = rng(d.getDate() * 31 + d.getMonth());
    const n = wd === 3 ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const s = SUBJECTS[Math.floor(r() * SUBJECTS.length)];
      const [h, m] = slots[i].split(':').map(Number);
      const day = ymd(d);
      const endMin = h * 60 + m + 55;
      const endH = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
      lessons.push({
        id: `${day}-${i}`,
        start: `${day}T${slots[i]}`,
        end: `${day}T${endH}`,
        subject: s.name,
        teacher: s.teacher,
        room: `${100 + Math.floor(r() * 120)}`,
        color: s.color,
        cancelled: r() > 0.93,
        label: '',
      });
    }
  }
  return lessons;
}

const MESSAGES: MessageDetail[] = [
  {
    id: 1,
    subject: 'Sortie au musée jeudi',
    from: 'Mme Roux',
    date: ymd(addDays(new Date(), -1)) + ' 17:42',
    read: false,
    content:
      "Bonjour à tous,\n\nJeudi nous irons au musée d'histoire. Rendez-vous à 8h devant le collège. Pensez à prendre un pique-nique.\n\nBonne soirée,\nMme Roux",
    files: [],
  },
  {
    id: 2,
    subject: 'Conseil de classe',
    from: 'Vie scolaire',
    date: ymd(addDays(new Date(), -4)) + ' 09:10',
    read: true,
    content: 'Les bulletins du 1er trimestre sont disponibles dans l’espace Documents.',
    files: ['Bulletin_T1.pdf'],
  },
  {
    id: 3,
    subject: 'Club robotique',
    from: 'M. Petit',
    date: ymd(addDays(new Date(), -9)) + ' 12:30',
    read: true,
    content: 'Le club robotique reprend mardi à 12h30 en salle 204. Venez nombreux !',
    files: [],
  },
];

export class DemoClient {
  private done = new Set<number>();

  async grades() {
    return demoGrades();
  }
  async homework() {
    return demoHomework().map((h) => ({ ...h, done: this.done.has(h.id) }));
  }
  async setHomeworkDone(id: number, done: boolean) {
    if (done) this.done.add(id);
    else this.done.delete(id);
  }
  async timetable(from: string, to: string) {
    return demoTimetable(from, to);
  }
  async messages(): Promise<MessageSummary[]> {
    return MESSAGES.map(({ content, files, ...m }) => m);
  }
  async message(id: number) {
    const m = MESSAGES.find((x) => x.id === id)!;
    m.read = true;
    return m;
  }
}
