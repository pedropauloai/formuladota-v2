// A linha do tempo com a reprodução do STRATZ: o jogador de cada um (pelo herói), as subpáginas que ela abre (Nível
// e Chance de vitória) e o valor de cada subpágina por jogador no segundo do cursor.

import { rankingAt, seriesValueAt, type RankRow } from "./instant";
import { levelAt } from "./positions";
import type { ReplayView } from "./replay";
import { valueAt } from "./series";
import type { MetricId, ReplayData, TimelineData } from "./types";

/** Junta a reprodução aos jogadores da linha do tempo pelo herói (o mesmo nas duas fontes). */
export function replayData(data: TimelineData, view: ReplayView): ReplayData {
  const byHero = new Map(view.players.map((p) => [p.heroId, p]));
  const players = data.players.map((p) => byHero.get(p.heroId) ?? null);
  return {
    players,
    positions: players.every((p) => p !== null && p.t.length > 0),
    levels: players.every((p) => (p?.levels?.length ?? 0) > 0),
    winRates: view.winRates,
  };
}

/** As subpáginas na ordem dos botões: Nível logo depois do Patrimônio (onde era o XP), Chance depois da Vantagem. */
export function metricsWithReplay(metrics: readonly MetricId[], replay: ReplayData | null | undefined): MetricId[] {
  const out: MetricId[] = [];
  for (const m of metrics) {
    out.push(m);
    if ((m === "networth" || m === "gold") && replay?.levels && !out.includes("level")) out.push("level");
    if (m === "advantage" && replay?.winRates) out.push("chance");
  }
  return out;
}

/** O nível do jogador no segundo t; null sem a reprodução. */
export function levelOf(data: TimelineData, player: number, t: number): number | null {
  return levelAt(data.replay?.players[player]?.levels ?? null, t);
}

/** Os segundos em que o jogador subiu de nível (do 2 em diante). */
export function levelUps(data: TimelineData, player: number): number[] {
  return (data.replay?.players[player]?.levels ?? []).filter((t) => t > 0);
}

/** A corrida da subpágina no segundo t: a do nível quando a subpágina é Nível, senão a da série; vazia nas do time. */
export function metricRanking(data: TimelineData, metric: MetricId, t: number): RankRow[] {
  if (metric === "advantage" || metric === "chance") return [];
  if (metric !== "level") return rankingAt(data, metric, t);
  const rows = data.players
    .map((p) => ({ index: p.index, value: levelOf(data, p.index, t) ?? 0 }))
    .sort((a, b) => b.value - a.value || a.index - b.index);
  return rows.map((r, i) => ({ index: r.index, value: r.value, rank: i + 1, gapAhead: i === 0 ? null : (rows[i - 1]?.value ?? r.value) - r.value }));
}

/** O valor da subpágina do jogador no segundo t (o ponto no cursor). */
export function playerValueAt(data: TimelineData, metric: MetricId, player: number, t: number): number {
  if (metric === "level") return levelOf(data, player, t) ?? 0;
  if (metric === "advantage" || metric === "chance") return 0;
  return seriesValueAt(data, metric, player, t) ?? 0;
}

/** A chance de vitória dos Iluminados no segundo t (0 a 1), a reta entre os minutos; null sem o dado. */
export function chanceAt(data: TimelineData, t: number): number | null {
  const rates = data.replay?.winRates;
  return rates && rates.length > 0 ? valueAt(rates, t) : null;
}
