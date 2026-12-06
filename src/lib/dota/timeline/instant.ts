// O estado da partida num segundo: placar (KDA, patrimônio, itens), quem está morto, o minimapa (wards vivas,
// prédios de pé, Roshan, a luta e as mortes recentes) e a posição de cada um na corrida. Roda no navegador a cada
// movimento do cursor, então nada aqui lê catálogo nem servidor.

import { roshanPosAt } from "./map";
import { valueAt } from "./series";
import type { BuildingLife, FightDeath, FightView, ItemMark, MapPoint, MetricId, SeriesKey, Team, TimelineData, WardLife } from "./types";

// O Roshan volta entre 8 e 11 minutos depois de morrer; a Aegis dura 5 minutos.
const ROSHAN_RESPAWN_MIN = 480;
const ROSHAN_RESPAWN_MAX = 660;
const AEGIS_LIFE = 300;
const INSTANT_ITEMS = 6;

/** O último segundo da linha do tempo: o fim da partida ou o último ponto das séries, o que vier depois. */
export function endOf(data: TimelineData): number {
  return Math.max(data.durationSec, (data.minutes - 1) * 60);
}

/** O primeiro segundo da linha do tempo: o começo do pré-jogo quando a reprodução o cobre (o .detl começa
 *  ~90 s antes do 0:00, na fonte), senão 0. Em segundos inteiros, para o slider andar de 1 em 1. */
export function startOf(data: TimelineData): number {
  const firsts = (data.replay?.players ?? []).flatMap((p) => (p && p.t.length > 0 ? [p.t[0] ?? 0] : []));
  return firsts.length > 0 ? Math.min(0, ...firsts.map((t) => Math.floor(t))) : 0;
}

/** 754 → "12:34"; negativo no pré-jogo. */
export function clock(seconds: number): string {
  const s = Math.abs(Math.round(seconds));
  return `${seconds < 0 ? "-" : ""}${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Quantos segundos da lista (em ordem) já passaram em t. */
export function countUntil(times: readonly number[], t: number): number {
  let lo = 0;
  let hi = times.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((times[mid] ?? Infinity) <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** A série de patrimônio, ou a de ouro ganho quando a partida não tem patrimônio por minuto. */
export function worthKey(data: TimelineData): SeriesKey {
  return data.series.networth ? "networth" : "gold";
}

export function seriesValueAt(data: TimelineData, key: SeriesKey, player: number, t: number): number | null {
  const row = data.series[key]?.[player];
  return row ? Math.round(valueAt(row, t)) : null;
}

/** A linha da vantagem de ouro: pelo patrimônio quando a partida tem, senão pelo ouro ganho. */
export function goldAdvantageRow(data: TimelineData): number[] {
  return data.advantage.networth ?? data.advantage.gold;
}

/** As duas vantagens dos Iluminados no segundo t (negativa: Temidos na frente); null quando a linha não veio. */
export function advantageAt(data: TimelineData, t: number): { gold: number | null; xp: number | null } {
  const at = (row: number[]) => (row.length > 0 ? Math.round(valueAt(row, t)) : null);
  return { gold: at(goldAdvantageRow(data)), xp: at(data.advantage.xp) };
}

/** As subpáginas do time (uma linha só, sem a de cada jogador): a vantagem e a chance de vitória. */
export function isTeamMetric(metric: MetricId): metric is "advantage" | "chance" {
  return metric === "advantage" || metric === "chance";
}

export interface PlayerInstant {
  index: number;
  kills: number;
  deaths: number;
  assists: number | null;
  worth: number;
  lh: number | null;
  /** Segundos até renascer; null quando está vivo (ou quando a partida não diz). */
  respawnIn: number | null;
  items: ItemMark[];
  neutral: ItemMark | null;
}

/** Os itens do instante: as compras que contam até t e ainda no inventário, a mais nova de cada família. */
export function itemsAt(purchases: readonly ItemMark[], player: number, t: number): ItemMark[] {
  const owned = new Map<string, ItemMark>();
  for (const mark of purchases) {
    if (mark.t > t) break;
    if (mark.player !== player) continue;
    owned.delete(mark.family);
    if (mark.until === null || mark.until > t) owned.set(mark.family, mark);
  }
  return [...owned.values()].slice(-INSTANT_ITEMS);
}

function respawnIn(data: TimelineData, player: number, t: number): number | null {
  const death = data.deaths.find((d) => d.victim === player && d.timeDead !== null && d.t <= t && t < d.t + d.timeDead);
  return death && death.timeDead !== null ? Math.ceil(death.t + death.timeDead - t) : null;
}

export function playerAt(data: TimelineData, player: number, t: number): PlayerInstant {
  const assists = data.assists[player];
  const neutral = data.neutrals.filter((n) => n.player === player && n.t <= t).at(-1) ?? null;
  return {
    index: player,
    kills: countUntil(data.kills[player] ?? [], t),
    deaths: data.deaths.filter((d) => d.victim === player && d.t <= t).length,
    assists: assists ? countUntil(assists, t) : null,
    worth: seriesValueAt(data, worthKey(data), player, t) ?? 0,
    lh: seriesValueAt(data, "lh", player, t),
    respawnIn: respawnIn(data, player, t),
    items: itemsAt(data.purchases, player, t),
    neutral,
  };
}

export function boardAt(data: TimelineData, t: number): PlayerInstant[] {
  return data.players.map((p) => playerAt(data, p.index, t));
}

export interface RankRow {
  index: number;
  value: number;
  /** 1 é quem lidera. */
  rank: number;
  /** Quanto falta para o da frente; null para o líder. */
  gapAhead: number | null;
}

/** A corrida no segundo t: todos ordenados pela série, com a distância para o da frente. */
export function rankingAt(data: TimelineData, key: SeriesKey, t: number): RankRow[] {
  const rows = data.players
    .map((p) => ({ index: p.index, value: seriesValueAt(data, key, p.index, t) ?? 0 }))
    .sort((a, b) => b.value - a.value || a.index - b.index);
  return rows.map((r, i) => ({ ...r, rank: i + 1, gapAhead: i === 0 ? null : (rows[i - 1]?.value ?? r.value) - r.value }));
}

export function wardsAt(data: TimelineData, t: number): WardLife[] {
  return data.wards.filter((w) => w.placed <= t && t < w.left);
}

export function buildingsAt(data: TimelineData, t: number): { standing: BuildingLife[]; fallen: BuildingLife[] } {
  const standing: BuildingLife[] = [];
  const fallen: BuildingLife[] = [];
  for (const b of data.buildings) (b.diedAt !== null && b.diedAt <= t ? fallen : standing).push(b);
  return { standing, fallen };
}

export interface RoshanInstant {
  state: "alive" | "dead" | "maybe";
  killedAt: number | null;
  killedBy: Team | null;
  /** Onde ele está (só no patch medido). */
  pos: MapPoint | null;
  aegis: { player: number; since: number } | null;
}

function aegisAt(data: TimelineData, t: number): RoshanInstant["aegis"] {
  const pick = data.objectives.filter((o) => o.kind === "aegis" && o.t <= t && o.player !== null).at(-1);
  if (!pick || pick.player === null || t - pick.t >= AEGIS_LIFE) return null;
  const holder = pick.player;
  const usedUp = data.deaths.some((d) => d.victim === holder && d.t > pick.t && d.t <= t);
  return usedUp ? null : { player: holder, since: pick.t };
}

export function roshanAt(data: TimelineData, t: number): RoshanInstant {
  const kill = data.objectives.filter((o) => o.kind === "roshan" && o.t <= t).at(-1) ?? null;
  const since = kill ? t - kill.t : Infinity;
  const state = since < ROSHAN_RESPAWN_MIN ? "dead" : since < ROSHAN_RESPAWN_MAX ? "maybe" : "alive";
  return {
    state,
    killedAt: kill?.t ?? null,
    killedBy: kill?.team ?? null,
    pos: data.roshanPits ? roshanPosAt(t) : null,
    aegis: aegisAt(data, t),
  };
}

/** A luta que está acontecendo no segundo t. */
export function fightAt(data: TimelineData, t: number): FightView | null {
  return data.fights.find((f) => f.start <= t && t <= f.end) ?? null;
}

/** As mortes com ponto no mapa nos últimos segundos antes de t. */
export function recentDeaths(data: TimelineData, t: number, windowSec = 30): FightDeath[] {
  return data.fights.flatMap((f) => f.deaths).filter((d) => d.t <= t && t - d.t <= windowSec);
}
