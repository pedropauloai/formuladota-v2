// A build da ficha do herói: soma as semanas da janela e monta habilidades, talentos e itens com as regras de
// amostra (sample.ts). Com menos de 100 partidas, só o que é maioria e nenhuma taxa de vitória. Lógica pura.

import { winRate } from "../meta/scoring";
import { heroAbilities } from "./catalogs";
import {
  bootsOf,
  phasesOf,
  startingItems,
  visibleItems,
  type BootsStat,
  type ItemStat,
  type Phase,
  type StartingItem,
} from "./assemble-items";
import { MIN_WIN_SAMPLE, shownWinRate, weightedMedian } from "./sample";
import type { BuildWeekData } from "./stratz-build";

/** Habilidade que menos de 30% das partidas maximizou (ou pegou) fica fora da ordem. */
const ABILITY_SHARE = 0.3;
const TALENT_LEVELS = [10, 15, 20, 25] as const;

export interface TalentStat {
  id: number;
  matches: number;
  /** Partidas em que foi escolhido, em fração; null quando a STRATZ não conta o talento. */
  share: number | null;
  winRate: number | null;
  /** O mais escolhido do nível (o único selo: não existe selo de "maior vitória"). */
  top: boolean;
}

export interface TalentLevel {
  level: number;
  talents: TalentStat[];
}

export interface AbilityLevelStat {
  abilityId: number;
  /** Nível mediano do herói. */
  level: number;
  share: number;
}

export interface HeroBuild {
  matches: number;
  wins: number;
  /** Menos de 100 partidas: só a maioria, sem vitória. */
  low: boolean;
  starting: StartingItem[];
  phases: Record<Phase, ItemStat[]>;
  situational: ItemStat[];
  boots: BootsStat[];
  talents: TalentLevel[];
  maxOrder: AbilityLevelStat[];
  firstPoint: AbilityLevelStat[];
}

type Keyed = Map<string, number[]>;

function addRows(acc: Keyed, rows: number[][], keyLength: number): void {
  for (const row of rows) {
    const key = row.slice(0, keyLength).join(":");
    const cur = acc.get(key);
    if (cur) row.slice(keyLength).forEach((v, i) => (cur[keyLength + i] = (cur[keyLength + i] ?? 0) + v));
    else acc.set(key, [...row]);
  }
}

function mergeItems(weeks: BuildWeekData[]): BuildWeekData["items"] {
  const byItem = new Map<number, Map<number, [number, number]>>();
  for (const w of weeks) {
    for (const [itemId, minutes, counts, wins] of w.items) {
      const cells = byItem.get(itemId) ?? new Map<number, [number, number]>();
      minutes.forEach((m, i) => {
        const cell = cells.get(m) ?? [0, 0];
        cells.set(m, [cell[0] + (counts[i] ?? 0), cell[1] + (wins[i] ?? 0)]);
      });
      byItem.set(itemId, cells);
    }
  }
  return [...byItem.entries()].map(([itemId, cells]) => {
    const sorted = [...cells.entries()].sort(([a], [b]) => a - b);
    return [itemId, sorted.map(([m]) => m), sorted.map(([, [n]]) => n), sorted.map(([, [, w]]) => w)];
  });
}

/** Soma as semanas da janela numa semana só (o minuto de cada item continua separado). */
export function sumBuildWeeks(weeks: BuildWeekData[]): BuildWeekData | null {
  if (weeks.length === 0) return null;
  const merge = <T extends number[]>(pick: (w: BuildWeekData) => T[], keyLength: number): T[] => {
    const acc: Keyed = new Map();
    for (const w of weeks) addRows(acc, pick(w), keyLength);
    return [...acc.values()] as T[];
  };
  const boots = merge((w) => w.boots.map(([id, s, n, wins]) => [id, s * n, n, wins] as [number, number, number, number]), 1);
  return {
    v: 1,
    matches: weeks.reduce((s, w) => s + w.matches, 0),
    wins: weeks.reduce((s, w) => s + w.wins, 0),
    talents: merge((w) => w.talents, 1),
    firstLevel: merge((w) => w.firstLevel, 2),
    maxLevel: merge((w) => w.maxLevel, 2),
    starting: merge((w) => w.starting, 3),
    // Segundo médio da compra ponderado pelas partidas de cada semana.
    boots: boots.map(([id, weighted, n, wins]) => [id, n > 0 ? Math.round(weighted / n) : 0, n, wins]),
    items: mergeItems(weeks),
    lane: merge((w) => w.lane, 1),
  };
}

function abilityOrder(rows: BuildWeekData["maxLevel"], abilities: Set<number>, matches: number): AbilityLevelStat[] {
  const byAbility = new Map<number, Array<[number, number]>>();
  for (const [id, level, n] of rows) {
    if (!abilities.has(id)) continue;
    byAbility.set(id, [...(byAbility.get(id) ?? []), [level, n]]);
  }
  const out: AbilityLevelStat[] = [];
  for (const [abilityId, levels] of byAbility) {
    levels.sort(([a], [b]) => a - b);
    const n = levels.reduce((s, [, c]) => s + c, 0);
    const level = weightedMedian(levels.map(([l]) => l), levels.map(([, c]) => c));
    if (level !== null && n / matches >= ABILITY_SHARE) out.push({ abilityId, level, share: n / matches });
  }
  return out.sort((a, b) => a.level - b.level || b.share - a.share);
}

function talentLevels(data: BuildWeekData, heroId: number, meanPct: number, low: boolean): TalentLevel[] {
  const talents = heroAbilities(heroId)?.talents ?? [];
  const byId = new Map(data.talents.map(([id, n, w]) => [id, { n, w }]));
  return TALENT_LEVELS.map((level) => {
    const pair = talents.filter((t) => t.level === level);
    const top = Math.max(0, ...pair.map((t) => byId.get(t.id)?.n ?? 0));
    return {
      level,
      talents: pair.map((t): TalentStat => {
        const s = byId.get(t.id) ?? { n: 0, w: 0 };
        return {
          id: t.id,
          matches: s.n,
          share: s.n > 0 ? s.n / data.matches : null,
          winRate: low ? null : shownWinRate(s.w, s.n, meanPct),
          top: s.n > 0 && s.n === top && pair.length > 1,
        };
      }),
    };
  });
}

/** A build da janela já somada, com as regras de amostra. */
export function assembleBuild(data: BuildWeekData, heroId: number): HeroBuild {
  const low = data.matches < MIN_WIN_SAMPLE;
  const meanPct = winRate(data.wins, data.matches);
  const boots = bootsOf(data.boots, data.matches, low);
  const bootIds = new Set(data.boots.map(([id]) => id));
  const items = visibleItems(data.items, bootIds, { matches: data.matches, meanPct, low });
  const { phases, situational } = phasesOf(items, low);
  const set = heroAbilities(heroId);
  const abilities = new Set(set?.abilities ?? []);
  return {
    matches: data.matches,
    wins: data.wins,
    low,
    starting: startingItems(data.starting, data.matches, low),
    phases,
    situational,
    boots,
    talents: talentLevels(data, heroId, meanPct, low),
    maxOrder: abilityOrder(data.maxLevel, abilities, data.matches),
    firstPoint: abilityOrder(data.firstLevel, abilities, data.matches),
  };
}
