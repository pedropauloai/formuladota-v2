// Os itens da build no formato do guia da loja do jogo: Iniciais, Começo, Meio, Fim, Botas e Situacionais.
// Item comprado em mais da metade das partidas é núcleo; o componente que virou o item maior e os níveis
// repetidos (Dagon 2 a 5) saem da lista. A vitória de cada item é a de quem comprou até o minuto mediano e a de
// quem comprou depois: o tempo pesa, e quem compra cedo costuma estar ganhando. Lógica pura.

import componentsCatalog from "@/data/dota-item-components.json";
import { itemKey } from "./catalogs";
import { shownWinRate, weightedMedian } from "./sample";
import { sum, type BuildWeekData } from "./stratz-build";

/** Núcleo: comprado em mais da metade das partidas (borda dourada). */
export const CORE_SHARE = 0.5;
/** Começo, Meio e Fim mostram o item comprado em 15% ou mais; de 5% a 15% ele é situacional. */
export const PHASE_SHARE = 0.15;
export const SITUATIONAL_SHARE = 0.05;
const MAX_SITUATIONAL = 12;
/** Item inicial e botas: comprados em 20% ou mais das partidas. */
export const STARTING_SHARE = 0.2;
export const BOOTS_SHARE = 0.05;
/** O componente sai quando quase toda compra dele virou o item maior (até 10% a mais de compras). */
const CONSUMED_SLACK = 1.1;
const PHASE_LIMITS = [15, 30] as const;

const COMPONENTS = componentsCatalog as Record<string, number[]>;

export type Phase = "comeco" | "meio" | "fim";
export const PHASES: readonly Phase[] = ["comeco", "meio", "fim"];

export interface SplitStat {
  matches: number;
  winRate: number | null;
}

export interface ItemStat {
  itemId: number;
  matches: number;
  share: number;
  /** Minuto mediano da primeira compra. */
  minute: number;
  core: boolean;
  /** Vitória ajustada de quem comprou; null com pouca amostra. */
  winRate: number | null;
  /** Quem comprou até o minuto mediano e quem comprou depois; null com pouca amostra. */
  early: SplitStat | null;
  late: SplitStat | null;
}

export interface ItemContext {
  matches: number;
  meanPct: number;
  low: boolean;
}

function itemStat([itemId, minutes, counts, wins]: BuildWeekData["items"][number], ctx: ItemContext): ItemStat | null {
  const n = sum(counts);
  const minute = weightedMedian(minutes, counts);
  if (n <= 0 || minute === null) return null;
  const split = (early: boolean): SplitStat | null => {
    const idx = minutes.flatMap((m, i) => ((early ? m <= minute : m > minute) ? [i] : []));
    const sn = sum(idx.map((i) => counts[i] ?? 0));
    const sw = sum(idx.map((i) => wins[i] ?? 0));
    return ctx.low || sn === 0 ? null : { matches: sn, winRate: shownWinRate(sw, sn, ctx.meanPct) };
  };
  const share = n / ctx.matches;
  const winRate = ctx.low ? null : shownWinRate(sum(wins), n, ctx.meanPct);
  return { itemId, matches: n, share, minute, core: share >= CORE_SHARE, winRate, early: split(true), late: split(false) };
}

/** Dagon 2 quando o Dagon está na lista: o nível seguinte é a mesma compra continuada. */
function isLaterLevel(key: string, keys: Set<string>): boolean {
  const m = /^(.+)_(\d+)$/.exec(key);
  if (!m) return false;
  const [, base = "", level = "0"] = m;
  return keys.has(base) || keys.has(`${base}_${Number(level) - 1}`);
}

function isConsumedComponent(stat: ItemStat, all: ItemStat[]): boolean {
  return all.some((parent) => (COMPONENTS[String(parent.itemId)] ?? []).includes(stat.itemId) && stat.matches <= parent.matches * CONSUMED_SLACK);
}

export function phaseOf(minute: number): Phase {
  if (minute < PHASE_LIMITS[0]) return "comeco";
  return minute < PHASE_LIMITS[1] ? "meio" : "fim";
}

/** Os itens que a ficha mostra, já sem receita, componente consumido, nível repetido e botas. */
export function visibleItems(items: BuildWeekData["items"], bootIds: Set<number>, ctx: ItemContext): ItemStat[] {
  const stats = items.flatMap((row) => {
    const key = itemKey(row[0]);
    if (!key || key.startsWith("recipe_") || bootIds.has(row[0])) return [];
    const stat = itemStat(row, ctx);
    return stat ? [{ stat, key }] : [];
  });
  const keys = new Set(stats.map((s) => s.key));
  const all = stats.map((s) => s.stat);
  return stats.filter((s) => !isLaterLevel(s.key, keys) && !isConsumedComponent(s.stat, all)).map((s) => s.stat);
}

export function phasesOf(items: ItemStat[], low: boolean): { phases: Record<Phase, ItemStat[]>; situational: ItemStat[] } {
  const minShare = low ? CORE_SHARE : PHASE_SHARE;
  const phases: Record<Phase, ItemStat[]> = { comeco: [], meio: [], fim: [] };
  for (const item of items.filter((i) => i.share >= minShare).sort((a, b) => a.minute - b.minute || b.share - a.share)) {
    phases[phaseOf(item.minute)].push(item);
  }
  const situational = low
    ? []
    : items
        .filter((i) => i.share >= SITUATIONAL_SHARE && i.share < PHASE_SHARE)
        .sort((a, b) => b.share - a.share)
        .slice(0, MAX_SITUATIONAL);
  return { phases, situational };
}

export interface StartingItem {
  itemId: number;
  /** Quantas cópias a maioria compra. */
  count: number;
  share: number;
}

export function startingItems(rows: BuildWeekData["starting"], matches: number, low: boolean): StartingItem[] {
  const minShare = low ? CORE_SHARE : STARTING_SHARE;
  const byItem = new Map<number, { first: number; copies: number }>();
  for (const [itemId, instance, given, n] of rows) {
    if (given === 1) continue;
    const cur = byItem.get(itemId) ?? { first: 0, copies: 0 };
    if (instance === 0) cur.first = n;
    if (n / matches >= CORE_SHARE) cur.copies += 1;
    byItem.set(itemId, cur);
  }
  return [...byItem.entries()]
    .filter(([, v]) => v.first / matches >= minShare)
    .sort((a, b) => b[1].first - a[1].first)
    .map(([itemId, v]) => ({ itemId, count: Math.max(1, v.copies), share: v.first / matches }));
}

export interface BootsStat {
  itemId: number;
  share: number;
  minute: number;
}

export function bootsOf(rows: BuildWeekData["boots"], matches: number, low: boolean): BootsStat[] {
  const minShare = low ? CORE_SHARE : BOOTS_SHARE;
  return rows
    .filter(([, , n]) => n / matches >= minShare)
    .sort((a, b) => b[2] - a[2])
    .map(([itemId, seconds, n]) => ({ itemId, share: n / matches, minute: Math.max(0, Math.round(seconds / 60)) }));
}
