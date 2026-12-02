// O banco da ficha do herói (migration 221): a fila e as semanas em dota_hero_week, as partidas do topo em
// dota_hero_recent e o que é um bloco só em dota_meta_cache (patches, notas, cota). Service role: só o servidor
// grava. A rodada do cron lê só linhas candidatas (poucas por consulta), nunca a fila inteira.

import "server-only";
import type { createServiceClient } from "@/lib/supabase/service";
import type { Json } from "@/types/database";
import type { BuildPair } from "./faixas";
import type { RecentRowState, WeekRowState } from "./plan";

export type Supabase = ReturnType<typeof createServiceClient>;

export const PATCH_LIST_KEY = "meta_patch_list_v1";
export const PATCH_NOTES_KEY = "meta_patch_notes_v1";
export const BUDGET_KEY = "meta_herois_cota";
export const SEED_KEY = "meta_herois_semeado";
/** Linhas lidas por consulta de candidatas: a rodada usa no máximo 6. */
const CANDIDATES = 12;
const ERROR_MAX = 300;

export interface CacheEntry {
  data: unknown;
  at: string;
}

export async function readCache(supabase: Supabase, keys: string[]): Promise<Map<string, CacheEntry>> {
  const { data, error } = await supabase.from("dota_meta_cache").select("key, data, refreshed_at").in("key", keys);
  if (error) throw new Error(`ler dota_meta_cache falhou: ${error.message}`);
  return new Map((data ?? []).map((r) => [r.key, { data: r.data as unknown, at: r.refreshed_at }]));
}

/** Só quando cada chave foi renovada (sem trazer o dado, que pode ser grande). */
export async function readCacheTimes(supabase: Supabase, keys: string[]): Promise<Map<string, string>> {
  const { data, error } = await supabase.from("dota_meta_cache").select("key, refreshed_at").in("key", keys);
  if (error) throw new Error(`ler dota_meta_cache falhou: ${error.message}`);
  return new Map((data ?? []).map((r) => [r.key, r.refreshed_at]));
}

export async function writeCache(supabase: Supabase, key: string, data: unknown, now: Date): Promise<void> {
  const at = now.toISOString();
  const { error } = await supabase
    .from("dota_meta_cache")
    .upsert({ key, data: data as Json, refreshed_at: at, last_error: null, last_attempt_at: at }, { onConflict: "key" });
  if (error) throw new Error(`gravar ${key} falhou: ${error.message}`);
}

interface WeekDbRow {
  hero_id: number;
  position: number;
  bracket: string;
  week_start: string;
  kind: string;
  sample: number;
  refreshed_at: string | null;
  closed: boolean;
  requested_at: string | null;
  last_attempt_at: string | null;
  last_error: string | null;
}

const WEEK_STATE = "hero_id, position, bracket, week_start, kind, sample, refreshed_at, closed, requested_at, last_attempt_at, last_error";

function toState(r: WeekDbRow): WeekRowState {
  return {
    heroId: r.hero_id,
    position: r.position,
    pair: r.bracket as BuildPair,
    week: r.week_start,
    kind: r.kind === "matchup" ? "matchup" : "build",
    sample: r.sample,
    refreshedAt: r.refreshed_at,
    closed: r.closed,
    requestedAt: r.requested_at,
    lastAttemptAt: r.last_attempt_at,
    lastError: r.last_error,
  };
}

/** As candidatas da rodada, em quatro consultas pequenas: pedida, nunca buscada, semana que acabou, aberta vencida. */
export async function readQueueCandidates(supabase: Supabase, weeks: string[], openWeek: string | null, staleBefore: string): Promise<WeekRowState[]> {
  if (weeks.length === 0) return [];
  const base = () => supabase.from("dota_hero_week").select(WEEK_STATE).eq("kind", "build").eq("closed", false).in("week_start", weeks);
  const ended = weeks.filter((w) => w !== openWeek);
  const queries = [
    base().is("refreshed_at", null).not("requested_at", "is", null).order("requested_at").limit(CANDIDATES),
    base().is("refreshed_at", null).is("requested_at", null).order("sample", { ascending: false }).limit(CANDIDATES),
    ended.length > 0 ? base().in("week_start", ended).not("refreshed_at", "is", null).order("refreshed_at").limit(CANDIDATES) : null,
    openWeek ? base().eq("week_start", openWeek).lt("refreshed_at", staleBefore).order("refreshed_at").limit(CANDIDATES) : null,
  ];
  const results = await Promise.all(queries.map((q) => q ?? Promise.resolve({ data: [] as WeekDbRow[], error: null })));
  const failed = results.find((r) => r.error)?.error;
  if (failed) throw new Error(`ler a fila da ficha falhou: ${failed.message}`);
  return results.flatMap((r) => (r.data ?? []) as WeekDbRow[]).map(toState);
}

/** O estado dos confrontos dos heróis da rodada (poucos heróis, poucas linhas). */
export async function readMatchupStates(supabase: Supabase, heroIds: number[], weeks: string[]): Promise<WeekRowState[]> {
  if (heroIds.length === 0 || weeks.length === 0) return [];
  const { data, error } = await supabase
    .from("dota_hero_week")
    .select(WEEK_STATE)
    .eq("kind", "matchup")
    .in("hero_id", heroIds)
    .in("week_start", weeks);
  if (error) throw new Error(`ler os confrontos falhou: ${error.message}`);
  return ((data ?? []) as WeekDbRow[]).map(toState);
}

/** Linhas novas da fila; a que já existe fica como está. */
export async function seedQueue(supabase: Supabase, rows: Array<Record<string, unknown>>, table: "dota_hero_week" | "dota_hero_recent"): Promise<void> {
  const onConflict = table === "dota_hero_week" ? "hero_id,position,bracket,week_start,kind" : "hero_id,position";
  for (let i = 0; i < rows.length; i += 1000) {
    const { error } = await supabase.from(table).upsert(rows.slice(i, i + 1000) as never, { onConflict, ignoreDuplicates: true });
    if (error) throw new Error(`semear ${table} falhou: ${error.message}`);
  }
}

export interface WeekWrite {
  heroId: number;
  position: number;
  pair: BuildPair;
  week: string;
  kind: "build" | "matchup";
}

/** Grava o resultado de uma busca (dado novo) ou só a falha (o dado de antes fica). */
export async function writeWeek(supabase: Supabase, w: WeekWrite, result: { data: unknown; sample: number; closed: boolean } | { error: string }, now: Date): Promise<void> {
  const at = now.toISOString();
  const keys = { hero_id: w.heroId, position: w.position, bracket: w.pair, week_start: w.week, kind: w.kind };
  const row =
    "error" in result
      ? { ...keys, last_attempt_at: at, last_error: result.error.slice(0, ERROR_MAX) }
      : { ...keys, data: result.data as Json, sample: result.sample, closed: result.closed, refreshed_at: at, last_attempt_at: at, last_error: null, requested_at: null };
  const { error } = await supabase.from("dota_hero_week").upsert(row, { onConflict: "hero_id,position,bracket,week_start,kind" });
  if (error) throw new Error(`gravar a semana falhou: ${error.message}`);
}

/** Apaga as semanas mais velhas que a janela guarda. */
export async function deleteOldWeeks(supabase: Supabase, beforeWeek: string): Promise<void> {
  const { error } = await supabase.from("dota_hero_week").delete().lt("week_start", beforeWeek);
  if (error) throw new Error(`apagar semanas velhas falhou: ${error.message}`);
}

export async function readRecentCandidates(supabase: Supabase, staleBefore: string): Promise<RecentRowState[]> {
  const select = "hero_id, position, refreshed_at, last_attempt_at, last_error";
  const [never, stale] = await Promise.all([
    supabase.from("dota_hero_recent").select(select).is("refreshed_at", null).limit(CANDIDATES),
    supabase.from("dota_hero_recent").select(select).lt("refreshed_at", staleBefore).order("refreshed_at").limit(CANDIDATES),
  ]);
  const failed = never.error ?? stale.error;
  if (failed) throw new Error(`ler a fila das partidas recentes falhou: ${failed.message}`);
  return [...(never.data ?? []), ...(stale.data ?? [])].map((r) => ({
    heroId: r.hero_id,
    position: r.position,
    refreshedAt: r.refreshed_at,
    lastAttemptAt: r.last_attempt_at,
    lastError: r.last_error,
  }));
}

/** As partidas do topo já guardadas de uma combinação (a busca nova junta com elas). */
export async function readRecentMatches(supabase: Supabase, heroId: number, position: number): Promise<unknown[]> {
  const { data, error } = await supabase.from("dota_hero_recent").select("matches").eq("hero_id", heroId).eq("position", position).maybeSingle();
  if (error) throw new Error(`ler as partidas do topo falhou: ${error.message}`);
  return Array.isArray(data?.matches) ? (data.matches as unknown[]) : [];
}

export async function writeRecent(supabase: Supabase, heroId: number, position: number, result: { matches: unknown[] } | { error: string }, now: Date): Promise<void> {
  const at = now.toISOString();
  const row =
    "error" in result
      ? { hero_id: heroId, position, last_attempt_at: at, last_error: result.error.slice(0, ERROR_MAX) }
      : { hero_id: heroId, position, matches: result.matches as Json, refreshed_at: at, last_attempt_at: at, last_error: null };
  const { error } = await supabase.from("dota_hero_recent").upsert(row, { onConflict: "hero_id,position" });
  if (error) throw new Error(`gravar as partidas do topo falhou: ${error.message}`);
}
