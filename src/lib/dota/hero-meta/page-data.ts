// O que a ficha do herói (/meta/[herói]) mostra: só lê o banco (o cron busca na STRATZ). A aba escolhida decide o
// que se lê: os confrontos, as notas do patch e as cinco faixas da tendência só carregam na aba deles. A build do
// topo (Divino e Imortal) vem junto em qualquer faixa, e as partidas do topo dão a lista e a ordem das habilidades.
// Uma combinação sem dado e com amostra vira pedido na fila do cron (a tela diz que os dados estão chegando).

import "server-only";
import heroesCatalog from "@/data/dota-heroes.json";
import { createServiceClient } from "@/lib/supabase/service";
import type { DotaPatch } from "../meta-period";
import { getSummaries } from "../meta/store";
import { heroesFromCatalog, type PeriodInfo } from "../meta/view";
import { assembleBuild, sumBuildWeeks, type HeroBuild } from "./assemble";
import { buildPairOf, FAIXAS, TOP_PAIR, type BuildPair, type Faixa } from "./faixas";
import { defaultPosition, mainRolesByHero, heroPositions, heroTrend, periodOf, type HeroPositionStat, type HeroTrendRow } from "./hero-view";
import { assembleMatchups, sumMatchupWeeks, type HeroMatchups } from "./matchups";
import { isRecentMatch, type RecentMatch } from "./recent";
import { isPatchList, type PatchNotesData } from "./refresh-parts";
import { MIN_WIN_SAMPLE } from "./sample";
import { PATCH_LIST_KEY, PATCH_NOTES_KEY, readCache, type Supabase } from "./store";
import { isBuildWeekData, isMatchupWeekData } from "./stratz-build";
import type { HeroPageState } from "./url-state";
import type { PatchNoteSection } from "./valve-patches";
import { topForPage, type SkillOrders } from "./top";
import { buildWindow, currentPatchStart, type BuildWindow } from "./weeks";

const HEROES = heroesFromCatalog(heroesCatalog);
/** Linhas da aba Partidas: as mais novas do patch (a ordem das habilidades usa todas as guardadas). */
export const TOP_ROWS = 30;

export interface HeroPageData {
  heroId: number;
  faixa: Faixa;
  pair: BuildPair;
  position: number;
  positions: HeroPositionStat[] | null;
  period: PeriodInfo | null;
  summaryAt: string | null;
  patches: DotaPatch[];
  window: BuildWindow | null;
  /** A build da faixa escolhida (no Imortal, a de Divino e Imortal). */
  build: HeroBuild | null;
  buildAt: string | null;
  /** A combinação não tem dado ainda e entrou na fila do cron. */
  arriving: boolean;
  /** A build do topo (Divino e Imortal) na mesma função; na faixa do topo é a própria build. */
  top: HeroBuild | null;
  topAt: string | null;
  matchups: HeroMatchups | null;
  /** As partidas do topo do patch atual, da mais nova para a mais velha. */
  recent: RecentMatch[];
  recentAt: string | null;
  /** A ordem das habilidades das partidas do topo: a mais jogada e a que mais vence. */
  orders: SkillOrders | null;
  notes: Array<{ patch: string; sections: PatchNoteSection[] }> | null;
  trend: HeroTrendRow[] | null;
  /** As funções de verdade de cada herói na faixa: a troca de herói mantém a função quando o outro também a joga. */
  rolesByHero: Record<number, number[]> | null;
}

interface WeekRow {
  week_start: string;
  kind: string;
  data: unknown;
  refreshed_at: string | null;
}

async function readWeeks(supabase: Supabase, heroId: number, position: number, pair: BuildPair, weeks: string[], withMatchups: boolean): Promise<WeekRow[]> {
  if (weeks.length === 0) return [];
  const { data, error } = await supabase
    .from("dota_hero_week")
    .select("week_start, kind, data, refreshed_at")
    .eq("hero_id", heroId)
    .eq("bracket", pair)
    .in("position", withMatchups ? [position, 0] : [position])
    .in("week_start", weeks);
  if (error) throw new Error(`ler a ficha falhou: ${error.message}`);
  return (data ?? []) as WeekRow[];
}

async function readRecent(supabase: Supabase, heroId: number, position: number): Promise<{ matches: RecentMatch[]; at: string | null }> {
  const { data } = await supabase.from("dota_hero_recent").select("matches, refreshed_at").eq("hero_id", heroId).eq("position", position).maybeSingle();
  const matches = Array.isArray(data?.matches) ? (data.matches as unknown[]).filter(isRecentMatch) : [];
  return { matches, at: data?.refreshed_at ?? null };
}

/** Pede a combinação ao cron (na frente da fila) quando ela não tem dado na semana mais nova e tem amostra. */
async function request(supabase: Supabase, heroId: number, position: number, pair: BuildPair, week: string): Promise<void> {
  const { error } = await supabase
    .from("dota_hero_week")
    .upsert({ hero_id: heroId, position, bracket: pair, week_start: week, kind: "build", requested_at: new Date().toISOString() }, {
      onConflict: "hero_id,position,bracket,week_start,kind",
    });
  if (error) console.error("[meta] pedir a ficha:", error.message);
}

function notesOf(raw: unknown, heroId: number, patches: DotaPatch[]): HeroPageData["notes"] {
  const notes = (raw as PatchNotesData | null)?.notes ?? {};
  const names = [...patches].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)).map((p) => p.name).filter((n) => n in notes).slice(0, 2);
  return names.map((patch) => ({ patch, sections: notes[patch]?.[String(heroId)] ?? [] }));
}

interface WeeksView {
  build: HeroBuild | null;
  buildAt: string | null;
  arriving: boolean;
  matchups: HeroMatchups | null;
}

/** A build e os confrontos somados da janela; sem dado na semana mais nova e com amostra, vira pedido ao cron. */
async function weeksView(supabase: Supabase, a: { heroId: number; position: number; pair: BuildPair; weeks: string[]; matches: number; withMatchups: boolean }): Promise<WeeksView> {
  const rows = await readWeeks(supabase, a.heroId, a.position, a.pair, a.weeks, a.withMatchups);
  const summed = sumBuildWeeks(rows.filter((r) => r.kind === "build").map((r) => r.data).filter(isBuildWeekData));
  const newest = a.weeks.at(-1);
  const hasNewest = rows.some((r) => r.kind === "build" && r.week_start === newest && r.refreshed_at !== null);
  const arriving = !hasNewest && !!newest && a.matches >= MIN_WIN_SAMPLE;
  if (arriving && newest) await request(supabase, a.heroId, a.position, a.pair, newest);
  const matchupData = sumMatchupWeeks(rows.filter((r) => r.kind === "matchup").map((r) => r.data).filter(isMatchupWeekData));
  return {
    build: summed && summed.matches > 0 ? assembleBuild(summed, a.heroId) : null,
    buildAt: rows.filter((r) => r.kind === "build").map((r) => r.refreshed_at ?? "").sort().at(-1) || null,
    arriving: arriving && !summed,
    matchups: matchupData ? assembleMatchups(matchupData, summed?.lane ?? null, a.pair) : null,
  };
}

export async function loadHeroPage(heroId: number, state: HeroPageState, fallbackFaixa: Faixa, now = new Date()): Promise<HeroPageData> {
  const supabase = createServiceClient();
  const faixa = state.faixa ?? fallbackFaixa;
  const pair = buildPairOf(faixa);
  const keys = [PATCH_LIST_KEY, ...(state.tab === "patch" ? [PATCH_NOTES_KEY] : [])];
  const [summaries, cache] = await Promise.all([getSummaries(state.tab === "tendencia" ? FAIXAS : [faixa]), readCache(supabase, keys)]);
  const summary = summaries.get(faixa)?.summary;
  const positions = summary ? heroPositions(summary, HEROES, heroId) : null;
  const position = state.position ?? (positions ? defaultPosition(positions) : null) ?? 1;
  const listRaw = cache.get(PATCH_LIST_KEY)?.data;
  const patches = isPatchList(listRaw) ? listRaw.patches : (summary?.patches ?? []);
  const window = buildWindow(patches, now);
  const matches = positions?.find((p) => p.position === position)?.matches ?? 0;
  // A Build também lê os confrontos: em 3440 o resumo deles vira a terceira coluna.
  const withMatchups = state.tab === "confrontos" || state.tab === "build";
  const args = { heroId, position, pair, weeks: window?.weeks ?? [], matches };
  // A build do topo: na faixa do topo é a própria build; nas outras, a de Divino e Imortal na mesma função.
  const [weeks, recent, topWeeks] = await Promise.all([
    weeksView(supabase, { ...args, withMatchups }),
    readRecent(supabase, heroId, position),
    pair === TOP_PAIR ? null : weeksView(supabase, { ...args, pair: TOP_PAIR, withMatchups: false }),
  ]);
  const top = topWeeks ?? weeks;
  const shown = topForPage(recent.matches, currentPatchStart(patches, now), TOP_ROWS);
  const summaryList = new Map([...summaries.entries()].map(([f, s]) => [f, s.summary]));
  return {
    heroId,
    faixa,
    pair,
    position,
    positions,
    period: summary ? (summary.periods.find((p) => p.kind === periodOf(summary)) ?? null) : null,
    summaryAt: summaries.get(faixa)?.at ?? null,
    patches,
    window,
    ...weeks,
    top: top.build,
    topAt: top.buildAt,
    recent: shown.matches,
    recentAt: recent.at,
    orders: shown.orders,
    notes: state.tab === "patch" ? notesOf(cache.get(PATCH_NOTES_KEY)?.data, heroId, patches) : null,
    trend: state.tab === "tendencia" ? heroTrend(summaryList, HEROES, heroId, position) : null,
    rolesByHero: summary ? mainRolesByHero(summary, HEROES) : null,
  };
}

/** O patch em vigor (lista da Valve guardada), para o título da página. */
export async function currentPatchName(now = new Date()): Promise<string | null> {
  try {
    const raw = (await readCache(createServiceClient(), [PATCH_LIST_KEY])).get(PATCH_LIST_KEY)?.data;
    const patches = isPatchList(raw) ? raw.patches : [];
    return patches.filter((p) => Date.parse(p.startedAt) <= now.getTime()).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0]?.name ?? null;
  } catch {
    return null;
  }
}
