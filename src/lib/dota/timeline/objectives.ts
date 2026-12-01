// Os eventos da partida no tempo: prédios, Roshan, Aegis, Atormentador, primeiro sangue, as lutas com o ponto de
// cada morte e a vida de cada ward (de quando foi plantada até sair do mapa).

import { initialBuildings, parseBuildingKey } from "./map";
import { isRecord, numberOr, records, text, timeOf, type Raw } from "./read";
import type { BuildingLife, DeathStop, FightDeath, FightView, MapPoint, ObjectiveMark, Team, WardLife } from "./types";

// Quanto cada ward dura sem ser destruída (items.txt do jogo): observadora 6 min, sentinela 7 min.
const WARD_LIFE = { obs: 360, sen: 420 };

const teamOfCode = (code: unknown): Team | null => (code === 2 ? "radiant" : code === 3 ? "dire" : null);

export interface MatchIndex {
  /** player_slot do OpenDota (0 a 4 e 128 a 132) → índice do jogador. */
  slots: Map<number, number>;
  /** "npc_dota_hero_tinker" → índice do jogador. */
  units: Map<string, number>;
  teams: Team[];
}

function playerOf(entry: Raw, index: MatchIndex): number | null {
  const slot = numberOr(entry.player_slot, null);
  return slot === null ? null : index.slots.get(slot) ?? null;
}

function objectiveMark(entry: Raw, index: MatchIndex): ObjectiveMark | null {
  const t = timeOf(entry);
  if (t === null) return null;
  const player = playerOf(entry, index);
  const base = { t, player, buildingId: null };
  switch (entry.type) {
    case "CHAT_MESSAGE_ROSHAN_KILL":
      return { ...base, kind: "roshan", team: teamOfCode(entry.team) };
    case "CHAT_MESSAGE_AEGIS":
    case "CHAT_MESSAGE_AEGIS_STOLEN":
      return { ...base, kind: "aegis", team: player === null ? null : index.teams[player] ?? null };
    case "CHAT_MESSAGE_MINIBOSS_KILL":
      return { ...base, kind: "tormentor", team: teamOfCode(entry.team) };
    case "CHAT_MESSAGE_FIRSTBLOOD":
      return { ...base, kind: "firstblood", team: player === null ? null : index.teams[player] ?? null };
    default:
      return null;
  }
}

/** Os prédios com o segundo em que caíram, e a marca de cada queda (o time que derrubou). */
export function buildingsAndObjectives(raw: unknown, index: MatchIndex): { buildings: BuildingLife[]; objectives: ObjectiveMark[] } {
  const buildings = initialBuildings();
  const objectives: ObjectiveMark[] = [];
  for (const entry of Array.isArray(raw) ? raw.filter(isRecord) : []) {
    const t = timeOf(entry);
    if (entry.type !== "building_kill") {
      const mark = objectiveMark(entry, index);
      if (mark) objectives.push(mark);
      continue;
    }
    const parsed = parseBuildingKey(text(entry.key) ?? "");
    const building = parsed && buildings.find((b) => b.team === parsed.team && b.key === parsed.id && b.diedAt === null);
    if (!building || t === null) continue;
    building.diedAt = t;
    const killer = index.units.get(text(entry.unit) ?? "") ?? null;
    objectives.push({ t, kind: "building", team: building.team === "radiant" ? "dire" : "radiant", player: killer, buildingId: building.id });
  }
  return { buildings, objectives: objectives.sort((a, b) => a.t - b.t) };
}

function wardEnd(placed: Raw, left: Raw[], isObs: boolean, durationSec: number, t: number): { left: number; attacker: string | null } {
  const handle = placed.ehandle;
  const match =
    left.find((l) => handle !== undefined && l.ehandle === handle) ??
    left.find((l) => l.key === placed.key && (timeOf(l) ?? -Infinity) >= t);
  const end = match ? timeOf(match) : null;
  return { left: end ?? Math.min(durationSec, t + (isObs ? WARD_LIFE.obs : WARD_LIFE.sen)), attacker: match ? text(match.attackername) : null };
}

/** A vida de cada ward: plantada, saída do mapa e quem destruiu (null quando expirou). */
export function wardLives(players: Raw[], index: MatchIndex, durationSec: number): WardLife[] {
  const out: WardLife[] = [];
  players.forEach((raw, owner) => {
    for (const isObs of [true, false]) {
      const left = records(raw, isObs ? "obs_left_log" : "sen_left_log") ?? [];
      for (const entry of records(raw, isObs ? "obs_log" : "sen_log") ?? []) {
        const t = timeOf(entry);
        const x = numberOr(entry.x, null);
        const y = numberOr(entry.y, null);
        if (t === null || x === null || y === null) continue;
        const end = wardEnd(entry, left, isObs, durationSec, t);
        const attacker = end.attacker === null ? null : index.units.get(end.attacker) ?? null;
        const team = index.teams[owner] ?? "radiant";
        // Ward que expira aparece com o próprio dono como "quem tirou".
        const killedBy = attacker !== null && index.teams[attacker] !== team ? attacker : null;
        out.push({ owner, team, isObs, pos: { x, y }, placed: t, left: end.left, killedBy });
      }
    }
  });
  return out.sort((a, b) => a.placed - b.placed);
}

/** "deaths_pos": {"147": {"103": 1}} → os pontos, repetidos pela contagem. */
function deathPoints(value: unknown): MapPoint[] {
  if (!isRecord(value)) return [];
  return Object.entries(value).flatMap(([x, ys]) =>
    isRecord(ys) ? Object.entries(ys).flatMap(([y, n]) => Array.from({ length: Math.max(0, Number(n) || 0) }, () => ({ x: Number(x), y: Number(y) }))) : [],
  );
}

function center(points: MapPoint[]): MapPoint | null {
  if (points.length === 0) return null;
  const sum = points.reduce((acc, q) => ({ x: acc.x + q.x, y: acc.y + q.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

/** As mortes de um jogador numa luta, com o segundo de cada uma tirado das mortes dele (marca o ponto nelas). */
function fightDeaths(points: MapPoint[], victim: number, start: number, end: number, deaths: DeathStop[]): FightDeath[] {
  const mine = deaths.filter((d) => d.victim === victim && d.t >= start - 2 && d.t <= end + 2 && d.pos === null);
  return points.map((pos, k) => {
    const death = mine[k];
    if (death) death.pos = pos;
    return { victim, t: death?.t ?? start, pos };
  });
}

export function fights(raw: unknown, deaths: DeathStop[], teams: Team[]): FightView[] {
  return (Array.isArray(raw) ? raw.filter(isRecord) : []).flatMap((fight) => {
    const start = numberOr(fight.start, null);
    const end = numberOr(fight.end, null);
    if (start === null || end === null) return [];
    const players = Array.isArray(fight.players) ? fight.players : [];
    let swing = 0;
    const all = players.flatMap((pl, victim) => {
      if (!isRecord(pl)) return [];
      swing += (teams[victim] === "radiant" ? 1 : -1) * (numberOr(pl.gold_delta, 0) ?? 0);
      return fightDeaths(deathPoints(pl.deaths_pos), victim, start, end, deaths);
    });
    const count = (team: Team) => all.filter((d) => teams[d.victim] === team).length;
    return [{ start, end, deaths: all.sort((a, b) => a.t - b.t), radiantDeaths: count("radiant"), direDeaths: count("dire"), goldSwing: swing, center: center(all.map((d) => d.pos)) }];
  });
}
