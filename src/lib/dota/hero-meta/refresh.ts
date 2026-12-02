// Tarefa "meta-herois" do cron do site: busca na STRATZ a build, os confrontos e as partidas do topo das fichas
// de herói e guarda no banco; a página só lê (a STRATZ às vezes recusa a rede da Cloudflare, e o cron tenta de
// novo). Por rodada: até 6 builds (3 de cada vez) e 1 combinação de partidas do topo (o guia e as partidas das
// contas dele, 2 chamadas); a cada 6 horas, os patches da Valve e a semeadura da fila. O freio da cota (plan.ts)
// protege a reprodução e o perfil.

import "server-only";
import { serverEnv } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/service";
import { fetchStratzQuery, StratzError } from "../stratz-fetch";
import { markMatchups, planRecent, planRound, REFRESH_EVERY_MS, type BuildJob } from "./plan";
import { guideQuery, guideRefs, mergeTopMatches, parseTopMatches, topAccounts, topMatchesQuery, type RecentMatch } from "./recent";
import { HERO_QUERY_TIMEOUT_MS, isPatchList, refreshPatchList, refreshPatchNotes, refreshSeed } from "./refresh-parts";
import { buildWeekQuery, parseBuildWeek, parseMatchupWeek, sum } from "./stratz-build";
import {
  BUDGET_KEY,
  PATCH_LIST_KEY,
  PATCH_NOTES_KEY,
  deleteOldWeeks,
  readCache,
  readCacheTimes,
  readMatchupStates,
  readQueueCandidates,
  readRecentCandidates,
  readRecentMatches,
  writeCache,
  writeRecent,
  writeWeek,
  type Supabase,
} from "./store";
import { buildWindow, currentPatchStart, weekStartOf, WEEK_MS, MAX_WEEKS } from "./weeks";

const PARALLEL = 3;
/** O valor da cota guardado vale por uma hora (a STRATZ zera a cota do dia e o freio não pode ficar preso). */
const BUDGET_TTL_MS = 60 * 60 * 1000;

export interface HeroMetaRound {
  chamadas: number;
  builds: number;
  confrontos: number;
  recentes: number;
  falhas: number;
  /** 403 da STRATZ: grava o motivo e tenta de novo depois; sozinho não vira falha da tarefa. */
  recusas: number;
  restamDia: number | null;
  freio: boolean;
  partes: Record<string, string>;
  erros: string[];
}

function newRound(): HeroMetaRound {
  return { chamadas: 0, builds: 0, confrontos: 0, recentes: 0, falhas: 0, recusas: 0, restamDia: null, freio: false, partes: {}, erros: [] };
}

function noteFailure(round: HeroMetaRound, what: string, err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (err instanceof StratzError && err.status === 403) round.recusas += 1;
  else round.falhas += 1;
  round.erros.push(`${what}: ${message}`.slice(0, 300));
  return message;
}

async function runBuild(supabase: Supabase, apiKey: string, job: BuildJob, round: HeroMetaRound, now: Date): Promise<void> {
  const where = { heroId: job.heroId, pair: job.pair, week: job.week };
  try {
    round.chamadas += 1;
    const r = await fetchStratzQuery(apiKey, buildWeekQuery(job), HERO_QUERY_TIMEOUT_MS);
    round.restamDia = r.remainingDay ?? round.restamDia;
    const build = parseBuildWeek(r.body);
    await writeWeek(supabase, { ...where, position: job.position, kind: "build" }, { data: build, sample: build?.matches ?? 0, closed: job.final }, now);
    round.builds += 1;
    if (!job.withMatchups) return;
    const matchup = parseMatchupWeek(r.body, job.heroId);
    const sample = matchup ? sum(matchup.vs.map((v) => v[1])) / 5 : 0;
    await writeWeek(supabase, { ...where, position: 0, kind: "matchup" }, { data: matchup, sample: Math.round(sample), closed: job.final }, now);
    round.confrontos += 1;
  } catch (err) {
    const message = noteFailure(round, `build ${job.heroId}/${job.position}/${job.pair}/${job.week}`, err);
    await writeWeek(supabase, { ...where, position: job.position, kind: "build" }, { error: message }, now);
  }
}

interface RecentJob {
  heroId: number;
  position: number;
  /** Começo do patch em vigor, em segundos: partida de antes não entra. */
  since: number;
}

/** O guia aponta quem acabou de ganhar bem com o herói; as partidas dessas contas se juntam às já guardadas. */
async function runRecent(supabase: Supabase, apiKey: string, job: RecentJob, round: HeroMetaRound, now: Date): Promise<void> {
  try {
    round.chamadas += 1;
    const guide = await fetchStratzQuery(apiKey, guideQuery(job.heroId, job.position), HERO_QUERY_TIMEOUT_MS);
    round.restamDia = guide.remainingDay ?? round.restamDia;
    const refs = guideRefs(guide.body, job.heroId);
    const accounts = topAccounts(refs);
    let fresh: RecentMatch[] = [];
    if (accounts.length > 0) {
      round.chamadas += 1;
      const batch = await fetchStratzQuery(apiKey, topMatchesQuery(accounts, job.heroId, job.position, job.since), HERO_QUERY_TIMEOUT_MS);
      round.restamDia = batch.remainingDay ?? round.restamDia;
      fresh = parseTopMatches(batch.body, job.heroId, new Set(refs.map((r) => r.matchId)));
    }
    const stored = await readRecentMatches(supabase, job.heroId, job.position);
    await writeRecent(supabase, job.heroId, job.position, { matches: mergeTopMatches(stored, fresh, job.since) }, now);
    round.recentes += 1;
  } catch (err) {
    const message = noteFailure(round, `recentes ${job.heroId}/${job.position}`, err);
    await writeRecent(supabase, job.heroId, job.position, { error: message }, now);
  }
}

async function slowParts(supabase: Supabase, round: HeroMetaRound, now: Date) {
  const [small, times] = await Promise.all([readCache(supabase, [PATCH_LIST_KEY, BUDGET_KEY]), readCacheTimes(supabase, [PATCH_NOTES_KEY])]);
  const list = small.get(PATCH_LIST_KEY);
  const { patches, part } = await refreshPatchList(supabase, list?.data, list?.at, now);
  round.partes.patches = part;
  const steps: Array<[string, () => Promise<string>]> = [
    ["notas", () => refreshPatchNotes(supabase, patches, times.get(PATCH_NOTES_KEY), now)],
    ["semeadura", () => refreshSeed(supabase, buildWindow(patches, now), now)],
  ];
  for (const [name, step] of steps) {
    round.partes[name] = await step().catch((err: unknown) => `falhou: ${noteFailure(round, name, err)}`);
  }
  const budget = small.get(BUDGET_KEY);
  const fresh = budget && now.getTime() - Date.parse(budget.at) < BUDGET_TTL_MS;
  const stored = fresh ? (budget.data as { remainingDay?: unknown }).remainingDay : null;
  return { patches, remainingDay: typeof stored === "number" ? stored : null };
}

/** Uma rodada. Falha do banco lança; falha da STRATZ fica na linha da combinação e no resultado. */
export async function refreshHeroMeta(now = new Date()): Promise<HeroMetaRound> {
  const apiKey = serverEnv.STRATZ_API_KEY;
  if (!apiKey) throw new Error("STRATZ_API_KEY ausente");
  const supabase = createServiceClient();
  const round = newRound();
  const { patches, remainingDay } = await slowParts(supabase, round, now);
  const window = buildWindow(patches, now);
  const openWeek = window?.open ? (window.weeks.at(-1) ?? null) : null;
  const staleBefore = new Date(now.getTime() - REFRESH_EVERY_MS).toISOString();
  const rows = await readQueueCandidates(supabase, window?.weeks ?? [], openWeek, staleBefore);
  const plan = planRound({ now, window, rows, remainingDay: round.restamDia ?? remainingDay });
  round.freio = plan.braked;
  const matchups = await readMatchupStates(supabase, [...new Set(plan.builds.map((b) => b.heroId))], window?.weeks ?? []);
  const jobs = markMatchups(plan.builds, matchups, now);
  for (let i = 0; i < jobs.length; i += PARALLEL) {
    await Promise.all(jobs.slice(i, i + PARALLEL).map((job) => runBuild(supabase, apiKey, job, round, now)));
  }
  const recent = planRecent(now, await readRecentCandidates(supabase, staleBefore), round.restamDia ?? remainingDay);
  if (recent) await runRecent(supabase, apiKey, { ...recent, since: currentPatchStart(patches, now) }, round, now);
  if (round.restamDia !== null) await writeCache(supabase, BUDGET_KEY, { remainingDay: round.restamDia }, now);
  // Uma vez por hora: o que passou da janela (4 semanas e uma de folga) sai do banco.
  if (now.getUTCMinutes() === 0) await deleteOldWeeks(supabase, weekStartOf(now.getTime() - (MAX_WEEKS + 1) * WEEK_MS));
  return round;
}

/** As partidas do topo de uma combinação agora, fora da fila (o roteiro de carga usa). */
export async function refreshRecentNow(heroId: number, position: number, now = new Date()): Promise<HeroMetaRound> {
  const apiKey = serverEnv.STRATZ_API_KEY;
  if (!apiKey) throw new Error("STRATZ_API_KEY ausente");
  const supabase = createServiceClient();
  const raw = (await readCache(supabase, [PATCH_LIST_KEY])).get(PATCH_LIST_KEY)?.data;
  const since = currentPatchStart(isPatchList(raw) ? raw.patches : [], now);
  const round = newRound();
  await runRecent(supabase, apiKey, { heroId, position, since }, round, now);
  return round;
}

/** A tarefa falha quando a STRATZ falhou e nada deu certo na rodada (403 de passagem não conta). */
export function heroMetaFailure(round: HeroMetaRound): string | null {
  const ok = round.builds + round.recentes;
  return round.falhas > 0 && ok === 0 ? round.erros.slice(0, 3).join(" | ") : null;
}
