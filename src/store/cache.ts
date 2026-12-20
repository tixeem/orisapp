import type { GradesData } from '../api/types';

type Api = { grades(): Promise<GradesData> };

let cached: { api: Api; at: number; data: GradesData } | null = null;

/** Notes gardées en mémoire 2 minutes pour éviter de tout recharger entre deux écrans. */
export async function getGrades(api: Api, force = false): Promise<GradesData> {
  if (!force && cached && cached.api === api && Date.now() - cached.at < 120_000) return cached.data;
  const data = await api.grades();
  cached = { api, at: Date.now(), data };
  return data;
}
