import type { Grade, GradesData, SubjectInfo } from '../api/types';

export type SubjectAverage = {
  code: string;
  name: string;
  coef: number;
  teacher: string;
  average: number | null;
  classAverage: number | null;
  grades: Grade[];
};

const on20 = (g: Grade) => (g.value! / g.outOf) * 20;
const counts = (g: Grade) => g.significant && g.value != null && g.outOf > 0 && g.coef > 0;

function weighted(items: { v: number; w: number }[]): number | null {
  let sum = 0;
  let w = 0;
  for (const i of items) {
    sum += i.v * i.w;
    w += i.w;
  }
  return w > 0 ? sum / w : null;
}

/** Moyennes par matière + moyenne générale, calculées à partir des notes. */
export function computeAverages(data: GradesData, period: string, extra: Grade[] = []) {
  const grades = [...data.grades.filter((g) => g.period === period), ...extra.filter((g) => g.period === period)];
  const known: SubjectInfo[] = data.subjects[period] ?? [];
  const byCode = new Map<string, SubjectAverage>();
  const official = new Map<string, number | null>();
  for (const s of known) {
    official.set(s.code, s.classAverage ?? null);
    byCode.set(s.code, { code: s.code, name: s.name, coef: s.coef, teacher: s.teacher, average: null, classAverage: null, grades: [] });
  }
  for (const g of grades) {
    if (!byCode.has(g.subjectCode)) {
      byCode.set(g.subjectCode, { code: g.subjectCode, name: g.subject, coef: 1, teacher: '', average: null, classAverage: null, grades: [] });
    }
    byCode.get(g.subjectCode)!.grades.push(g);
  }
  for (const s of byCode.values()) {
    s.grades.sort((a, b) => b.date.localeCompare(a.date));
    const valid = s.grades.filter(counts);
    s.average = weighted(valid.map((g) => ({ v: on20(g), w: g.coef })));
    // Moyenne de classe de la matière : celle d'École Directe si elle existe,
    // sinon calculée à partir de la moyenne de classe de chaque devoir.
    s.classAverage = official.get(s.code) ?? weighted(
      valid.filter((g) => g.classAvg != null && !g.simulated).map((g) => ({ v: (g.classAvg! / g.outOf) * 20, w: g.coef })),
    );
  }
  const subjects = [...byCode.values()].filter((s) => s.grades.length > 0);
  const subjectWeight = (s: SubjectAverage) => (s.coef > 0 ? s.coef : 1);
  const general = weighted(subjects.filter((s) => s.average != null).map((s) => ({ v: s.average!, w: subjectWeight(s) })));
  // Moyenne générale de la classe calculée exactement comme la tienne : mêmes matières,
  // mêmes coefficients. (La moyenne générale envoyée par École Directe n'est pas toujours
  // présente et ne porte pas sur les mêmes matières : la comparaison sautait de 12 à 14.)
  const compared = subjects.filter((s) => s.average != null && s.classAverage != null);
  const classGeneral = weighted(compared.map((s) => ({ v: s.classAverage!, w: subjectWeight(s) })));
  return { subjects, general, classGeneral, grades };
}

/** Évolution de la moyenne générale : une valeur par date où une note a été ajoutée. */
export function averageHistory(data: GradesData, period: string, extra: Grade[] = []) {
  const all = [...data.grades, ...extra].filter((g) => g.period === period && counts(g));
  const dates = [...new Set(all.map((g) => g.date))].sort();
  return dates.map((date) => {
    const subset: GradesData = { ...data, grades: all.filter((g) => g.date <= date) };
    return { date, value: computeAverages(subset, period).general };
  }).filter((p): p is { date: string; value: number } => p.value != null);
}

/** Note qu'il faudrait avoir sur le prochain devoir (/20, coef donné) pour atteindre l'objectif. */
export function noteNeeded(data: GradesData, period: string, subjectCode: string, target: number, coef = 1) {
  for (let n = 0; n <= 20; n += 0.5) {
    const fake: Grade = {
      id: 'x', subjectCode, subject: '', title: '', value: n, raw: '', outOf: 20, coef,
      date: '9999-12-31', period, classAvg: null, significant: true, simulated: true,
    };
    const g = computeAverages(data, period, [fake]).general;
    if (g != null && g >= target) return n;
  }
  return null;
}

/** Période en cours : la première non clôturée qui a des notes, sinon la dernière avec des notes. */
export function currentPeriod(data: GradesData): string | undefined {
  const withGrades = data.periods.filter((p) => data.grades.some((g) => g.period === p.code));
  return (withGrades.find((p) => !p.closed) ?? withGrades[withGrades.length - 1] ?? data.periods[0])?.code;
}
