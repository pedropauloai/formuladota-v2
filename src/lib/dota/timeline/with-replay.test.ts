import { sameDetlRoster } from "./replay-detl";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTimeline, nameKey, sourceFromMatch } from "./build";
import type { Raw } from "./read";
import { REPLAY_VIEW_VERSION, type ReplayView } from "./replay";
import type { TimelineData } from "./types";
import { chanceAt, combineReplay, levelOf, metricRanking, metricsWithReplay, playerValueAt, replayData, withReplaySources } from "./with-replay";

const MATCH = JSON.parse(
  readFileSync(new URL("../__fixtures__/opendota-9112676726-analisada.json", import.meta.url), "utf8"),
) as Raw;
const BASE = buildTimeline(sourceFromMatch(MATCH, new Map([[nameKey("radiant", 0), "PPA"]]))) as TimelineData;

// O segundo de cada nível dos 10 heróis da 9112676726, como o STRATZ manda em stats.level (consulta de 01/12/2026),
// na ordem dos slots: o tamanho de cada lista é o nível final, o mesmo do OpenDota para os 10.
const LEVELS: [slot: number, heroId: number, times: number[]][] = [
  [0, 34, [-89, 85, 191, 312, 453, 594, 735, 895, 1043, 1125, 1269, 1361, 1432, 1573, 1671, 1687, 1716, 1799, 1869, 1879, 1923, 1975, 1995, 2138, 2218, 2538, 2705, 2868, 3088]],
  [1, 131, [-89, 92, 135, 210, 337, 534, 659, 783, 1177, 1297, 1479, 1663, 1687, 1895, 2080, 2096, 2119, 2361, 2362, 2488, 2720, 2977, 3051, 3146]],
  [2, 48, [-89, 85, 126, 206, 336, 424, 542, 623, 663, 750, 849, 984, 1018, 1073, 1131, 1242, 1297, 1392, 1630, 1687, 1937, 1987, 2231, 2339, 2362, 2482, 3050]],
  [3, 56, [-89, 70, 93, 150, 250, 348, 443, 562, 681, 837, 1004, 1018, 1184, 1305, 1663, 1687, 1860, 1924, 1975, 2091, 2224, 2447, 2720, 2750, 3067]],
  [4, 88, [-89, 85, 179, 317, 537, 783, 885, 1061, 1269, 1297, 1573, 1750, 1874, 1975, 2091, 2134, 2361, 2362, 2482, 2546, 2607, 2879]],
  [128, 27, [-89, 88, 175, 295, 506, 642, 852, 963, 1120, 1165, 1364, 1425, 1466, 1539, 1769, 1829, 1981, 2046, 2094, 2273, 2292, 2597, 2666, 2739, 2875, 3121]],
  [129, 9, [-89, 47, 103, 179, 246, 328, 429, 542, 680, 813, 931, 1078, 1191, 1425, 1521, 1662, 1816, 2000, 2046, 2094, 2286, 2475, 2581, 2666, 2739, 2818, 3017, 3229]],
  [130, 77, [-89, 88, 175, 273, 459, 526, 674, 776, 850, 894, 894, 1023, 1023, 1120, 1185, 1294, 1417, 1493, 1560, 1782, 1840, 2204, 2290, 2428, 2583, 2713, 3015, 3181, 3229]],
  [131, 29, [-89, 97, 202, 312, 405, 482, 636, 857, 991, 1087, 1172, 1275, 1417, 1466, 1532, 1649, 1730, 1829, 1877, 2205, 2283, 2460, 2581, 2583, 2666, 2818, 3015, 3181]],
  [132, 64, [-89, 131, 250, 435, 639, 882, 996, 1149, 1221, 1362, 1425, 1466, 1543, 1726, 1954, 2046, 2106, 2273, 2292, 2597, 2713, 2739, 2961, 3038, 3181]],
];

// Os registros de posição chegam em ordem diferente da do placar, e o herói casa as duas fontes.
const VIEW: ReplayView = {
  version: REPLAY_VIEW_VERSION,
  players: [...LEVELS].reverse().map(([slot, heroId, levels]) => ({ slot, heroId, t: [0], x: [70], y: [80], dead: [], levels })),
  winRates: [0.46, 0.42, 0.59, 0.65],
};
const DATA: TimelineData = { ...BASE, replay: replayData(BASE, VIEW) };
const TINKER = 0;
const LYCAN = 7;

describe("a linha do tempo com a reprodução do STRATZ", () => {
  it("cada jogador recebe a reprodução do seu herói", () => {
    expect(DATA.replay?.players.map((p) => p?.heroId)).toEqual(DATA.players.map((p) => p.heroId));
    expect(DATA.replay?.positions).toBe(true);
    expect(DATA.replay?.levels).toBe(true);
  });

  it("Nível entra no lugar do antigo XP e Chance de vitória depois da Vantagem; sem a reprodução, nenhum dos dois", () => {
    expect(metricsWithReplay(DATA.metrics, DATA.replay)).toEqual(["networth", "level", "lh", "damage", "healing", "advantage", "chance"]);
    expect(metricsWithReplay(BASE.metrics, null)).toEqual(BASE.metrics);
    const semChance = { ...DATA.replay, winRates: null } as NonNullable<TimelineData["replay"]>;
    expect(metricsWithReplay(DATA.metrics, semChance)).not.toContain("chance");
  });

  it("o nível de cada herói no fim é o nível final do OpenDota (os 10)", () => {
    const finals = (MATCH.players as Raw[]).map((p) => p.level);
    expect(DATA.players.map((p) => levelOf(DATA, p.index, 3239))).toEqual(finals);
  });

  it("aos 10:00 a corrida do nível tem Clinkz e Mirana com 8, o Tinker com 6 e o Jakiro atrás com 4", () => {
    const ranking = metricRanking(DATA, "level", 600);
    const hero = (i: number) => DATA.players[ranking[i]?.index ?? -1]?.heroId;
    expect([hero(0), ranking[0]?.value, hero(1), ranking[1]?.value]).toEqual([56, 8, 9, 8]);
    expect([hero(9), ranking[9]?.value]).toEqual([64, 4]);
    expect(playerValueAt(DATA, "level", TINKER, 600)).toBe(6);
    // Dois níveis no mesmo segundo (o Lycan aos 14:54) contam os dois.
    expect(levelOf(DATA, LYCAN, 893)).toBe(9);
    expect(levelOf(DATA, LYCAN, 894)).toBe(11);
  });

  it("a chance de vitória é a do STRATZ, a reta entre os minutos", () => {
    expect(chanceAt(DATA, 0)).toBe(0.46);
    expect(chanceAt(DATA, 90)).toBeCloseTo(0.505, 5);
    expect(chanceAt(BASE, 90)).toBeNull();
  });
});

describe("posições do mapa 2D do relatório", () => {
  const full = replayData(BASE, VIEW);
  const backup = replayData(BASE, { ...VIEW, winRates: null, players: VIEW.players.map(p => ({ ...p, x: [130], levels: [0] })) });

  it("a reprodução STRATZ completa tem prioridade", () => {
    expect(combineReplay(full, backup)).toEqual({ ...full, source: "stratz" });
  });

  it("se uma trilha vier vazia, usa as posições completas do 3D sem perder os níveis e a chance do STRATZ", () => {
    const incomplete = replayData(BASE, { ...VIEW, players: VIEW.players.map((p, i) => i ? p : { ...p, t: [], x: [], y: [] }) });
    const result = combineReplay(incomplete, backup);
    expect(result?.positions).toBe(true);
    expect(result?.players).toHaveLength(10);
    expect(result?.players.every(p => p?.x[0] === 130)).toBe(true);
    expect(result?.players[TINKER]?.levels).toEqual(full.players[TINKER]?.levels);
    expect(result?.winRates).toEqual(VIEW.winRates);
    expect(result?.source).toBe("stratz");
  });

  it("sem resposta do STRATZ, aceita apenas as trilhas válidas da segunda fonte", () => {
    expect(combineReplay(null, backup)).toEqual({ ...backup, source: "detl" });
    expect(combineReplay(null, { ...backup, positions: false })).toBeNull();
    expect(combineReplay(null, null)).toBeNull();
  });
});

describe("dados preexistentes e identidade do replay", () => {
  it("não troca uma reprodução pronta ou uma tela comum por dados vazios", () => {
    expect(withReplaySources(DATA, null, null, true)).toBe(DATA);
    expect(withReplaySources(DATA, { ...DATA.replay!, positions: false }, null, true)).toBe(DATA);
    expect(withReplaySources(BASE, null, null, false)).toBe(BASE);
    expect(withReplaySources(BASE, null, null, true).replay).toBeNull();
  });

  it("confere também a identidade do herói por slot, não só a equipe do .detl", () => {
    const names = ["tinker", "ringmaster", "luna", "clinkz", "nyx_assassin", "shadow_shaman", "mirana", "lycan", "tidehunter", "jakiro"];
    const roster = names.map((name, slot) => ({ name: "npc_dota_hero_" + name, slot, team: slot < 5 ? 2 as const : 3 as const }));
    expect(sameDetlRoster(roster, BASE.players)).toBe(true);
    expect(sameDetlRoster(roster.slice(1), BASE.players)).toBe(false);
    expect(sameDetlRoster(roster.map(h => h.slot === 0 ? { ...h, name: "npc_dota_hero_luna" } : h), BASE.players)).toBe(false);
    expect(sameDetlRoster(roster.map(h => h.slot === 0 ? { ...h, team: 3 } : h), BASE.players)).toBe(false);
  });
});
