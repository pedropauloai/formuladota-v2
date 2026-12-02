// A Build do PPA: das partidas das contas próprias dele (ppa_dota_accounts) no patch atual, pela STRATZ, sem
// ele escrever nada. Por herói: partidas, vitórias, funções, os itens que ele compra na maioria das partidas
// (minuto mediano da primeira compra) e a sequência de habilidades que ele mais repete. Lógica pura.

import { winRate } from "../meta/scoring";
import { visibleItems, CORE_SHARE } from "./assemble-items";
import { itemCost } from "./catalogs";
import { commonSequence, firstPurchaseMinutes, type SkillSequence } from "./recent";
import type { BuildWeekData } from "./stratz-build";

/** As partidas mais novas de cada conta (o patch de letra dura umas duas a quatro semanas). */
export const PPA_TAKE = 100;
// Turbo, Ability Draft e afins compram e sobem diferente: só os modos do jogo normal entram.
const NORMAL_MODES = new Set(["ALL_PICK", "ALL_PICK_RANKED", "CAPTAINS_MODE", "CAPTAINS_DRAFT", "RANDOM_DRAFT", "SINGLE_DRAFT"]);
/** Consumível (Tango, TP, Sentinela) não é build: só entra item a partir deste preço. */
const MIN_ITEM_COST = 400;

export interface PpaMatch {
  id: number;
  at: number;
  heroId: number;
  position: number | null;
  won: boolean;
  /** [item, minuto da primeira compra] depois da corneta. */
  purchases: Array<[number, number]>;
  skills: number[];
}

export interface PpaItem {
  itemId: number;
  matches: number;
  minute: number;
}

export interface PpaHeroBuild {
  heroId: number;
  matches: number;
  wins: number;
  /** Partidas por função ("2": 14). */
  positions: Record<string, number>;
  items: PpaItem[];
  skills: SkillSequence | null;
  lastAt: number;
}

type Row = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const rec = (v: unknown): Row | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : null);
const list = (v: unknown): Row[] => (Array.isArray(v) ? v.flatMap((x) => (rec(x) ? [x as Row] : [])) : []);

export function ppaMatchesQuery(accountId: number, sinceSeconds: number): string {
  return (
    `{ player(steamAccountId: ${accountId}) { matches(request: {startDateTime: ${sinceSeconds}, take: ${PPA_TAKE}}) { ` +
    `id startDateTime gameMode players(steamAccountId: ${accountId}) { heroId isVictory position ` +
    `abilities { abilityId } stats { itemPurchases { itemId time } } } } } }`
  );
}

function positionOf(value: unknown): number | null {
  const m = typeof value === "string" ? /^POSITION_([1-5])$/.exec(value) : null;
  return m ? Number(m[1]) : null;
}

/** As partidas da conta no jogo normal; Turbo e partida sem o jogador ficam de fora. */
export function parsePpaMatches(raw: unknown, accountId: number): PpaMatch[] {
  const player = rec(rec(rec(raw)?.data)?.player);
  return list(player?.matches).flatMap((m): PpaMatch[] => {
    const p = list(m.players)[0];
    if (!p || !NORMAL_MODES.has(String(m.gameMode)) || num(p.heroId) <= 0 || accountId <= 0) return [];
    const bought = [...firstPurchaseMinutes(list(rec(p.stats)?.itemPurchases).filter((x) => num(x.time) > 0)).entries()];
    return [
      {
        id: num(m.id),
        at: num(m.startDateTime),
        heroId: num(p.heroId),
        position: positionOf(p.position),
        won: p.isVictory === true,
        purchases: bought.filter(([id]) => itemCost(id) >= MIN_ITEM_COST),
        skills: list(p.abilities).map((a) => num(a.abilityId)).filter((id) => id > 0),
      },
    ];
  });
}

/** As compras das partidas no mesmo formato da build da STRATZ, para usar as mesmas regras de item. */
function asItemRows(matches: PpaMatch[]): BuildWeekData["items"] {
  const byItem = new Map<number, Map<number, [number, number]>>();
  for (const m of matches) {
    for (const [itemId, minute] of m.purchases) {
      const cells = byItem.get(itemId) ?? new Map<number, [number, number]>();
      const cell = cells.get(minute) ?? [0, 0];
      cells.set(minute, [cell[0] + 1, cell[1] + (m.won ? 1 : 0)]);
      byItem.set(itemId, cells);
    }
  }
  return [...byItem.entries()].map(([itemId, cells]) => {
    const sorted = [...cells.entries()].sort(([a], [b]) => a - b);
    return [itemId, sorted.map(([min]) => min), sorted.map(([, [n]]) => n), sorted.map(([, [, w]]) => w)];
  });
}

function heroBuild(heroId: number, matches: PpaMatch[]): PpaHeroBuild {
  const wins = matches.filter((m) => m.won).length;
  const positions: Record<string, number> = {};
  for (const m of matches) if (m.position) positions[String(m.position)] = (positions[String(m.position)] ?? 0) + 1;
  const items = visibleItems(asItemRows(matches), new Set(), { matches: matches.length, meanPct: winRate(wins, matches.length), low: true })
    .filter((i) => i.share >= CORE_SHARE)
    .sort((a, b) => a.minute - b.minute)
    .map((i) => ({ itemId: i.itemId, matches: i.matches, minute: i.minute }));
  return {
    heroId,
    matches: matches.length,
    wins,
    positions,
    items,
    skills: commonSequence(matches, 10),
    lastAt: Math.max(...matches.map((m) => m.at)),
  };
}

/** Uma build por herói, só com as partidas do patch (a partir de `sinceSeconds`). */
export function ppaBuilds(matches: PpaMatch[], sinceSeconds: number): Record<string, PpaHeroBuild> {
  const byHero = new Map<number, PpaMatch[]>();
  const seen = new Set<number>();
  for (const m of matches) {
    if (m.at < sinceSeconds || seen.has(m.id)) continue;
    seen.add(m.id);
    byHero.set(m.heroId, [...(byHero.get(m.heroId) ?? []), m]);
  }
  return Object.fromEntries([...byHero.entries()].map(([heroId, list]) => [String(heroId), heroBuild(heroId, list)]));
}
