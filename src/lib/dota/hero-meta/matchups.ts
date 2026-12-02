// Confrontos da ficha: Difícil contra, Fácil contra e Bom com. A vantagem é a vitória ajustada contra (ou com) o
// outro herói menos a vitória média do herói nesses confrontos, com a mesma média de 300 partidas do /meta; só
// entra o par com amostra (150 partidas em Divino e Imortal, 500 nas outras faixas). Lógica pura.

import { adjustedWinRate } from "../meta/scoring";
import type { BuildPair } from "./faixas";
import { matchupMinimum } from "./sample";
import type { BuildWeekData, MatchupWeekData } from "./stratz-build";

/** Rota contra o oponente só com 50 rotas ou mais. */
const LANE_MIN = 50;
const ROWS = 8;

export interface LaneShare {
  matches: number;
  win: number;
  draw: number;
  loss: number;
}

export interface MatchupRow {
  heroId: number;
  matches: number;
  /** Vitória ajustada contra (ou com) o outro herói. */
  winRate: number;
  /** Em pontos, contra a vitória média do herói nesses confrontos. */
  advantage: number;
  lane: LaneShare | null;
}

export interface HeroMatchups {
  minimum: number;
  hard: MatchupRow[];
  easy: MatchupRow[];
  with: MatchupRow[];
}

function sumRows(weeks: Array<MatchupWeekData["vs"]>): MatchupWeekData["vs"] {
  const acc = new Map<number, [number, number, number, number]>();
  for (const rows of weeks) {
    for (const [heroId, n, w, synergy] of rows) {
      const cur = acc.get(heroId) ?? [heroId, 0, 0, 0];
      // A vantagem da STRATZ não soma: guarda a média ponderada pelas partidas.
      cur[3] = (cur[3] * cur[1] + synergy * n) / (cur[1] + n || 1);
      cur[1] += n;
      cur[2] += w;
      acc.set(heroId, cur);
    }
  }
  return [...acc.values()];
}

export function sumMatchupWeeks(weeks: MatchupWeekData[]): MatchupWeekData | null {
  if (weeks.length === 0) return null;
  return { v: 1, vs: sumRows(weeks.map((w) => w.vs)), with: sumRows(weeks.map((w) => w.with)) };
}

function laneShares(lane: BuildWeekData["lane"] | null): Map<number, LaneShare> {
  const out = new Map<number, LaneShare>();
  // A contagem de rotas da STRATZ inclui rota sem resultado: a fração é sobre as que têm resultado.
  for (const [heroId, , win, draw, loss] of lane ?? []) {
    const n = win + draw + loss;
    if (n >= LANE_MIN) out.set(heroId, { matches: n, win: win / n, draw: draw / n, loss: loss / n });
  }
  return out;
}

function rowsOf(rows: MatchupWeekData["vs"], minimum: number, lanes: Map<number, LaneShare>): MatchupRow[] {
  const n = rows.reduce((s, r) => s + r[1], 0);
  const w = rows.reduce((s, r) => s + r[2], 0);
  const mean = n > 0 ? (w / n) * 100 : 50;
  return rows
    .filter(([, matches]) => matches >= minimum)
    .map(([heroId, matches, wins]) => {
      const winRate = adjustedWinRate(wins, matches, mean);
      return { heroId, matches, winRate, advantage: winRate - mean, lane: lanes.get(heroId) ?? null };
    });
}

/** Os confrontos da janela; `lane` é a rota da função escolhida contra cada oponente. */
export function assembleMatchups(data: MatchupWeekData, lane: BuildWeekData["lane"] | null, pair: BuildPair): HeroMatchups {
  const minimum = matchupMinimum(pair);
  const lanes = laneShares(lane);
  const vs = rowsOf(data.vs, minimum, lanes);
  return {
    minimum,
    hard: vs.filter((r) => r.advantage < 0).sort((a, b) => a.advantage - b.advantage).slice(0, ROWS),
    easy: vs.filter((r) => r.advantage > 0).sort((a, b) => b.advantage - a.advantage).slice(0, ROWS),
    with: rowsOf(data.with, minimum, new Map()).filter((r) => r.advantage > 0).sort((a, b) => b.advantage - a.advantage).slice(0, ROWS),
  };
}
