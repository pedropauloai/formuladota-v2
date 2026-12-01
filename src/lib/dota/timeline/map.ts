// O que é fixo no mapa: a posição de cada prédio e as duas tocas do Roshan, na célula do OpenDota (64 a 192).
// Posições lidas dos eventos de prédio e do Roshan do STRATZ na partida 9112676726 (patch 7.42, 01/12/2026).

import type { BuildingKind, BuildingLife, Lane, MapPoint, Team } from "./types";

interface BuildingSeed {
  id: string;
  kind: BuildingKind;
  tier: number | null;
  lane: Lane | null;
  melee: boolean | null;
  pos: MapPoint;
}

const p = (x: number, y: number): MapPoint => ({ x, y });

// O id é a chave do OpenDota sem o "npc_dota_" e sem o time; as duas T4 dividem a mesma chave.
const SEEDS: Record<Team, BuildingSeed[]> = {
  radiant: [
    { id: "tower1_top", kind: "tower", tier: 1, lane: "top", melee: null, pos: p(78, 142) },
    { id: "tower2_top", kind: "tower", tier: 2, lane: "top", melee: null, pos: p(76, 120) },
    { id: "tower3_top", kind: "tower", tier: 3, lane: "top", melee: null, pos: p(76, 100) },
    { id: "tower1_mid", kind: "tower", tier: 1, lane: "mid", melee: null, pos: p(118, 118) },
    { id: "tower2_mid", kind: "tower", tier: 2, lane: "mid", melee: null, pos: p(104, 106) },
    { id: "tower3_mid", kind: "tower", tier: 3, lane: "mid", melee: null, pos: p(90, 94) },
    { id: "tower1_bot", kind: "tower", tier: 1, lane: "bot", melee: null, pos: p(164, 78) },
    { id: "tower2_bot", kind: "tower", tier: 2, lane: "bot", melee: null, pos: p(124, 78) },
    { id: "tower3_bot", kind: "tower", tier: 3, lane: "bot", melee: null, pos: p(96, 80) },
    { id: "tower4", kind: "tower", tier: 4, lane: null, melee: null, pos: p(82, 90) },
    { id: "tower4", kind: "tower", tier: 4, lane: null, melee: null, pos: p(84, 86) },
    { id: "melee_rax_top", kind: "barracks", tier: null, lane: "top", melee: true, pos: p(78, 98) },
    { id: "range_rax_top", kind: "barracks", tier: null, lane: "top", melee: false, pos: p(74, 98) },
    { id: "melee_rax_mid", kind: "barracks", tier: null, lane: "mid", melee: true, pos: p(90, 92) },
    { id: "range_rax_mid", kind: "barracks", tier: null, lane: "mid", melee: false, pos: p(88, 94) },
    { id: "melee_rax_bot", kind: "barracks", tier: null, lane: "bot", melee: true, pos: p(94, 78) },
    { id: "range_rax_bot", kind: "barracks", tier: null, lane: "bot", melee: false, pos: p(94, 82) },
    { id: "fort", kind: "fort", tier: null, lane: null, melee: null, pos: p(80, 86) },
  ],
  dire: [
    { id: "tower1_top", kind: "tower", tier: 1, lane: "top", melee: null, pos: p(86, 174) },
    { id: "tower2_top", kind: "tower", tier: 2, lane: "top", melee: null, pos: p(126, 174) },
    { id: "tower3_top", kind: "tower", tier: 3, lane: "top", melee: null, pos: p(154, 172) },
    { id: "tower1_mid", kind: "tower", tier: 1, lane: "mid", melee: null, pos: p(134, 134) },
    { id: "tower2_mid", kind: "tower", tier: 2, lane: "mid", melee: null, pos: p(148, 144) },
    { id: "tower3_mid", kind: "tower", tier: 3, lane: "mid", melee: null, pos: p(160, 156) },
    { id: "tower1_bot", kind: "tower", tier: 1, lane: "bot", melee: null, pos: p(176, 110) },
    { id: "tower2_bot", kind: "tower", tier: 2, lane: "bot", melee: null, pos: p(178, 130) },
    { id: "tower3_bot", kind: "tower", tier: 3, lane: "bot", melee: null, pos: p(176, 150) },
    { id: "tower4", kind: "tower", tier: 4, lane: null, melee: null, pos: p(166, 164) },
    { id: "tower4", kind: "tower", tier: 4, lane: null, melee: null, pos: p(168, 162) },
    { id: "melee_rax_top", kind: "barracks", tier: null, lane: "top", melee: true, pos: p(158, 170) },
    { id: "range_rax_top", kind: "barracks", tier: null, lane: "top", melee: false, pos: p(158, 174) },
    { id: "melee_rax_mid", kind: "barracks", tier: null, lane: "mid", melee: true, pos: p(164, 156) },
    { id: "range_rax_mid", kind: "barracks", tier: null, lane: "mid", melee: false, pos: p(160, 160) },
    { id: "melee_rax_bot", kind: "barracks", tier: null, lane: "bot", melee: true, pos: p(178, 154) },
    { id: "range_rax_bot", kind: "barracks", tier: null, lane: "bot", melee: false, pos: p(174, 154) },
    { id: "fort", kind: "fort", tier: null, lane: null, melee: null, pos: p(170, 166) },
  ],
};

/** Os 36 prédios de pé no começo da partida. */
export function initialBuildings(): BuildingLife[] {
  return (["radiant", "dire"] as const).flatMap((team) => {
    const seen = new Map<string, number>();
    return SEEDS[team].map(({ id: key, ...rest }) => {
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      return { ...rest, key, id: n === 1 ? `${team}_${key}` : `${team}_${key}_${n}`, team, diedAt: null };
    });
  });
}

/** "npc_dota_goodguys_tower1_top" → o time dono e o id do prédio; null para o que não é prédio do mapa. */
export function parseBuildingKey(key: string): { team: Team; id: string } | null {
  const m = key.match(/^npc_dota_(goodguys|badguys)_(.+)$/);
  if (!m) return null;
  return { team: m[1] === "goodguys" ? "radiant" : "dire", id: m[2] ?? "" };
}

export const ROSHAN_PITS: Record<"top" | "bottom", MapPoint> = { top: p(102, 146), bottom: p(150, 106) };

// Medido no 7.42: o Roshan fica na toca de cima até 15:00 e troca de toca a cada 5 minutos (de 15 a 20 na de
// baixo, de 20 a 25 na de cima...), andando uns 30 segundos pelo rio entre uma e outra.
const PIT_SWITCH_START = 900;
const PIT_PERIOD = 300;
const PIT_WALK = 30;

function pitOf(t: number): "top" | "bottom" {
  if (t < PIT_SWITCH_START) return "top";
  return Math.floor((t - PIT_SWITCH_START) / PIT_PERIOD) % 2 === 0 ? "bottom" : "top";
}

/** Onde o Roshan está no segundo t, com a caminhada entre as tocas. */
export function roshanPosAt(t: number): MapPoint {
  const to = ROSHAN_PITS[pitOf(t)];
  if (t < PIT_SWITCH_START) return to;
  const since = (t - PIT_SWITCH_START) % PIT_PERIOD;
  if (since >= PIT_WALK) return to;
  const from = ROSHAN_PITS[pitOf(t - PIT_WALK)];
  const k = since / PIT_WALK;
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
}

/** O patch 61 (7.42) é o medido; nos anteriores a toca do Roshan não aparece no mapa. */
export const ROSHAN_PITS_FROM_PATCH = 61;
