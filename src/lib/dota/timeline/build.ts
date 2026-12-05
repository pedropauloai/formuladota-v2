// Monta a linha do tempo da partida a partir do JSON do OpenDota: o da partida com a galera (party_match_raw) ou
// o de cada jogador de uma partida do site (match_players.raw_opendota + match_details). Puro: o teste confere com
// a partida 9112676726 analisada.

import { getHeroById } from "@/lib/queries/heroes";
import { funcaoDe, posicaoDe } from "@/lib/analise/resumo";
import { colorFor } from "@/lib/dota/match-series";
import { minimapFor, type MinimapImage } from "@/lib/dota/match-vision";
import { OLDGROWTH_742 } from "./backdrop-2d";
import { assistTimes, buybacks, deathStops, killTimes, neutrals, purchases, runes } from "./events";
import { ROSHAN_PITS_FROM_PATCH } from "./map";
import { buildingsAndObjectives, fights, wardLives, type MatchIndex } from "./objectives";
import { isRecord, numberOr, type Raw } from "./read";
import { availableMetrics, laneOf, laneOpponents, minuteCount, playerSeries, teamDiff } from "./series";
import type { Team, TimelineData, TimelinePlayer } from "./types";

export interface TimelineSource {
  matchId: string;
  durationSec: number | null;
  patch: number | null;
  /** O objeto de cada jogador no OpenDota, em qualquer ordem (a ordem sai do player_slot). */
  players: Raw[];
  objectives: unknown;
  teamfights: unknown;
  /** O nome de cada jogador como o placar mostra, pela chave de nameKey. */
  names: ReadonlyMap<string, string>;
}

const slotOf = (raw: Raw): number => numberOr(raw.player_slot, 0) ?? 0;
const teamOf = (raw: Raw): Team => (slotOf(raw) < 128 ? "radiant" : "dire");

/** A chave do nome: o time e a posição no time (0 a 4), como o placar guarda. */
export function nameKey(team: Team, teamSlot: number): string {
  return `${team}-${teamSlot}`;
}

/** O nome de cada jogador como o placar mostra (o nick do site antes do da Steam), pela posição no time. */
export function namesFromPlayers(players: readonly { team: Team; slot: number; name: string }[]): Map<string, string> {
  return new Map(players.map((p) => [nameKey(p.team, p.slot), p.name]));
}

function matchIndex(players: Raw[], teams: Team[]): MatchIndex {
  const slots = new Map<number, number>();
  const units = new Map<string, number>();
  players.forEach((raw, i) => {
    slots.set(slotOf(raw), i);
    const hero = getHeroById(numberOr(raw.hero_id, 0) ?? 0);
    if (hero) units.set(`npc_dota_hero_${hero.slug}`, i);
  });
  return { slots, units, teams };
}

function timelinePlayers(players: Raw[], teams: Team[], gold: number[][] | undefined, names: ReadonlyMap<string, string>): TimelinePlayer[] {
  const at10 = (i: number) => gold?.[i]?.[Math.min(10, (gold[i]?.length ?? 1) - 1)] ?? 0;
  const opponents = laneOpponents(players.map((raw, i) => ({ team: teams[i] ?? "radiant", lane: laneOf(raw), goldAt10: at10(i) })));
  return players.map((raw, index) => {
    const team = teams[index] ?? "radiant";
    const teamSlot = team === "radiant" ? slotOf(raw) : slotOf(raw) - 128;
    const heroId = numberOr(raw.hero_id, 0) ?? 0;
    const hero = getHeroById(heroId);
    const position = posicaoDe(players, index);
    return {
      index, team, heroId,
      heroName: hero?.name_pt ?? `Herói ${heroId}`,
      heroIcon: hero?.image_icon ?? null,
      heroPortrait: hero?.image_full ?? null,
      name: names.get(nameKey(team, teamSlot)) ?? (typeof raw.personaname === "string" ? raw.personaname : hero?.name_pt ?? ""),
      color: colorFor(team, teamSlot),
      laneOpponent: opponents[index] ?? null,
      position,
      role: funcaoDe(position),
    };
  });
}

/** A imagem do minimapa: no 7.42, a arte Oldgrowth com o retângulo do mundo; antes, a do jogo. */
function minimapComArte(patch: number | null): MinimapImage {
  const base = minimapFor(patch);
  if (patch === null || patch < 61) return base;
  return {
    ...base,
    src: OLDGROWTH_742.src,
    world: { x0: OLDGROWTH_742.x0, y0: OLDGROWTH_742.y0, w: OLDGROWTH_742.w, h: OLDGROWTH_742.h },
  };
}

/** A linha do tempo; null quando a partida não tem a análise do replay (sem série por minuto). */
export function buildTimeline(source: TimelineSource): TimelineData | null {
  const players = [...source.players].sort((a, b) => slotOf(a) - slotOf(b));
  const teams = players.map(teamOf);
  const minutes = minuteCount(players.map((raw, i) => ({ raw, team: teams[i] ?? "radiant" })));
  if (players.length < 2 || minutes < 2) return null;
  const series = playerSeries(players.map((raw, i) => ({ raw, team: teams[i] ?? "radiant" })), minutes);
  const durationSec = source.durationSec ?? (minutes - 1) * 60;
  const index = matchIndex(players, teams);
  const eventPlayers = players.map((raw, i) => ({ raw, gold: series.gold?.[i] ?? [] }));
  const { deaths, complete } = deathStops(eventPlayers, index.units, durationSec);
  const { buildings, objectives } = buildingsAndObjectives(source.objectives, index);
  // As lutas também marcam nas mortes o ponto do mapa onde cada uma aconteceu.
  const fightList = fights(source.teamfights, deaths, teams);
  return {
    matchId: source.matchId,
    durationSec,
    minutes,
    players: timelinePlayers(players, teams, series.gold, source.names),
    series,
    advantage: { gold: teamDiff(series.gold, teams) ?? [], xp: teamDiff(series.xp, teams) ?? [], networth: teamDiff(series.networth, teams) },
    metrics: availableMetrics(series),
    fights: fightList,
    deaths,
    kills: killTimes(eventPlayers),
    assists: assistTimes(eventPlayers),
    buybacks: buybacks(eventPlayers),
    runes: runes(eventPlayers),
    purchases: purchases(eventPlayers),
    neutrals: neutrals(eventPlayers),
    wards: wardLives(players, index, durationSec),
    buildings,
    objectives,
    roshanPits: source.patch !== null && source.patch >= ROSHAN_PITS_FROM_PATCH,
    minimap: minimapComArte(source.patch),
    deathsComplete: complete,
  };
}

/** A fonte a partir do JSON inteiro de uma partida (party_match_raw). */
export function sourceFromMatch(match: Raw, names: ReadonlyMap<string, string>): TimelineSource {
  return {
    matchId: String(numberOr(match.match_id, 0) ?? ""),
    durationSec: numberOr(match.duration, null),
    patch: numberOr(match.patch, null),
    players: Array.isArray(match.players) ? match.players.filter(isRecord) : [],
    objectives: match.objectives,
    teamfights: match.teamfights,
    names,
  };
}

/** A fonte a partir das linhas de uma partida do site: o objeto de cada jogador e o nível-partida em match_details. */
export function sourceFromRows(matchId: string, rawPlayers: Raw[], details: { objectives?: unknown; teamfights?: unknown } | null, names: ReadonlyMap<string, string>): TimelineSource {
  const first = rawPlayers[0] ?? {};
  return {
    matchId,
    durationSec: numberOr(first.duration, null),
    patch: numberOr(first.patch, null),
    players: rawPlayers,
    objectives: details?.objectives,
    teamfights: details?.teamfights,
    names,
  };
}
