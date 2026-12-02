// As séries por minuto de cada jogador e do time, e a leitura delas num segundo qualquer (entre dois minutos, a
// reta que liga os pontos, a mesma que o gráfico desenha).

import { numbers, numberOr, type Raw } from "./read";
import type { MetricId, SeriesKey, Team } from "./types";

// Campo do OpenDota de cada série (a análise do replay traz todos; a versão antiga não traz patrimônio, dano e cura).
const SERIES_FIELD: Record<SeriesKey, string> = {
  networth: "networth_t",
  gold: "gold_t",
  xp: "xp_t",
  lh: "lh_t",
  damage: "hero_damage_t",
  healing: "hero_healing_t",
};

// A vantagem de XP mora dentro de Vantagem, junto com a de ouro, e o XP por jogador deu lugar ao Nível do STRATZ
// (pedidos do PPA, 01/12/2026).
const METRIC_ORDER: (Exclude<SeriesKey, "xp"> | "advantage")[] = ["networth", "gold", "lh", "damage", "healing", "advantage"];

export interface SourceSeries {
  team: Team;
  raw: Raw;
}

/** Quantos minutos as séries cobrem: o maior vetor de ouro entre os jogadores. */
export function minuteCount(players: SourceSeries[]): number {
  return Math.max(0, ...players.map((p) => numbers(p.raw, "gold_t")?.length ?? 0));
}

/** As séries que os 10 jogadores têm, cortadas no mesmo comprimento. */
export function playerSeries(players: SourceSeries[], minutes: number): Partial<Record<SeriesKey, number[][]>> {
  const out: Partial<Record<SeriesKey, number[][]>> = {};
  if (minutes < 2 || players.length === 0) return out;
  for (const key of Object.keys(SERIES_FIELD) as SeriesKey[]) {
    const rows = players.map((p) => numbers(p.raw, SERIES_FIELD[key]));
    if (rows.some((r) => r === null || r.length < 2)) continue;
    // Quem desconectou para de ganhar ponto: repete o último valor até o fim.
    out[key] = rows.map((r) => Array.from({ length: minutes }, (_, i) => r?.[Math.min(i, r.length - 1)] ?? 0));
  }
  // Cura que ninguém fez não vira subpágina vazia.
  if (out.healing && out.healing.every((r) => r.every((v) => v === 0))) delete out.healing;
  return out;
}

/** Iluminados menos Temidos, minuto a minuto. */
export function teamDiff(rows: number[][] | undefined, teams: Team[]): number[] | null {
  if (!rows || rows.length === 0) return null;
  const minutes = rows[0]?.length ?? 0;
  return Array.from({ length: minutes }, (_, i) =>
    rows.reduce((sum, r, p) => sum + (teams[p] === "radiant" ? 1 : -1) * (r[i] ?? 0), 0),
  );
}

export function availableMetrics(series: Partial<Record<SeriesKey, number[][]>>): MetricId[] {
  return METRIC_ORDER.filter((m) => {
    // Ouro quase repete o patrimônio: só aparece quando a partida não tem patrimônio (versão antiga do OpenDota).
    if (m === "gold") return Boolean(series.gold) && !series.networth;
    if (m === "advantage") return Boolean(series.networth ?? series.gold ?? series.xp);
    return Boolean(series[m]);
  });
}

/** O valor da série no segundo t: a reta entre os dois minutos vizinhos. */
export function valueAt(values: readonly number[], t: number): number {
  if (values.length === 0) return 0;
  const pos = Math.max(0, t) / 60;
  const i = Math.floor(pos);
  if (i >= values.length - 1) return values[values.length - 1] ?? 0;
  const a = values[i] ?? 0;
  const b = values[i + 1] ?? a;
  return a + (b - a) * (pos - i);
}

/** O ritmo de ouro (por segundo) nos até 3 minutos antes do segundo t. */
export function goldRateBefore(gold: readonly number[], t: number): number | null {
  if (gold.length < 2) return null;
  const end = Math.min(Math.floor(Math.max(0, t) / 60), gold.length - 1);
  const start = Math.max(0, end - 3);
  if (end === start) return ((gold[1] ?? 0) - (gold[0] ?? 0)) / 60;
  return ((gold[end] ?? 0) - (gold[start] ?? 0)) / ((end - start) * 60);
}

interface LanePlayer {
  team: Team;
  lane: number | null;
  goldAt10: number;
}

/** O adversário direto: o inimigo da mesma rota com mais ouro aos 10 minutos (o núcleo que ele enfrentou). */
export function laneOpponents(players: LanePlayer[]): (number | null)[] {
  return players.map((me) => {
    if (me.lane === null) return null;
    let best: number | null = null;
    players.forEach((other, i) => {
      if (other.team === me.team || other.lane !== me.lane) return;
      if (best === null || other.goldAt10 > (players[best]?.goldAt10 ?? 0)) best = i;
    });
    return best;
  });
}

export function laneOf(raw: Raw): number | null {
  const lane = numberOr(raw.lane, null);
  return lane !== null && lane >= 1 && lane <= 3 ? lane : null;
}
