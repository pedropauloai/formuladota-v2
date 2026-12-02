// As regras de amostra da ficha do herói: abaixo do corte, a taxa de vitória não aparece; acima, aparece sempre
// ajustada (a mesma média bayesiana de 300 partidas do /meta, puxada para a vitória do próprio herói). Lógica pura.

import { adjustedWinRate } from "../meta/scoring";
import type { BuildPair } from "./faixas";

/** Vitória de item, talento ou herói só com 100 partidas ou mais. Abaixo disso a ficha mostra só a maioria. */
export const MIN_WIN_SAMPLE = 100;
/** Confronto: em Divino e Imortal a amostra por par é menor; nas outras faixas a STRATZ tem muito mais partidas. */
export const MIN_MATCHUP_DI = 150;
export const MIN_MATCHUP_OTHER = 500;
/** Partidas recentes do topo: com menos que isso o bloco some. */
export const MIN_RECENT_MATCHES = 3;

/** A vitória ajustada, ou null quando a amostra não basta. `meanPct` é a vitória do herói na janela. */
export function shownWinRate(wins: number, matches: number, meanPct: number): number | null {
  return matches >= MIN_WIN_SAMPLE ? adjustedWinRate(wins, matches, meanPct) : null;
}

export function matchupMinimum(pair: BuildPair): number {
  return pair === "di" ? MIN_MATCHUP_DI : MIN_MATCHUP_OTHER;
}

/** Mediana ponderada (a menor das duas do meio): `values` em ordem crescente, `weights` alinhado. */
export function weightedMedian(values: number[], weights: number[]): number | null {
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return null;
  let acc = 0;
  for (let i = 0; i < values.length; i++) {
    acc += weights[i] ?? 0;
    if (acc >= total / 2) return values[i] ?? null;
  }
  return values[values.length - 1] ?? null;
}
