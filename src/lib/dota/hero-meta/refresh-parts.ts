// As partes da tarefa "meta-herois" que rodam a cada 6 horas: a lista e as notas de patch da Valve e a semeadura
// da fila (as combinações que valem ficha em cada faixa). Cada uma falha sozinha.

import "server-only";
import type { DotaPatch } from "../meta-period";
import { getSummaries, summaryKey } from "../meta/store";
import { sortPatches } from "../meta/windows";
import { BUILD_PAIRS } from "./faixas";
import { combosFromStats, seedRows, type Combo } from "./plan";
import { PATCH_LIST_KEY, PATCH_NOTES_KEY, SEED_KEY, readCache, readCacheTimes, seedQueue, writeCache, type Supabase } from "./store";
import { fetchValveHeroNotes, fetchValvePatches } from "./valve-fetch";
import type { HeroPatchNotes } from "./valve-patches";
import type { BuildWindow } from "./weeks";

export const SLOW_EVERY_MS = 6 * 60 * 60 * 1000;
/** As consultas da ficha são rápidas (0,3 a 1,5 s): 8 s de limite deixa a rodada caber nos 30 s. */
export const HERO_QUERY_TIMEOUT_MS = 8_000;

export interface PatchNotesData {
  v: 1;
  /** Nome do patch → notas por herói. */
  notes: Record<string, HeroPatchNotes>;
}

export const isDue = (at: string | undefined, now: Date, everyMs = SLOW_EVERY_MS): boolean => !at || now.getTime() - Date.parse(at) >= everyMs;

export function isPatchList(value: unknown): value is { v: 1; patches: DotaPatch[] } {
  const v = value as { v?: unknown; patches?: unknown } | null;
  return !!v && v.v === 1 && Array.isArray(v.patches) && v.patches.every((p) => typeof p?.name === "string" && typeof p?.startedAt === "string");
}

/** A lista de patches da Valve (renovada a cada 6 h; fora do ar, fica a guardada). */
export async function refreshPatchList(supabase: Supabase, stored: unknown, at: string | undefined, now: Date): Promise<{ patches: DotaPatch[]; part: string }> {
  const kept = isPatchList(stored) ? stored.patches : [];
  if (kept.length > 0 && !isDue(at, now)) return { patches: kept, part: "fresca" };
  try {
    const patches = await fetchValvePatches();
    await writeCache(supabase, PATCH_LIST_KEY, { v: 1, patches }, now);
    return { patches, part: "renovada" };
  } catch (err) {
    if (kept.length === 0) throw err;
    return { patches: kept, part: `guardada (${err instanceof Error ? err.message : String(err)})` };
  }
}

/** As notas do patch atual e do anterior, em português. */
export async function refreshPatchNotes(supabase: Supabase, patches: DotaPatch[], at: string | undefined, now: Date): Promise<string> {
  if (!isDue(at, now)) return "frescas";
  const recent = sortPatches(patches).filter((p) => Date.parse(p.startedAt) <= now.getTime()).slice(-2);
  const notes: Record<string, HeroPatchNotes> = {};
  for (const patch of recent) notes[patch.name] = await fetchValveHeroNotes(patch.name);
  await writeCache(supabase, PATCH_NOTES_KEY, { v: 1, notes } satisfies PatchNotesData, now);
  return "renovadas";
}

/** A fila ganha uma linha por combinação quando a janela muda ou um resumo de faixa é renovado. */
export async function refreshSeed(supabase: Supabase, window: BuildWindow | null, now: Date): Promise<string> {
  if (!window) return "sem janela";
  // Só a hora de cada resumo: o resumo inteiro (uns 150 KB) só é lido quando a semana ou uma faixa mudou.
  const [seed, times] = await Promise.all([readCache(supabase, [SEED_KEY]), readCacheTimes(supabase, BUILD_PAIRS.map(summaryKey))]);
  const stamp = JSON.stringify({ weeks: window.weeks, at: BUILD_PAIRS.map((p) => times.get(summaryKey(p)) ?? null) });
  if ((seed.get(SEED_KEY)?.data as { stamp?: string } | undefined)?.stamp === stamp) return "em dia";
  const summaries = await getSummaries(BUILD_PAIRS);
  const combos: Combo[] = [];
  for (const pair of BUILD_PAIRS) {
    const summary = summaries.get(pair)?.summary;
    const period = summary?.periods.find((p) => p.kind === "patch") ?? summary?.periods.find((p) => p.kind === "recent");
    if (period) combos.push(...combosFromStats(period.stats, period.days, pair));
  }
  await seedQueue(supabase, seedRows(combos, window), "dota_hero_week");
  const recent = combos.filter((c) => c.pair === "di").map((c) => ({ hero_id: c.heroId, position: c.position }));
  await seedQueue(supabase, recent, "dota_hero_recent");
  await writeCache(supabase, SEED_KEY, { v: 1, stamp, combos: combos.length }, now);
  return `semeada (${combos.length} combinações)`;
}
