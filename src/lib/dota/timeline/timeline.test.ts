import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { boxSummary, priciestStop, stopsOf } from "./box";
import { buildTimeline, nameKey, sourceFromMatch, sourceFromRows } from "./build";
import { advantageAt, buildingsAt, endOf, fightAt, itemsAt, playerAt, rankingAt, recentDeaths, roshanAt, wardsAt } from "./instant";
import { roshanPosAt, ROSHAN_PITS } from "./map";
import type { Raw } from "./read";
import type { TimelineData } from "./types";

// Resposta real do OpenDota /matches/9112676726 depois da análise do replay (party_match_raw, 01/12/2026): o PPA
// de Tinker (posição 3, Iluminados), derrota em 53:59. Os números conferem com a pesquisa de 01/12/2026.
const MATCH = JSON.parse(
  readFileSync(new URL("../__fixtures__/opendota-9112676726-analisada.json", import.meta.url), "utf8"),
) as Raw;
const PLAYERS = MATCH.players as Raw[];
const NAMES = new Map([[nameKey("radiant", 0), "PPA"]]);
const DATA = buildTimeline(sourceFromMatch(MATCH, NAMES)) as TimelineData;
// A mesma partida sem o patrimônio, como chegam as de lobby do site (versão antiga do OpenDota).
const semPatrimonio = (raw: Raw): Raw => {
  const copy = { ...raw };
  delete copy.networth_t;
  return copy;
};
const OLD_FOR_ADVANTAGE = buildTimeline(sourceFromMatch({ ...MATCH, players: PLAYERS.map(semPatrimonio) }, NAMES)) as TimelineData;

const TINKER = 0;
const LYCAN = 7;
const JAKIRO = 9;
const lifeState = (PLAYERS[0]?.life_state ?? {}) as Record<string, number>;

describe("linha do tempo: jogadores e séries", () => {
  it("põe os 10 na ordem do placar, com o nome do site e o adversário de rota", () => {
    expect(DATA.players).toHaveLength(10);
    expect(DATA.players.map((p) => p.heroId)).toEqual([34, 131, 48, 56, 88, 27, 9, 77, 29, 64]);
    expect(DATA.players[TINKER]).toMatchObject({ name: "PPA", heroName: "Tinker", team: "radiant", laneOpponent: LYCAN });
    // Meio contra meio: Clinkz contra Mirana.
    expect(DATA.players[3]?.laneOpponent).toBe(6);
  });

  it("traz as séries por minuto da análise e abre as subpáginas que têm dado", () => {
    expect(DATA.minutes).toBe(55);
    expect(DATA.durationSec).toBe(3239);
    // Ouro sai quando há patrimônio (as duas curvas quase se sobrepõem); a vantagem de XP vive dentro de Vantagem, e o
    // XP por jogador deu lugar ao Nível do STRATZ, que só chega com a reprodução.
    expect(DATA.metrics).toEqual(["networth", "lh", "damage", "healing", "advantage"]);
    expect(DATA.minimap).toMatchObject({ src: "/dota/minimap/map-742-oldgrowth.webp", min: 56, span: 144 });
    // No 7.42 a linha do tempo usa a arte Oldgrowth (o mapa do replay), com o retângulo do mundo para os marcadores.
    expect(DATA.minimap.world).toEqual({ x0: -9990, y0: 10127 - 4096 * 5.1015, w: 4096 * 4.878, h: 4096 * 5.1015 });
    expect(DATA.series.networth?.[TINKER]?.[10]).toBe(3014);
    expect(DATA.series.lh?.[TINKER]?.[10]).toBe(35);
    expect(DATA.series.networth?.[LYCAN]?.[10]).toBe(4095);
    expect(DATA.series.networth?.[TINKER]?.at(-1)).toBe(28777);
  });

  it("a vantagem de ouro é a mesma que o OpenDota manda (radiant_gold_adv)", () => {
    expect(DATA.advantage.gold).toEqual(MATCH.radiant_gold_adv);
    expect(DATA.advantage.xp).toEqual(MATCH.radiant_xp_adv);
  });

  it("a vantagem lê as duas linhas no mesmo instante: a de ouro pelo patrimônio e a de XP", () => {
    expect(advantageAt(DATA, 600)).toEqual({ gold: DATA.advantage.networth?.[10], xp: DATA.advantage.xp[10] });
    expect(advantageAt(OLD_FOR_ADVANTAGE, 600)).toEqual({ gold: OLD_FOR_ADVANTAGE.advantage.gold[10], xp: OLD_FOR_ADVANTAGE.advantage.xp[10] });
  });
});

describe("linha do tempo: as paradas no box do Tinker", () => {
  const stops = stopsOf(DATA, TINKER);
  const box = boxSummary(stops);

  it("12 mortes, 4.081 de ouro perdido e 10.700 entregues ao inimigo", () => {
    expect(box.stops).toBe(12);
    expect(box.goldLost).toBe(4081);
    expect(box.goldFed).toBe(10700);
  });

  it("o tempo fora soma o estado morto (579 s) e a queda de cada morte (21 s)", () => {
    expect(lifeState["2"]).toBe(579);
    expect(Math.abs(box.timeOut - (lifeState["2"] ?? 0) - (lifeState["1"] ?? 0))).toBeLessThanOrEqual(1);
    // A última morte (52:56) não tem tempo morto no OpenDota: conta até o fim da partida.
    expect(stops.at(-1)).toMatchObject({ t: 3176, timeDead: 3239 - 3176 });
  });

  it("o preço de cada parada é ouro perdido + entregue + o farm que deixou de fazer", () => {
    for (const s of stops) expect(s.price).toBe((s.goldLost ?? 0) + (s.goldFed ?? 0) + (s.missedFarm ?? 0));
    // 46:57: 126 s fora no ritmo de ouro dos 3 minutos antes (do minuto 43 ao 46).
    const gold = PLAYERS[0]?.gold_t as number[];
    const rate = ((gold[46] ?? 0) - (gold[43] ?? 0)) / 180;
    expect(stops.find((s) => s.t === 2817)).toMatchObject({ timeDead: 126, missedFarm: Math.round(rate * 126) });
    // No ritmo de cada trecho (mais alto no fim da partida) dá mais que os 6,5 mil do ritmo médio da pesquisa.
    expect(box.missedFarm).toBe(9582);
    expect(box.price).toBe(4081 + 10700 + 9582);
  });

  it("sabe quem matou: o Jakiro às 5:21 e a torre do meio às 20:15", () => {
    expect(stops[0]).toMatchObject({ t: 321, killer: JAKIRO, killerKind: "hero" });
    expect(stops.find((s) => s.t === 1215)).toMatchObject({ killer: null, killerKind: "tower" });
  });

  it("a morte na luta do Roshan (38:09) ganha o ponto do mapa; a mais cara é a de 46:57, sozinho no lado deles", () => {
    expect(stops.find((s) => s.t === 2289)?.pos).toEqual({ x: 147, y: 103 });
    expect(priciestStop(stops)).toMatchObject({ t: 2817, price: 5073 });
  });
});

describe("linha do tempo: eventos da partida", () => {
  it("as 13 lutas, e a do Roshan com 4 mortes dos Iluminados e 6.546 de ouro contra", () => {
    expect(DATA.fights).toHaveLength(13);
    const roshanFight = DATA.fights.find((f) => f.start === 2257);
    expect(roshanFight).toMatchObject({ radiantDeaths: 4, direDeaths: 0, goldSwing: -6546 });
    expect(roshanFight?.center).not.toBeNull();
  });

  it("os dois Roshans, as Aegis com o Lycan e com o Clinkz, o primeiro sangue e os Atormentadores", () => {
    const kinds = (k: string) => DATA.objectives.filter((o) => o.kind === k);
    expect(kinds("roshan").map((o) => [o.t, o.team])).toEqual([[2267, "dire"], [3004, "radiant"]]);
    expect(kinds("aegis").map((o) => [o.t, o.player])).toEqual([[2268, LYCAN], [3009, 3]]);
    expect(kinds("firstblood")).toHaveLength(1);
    expect(kinds("tormentor")).toHaveLength(2);
  });

  it("os 23 prédios que caíram, com as duas T4 dos Iluminados em momentos diferentes", () => {
    expect(DATA.buildings.filter((b) => b.diedAt !== null)).toHaveLength(23);
    const t4 = DATA.buildings.filter((b) => b.team === "radiant" && b.key === "tower4").map((b) => b.diedAt);
    expect(t4).toEqual([2340, 3047]);
    expect(DATA.buildings.find((b) => b.id === "radiant_fort")?.diedAt).toBe(3240);
  });

  it("as wards do Tinker: uma expirou e a outra o Jakiro destruiu", () => {
    const mine = DATA.wards.filter((w) => w.owner === TINKER && w.isObs);
    expect(mine.map((w) => [w.placed, w.left, w.killedBy])).toEqual([[-9, 351, null], [856, 1042, JAKIRO]]);
  });

  it("as 6 runas de sabedoria do Tinker e os 2 buybacks", () => {
    expect(DATA.runes.filter((r) => r.player === TINKER).map((r) => r.rune)).toEqual(Array(6).fill("wisdom"));
    expect(DATA.buybacks.filter((b) => b.player === TINKER).map((b) => b.t)).toEqual([2085, 2651]);
  });

  it("as compras que contam, sem o fragmento, e os componentes saem quando viram item maior", () => {
    const tinker = DATA.purchases.filter((p) => p.player === TINKER);
    expect(tinker.map((p) => p.item)).toContain("blink");
    expect(tinker.map((p) => p.item)).not.toContain("aghanims_shard");
    expect(tinker.find((p) => p.item === "kaya")?.until).toBe(2173);
    expect(tinker.find((p) => p.item === "ultimate_orb")?.until).toBe(2740);
    expect(tinker.find((p) => p.item === "blink")?.until).toBeNull();
  });
});

describe("linha do tempo: o instante", () => {
  it("aos 10:00 o Tinker tem 1/2/1, 3.014 de patrimônio e 35 last hits", () => {
    expect(playerAt(DATA, TINKER, 600)).toMatchObject({ kills: 1, deaths: 2, assists: 1, worth: 3014, lh: 35, respawnIn: null });
  });

  it("entre dois minutos, o patrimônio é a reta entre os pontos (a mesma que o gráfico desenha)", () => {
    const a = DATA.series.networth?.[TINKER]?.[10] ?? 0;
    const b = DATA.series.networth?.[TINKER]?.[11] ?? 0;
    expect(playerAt(DATA, TINKER, 630).worth).toBe(Math.round((a + b) / 2));
  });

  it("morto às 5:30, volta em 12 s; os itens do instante batem com o inventário do fim", () => {
    expect(playerAt(DATA, TINKER, 330).respawnIn).toBe(12);
    expect(itemsAt(DATA.purchases, TINKER, endOf(DATA)).map((i) => i.item)).toEqual(["blink", "ultimate_scepter", "dagon_5", "meteor_hammer", "sphere", "sheepstick"]);
    expect(itemsAt(DATA.purchases, TINKER, 2160).map((i) => i.item)).toEqual(["blink", "ultimate_scepter", "dagon_5", "kaya"]);
  });

  it("na luta do Roshan: Roshan morto pelos Temidos, Aegis com o Lycan, a luta no mapa e as mortes recentes", () => {
    const t = 2295;
    expect(roshanAt(DATA, t)).toMatchObject({ state: "dead", killedAt: 2267, killedBy: "dire", aegis: { player: LYCAN, since: 2268 } });
    expect(fightAt(DATA, t)?.start).toBe(2257);
    expect(recentDeaths(DATA, t).map((d) => d.victim).sort()).toEqual([0, 1, 3, 4]);
    expect(buildingsAt(DATA, 2339).fallen.some((b) => b.key === "tower4")).toBe(false);
    expect(buildingsAt(DATA, 2340).fallen.some((b) => b.key === "tower4")).toBe(true);
  });

  it("a ward só aparece enquanto está no mapa", () => {
    const ward = (t: number) => wardsAt(DATA, t).some((w) => w.owner === TINKER && w.isObs && w.placed === 856);
    expect([ward(855), ward(856), ward(1041), ward(1042)]).toEqual([false, true, true, false]);
  });

  it("a corrida no fim: Lycan na frente, Tinker em 3º, a 1.046 da Mirana", () => {
    const race = rankingAt(DATA, "networth", endOf(DATA));
    expect(race[0]).toMatchObject({ index: LYCAN, value: 32775, gapAhead: null });
    expect(race.find((r) => r.index === TINKER)).toMatchObject({ rank: 3, value: 28777, gapAhead: 29823 - 28777 });
    expect(endOf(DATA)).toBe(3240);
  });
});

describe("linha do tempo: as tocas do Roshan no 7.42", () => {
  it("fica em cima até 15:00, desce de 15 a 20 e sobe de 20 a 25, andando 30 s", () => {
    expect(DATA.roshanPits).toBe(true);
    expect(roshanPosAt(600)).toEqual(ROSHAN_PITS.top);
    expect(roshanPosAt(1000)).toEqual(ROSHAN_PITS.bottom);
    expect(roshanPosAt(1300)).toEqual(ROSHAN_PITS.top);
    const walking = roshanPosAt(915);
    expect(walking.x).toBeGreaterThan(ROSHAN_PITS.top.x);
    expect(walking.x).toBeLessThan(ROSHAN_PITS.bottom.x);
  });
});

describe("linha do tempo: partida sem a versão nova do OpenDota (as de lobby do site)", () => {
  const strip = (raw: Raw): Raw => {
    const copy = { ...raw };
    for (const key of ["networth_t", "deaths_log", "assists_log", "hero_damage_t", "hero_healing_t"]) delete copy[key];
    return copy;
  };
  const OLD = buildTimeline(sourceFromRows("x", PLAYERS.map(strip), { objectives: MATCH.objectives, teamfights: MATCH.teamfights }, NAMES)) as TimelineData;

  it("corre pelo ouro, tira as subpáginas sem dado e monta as mortes pelos abates, sem preço", () => {
    // Sem patrimônio na versão antiga do OpenDota, o Ouro é o único gráfico de ouro e fica.
    expect(OLD.metrics).toEqual(["gold", "lh", "advantage"]);
    expect(OLD.deathsComplete).toBe(false);
    expect(OLD.deaths).toHaveLength(95);
    expect(OLD.deaths.every((d) => d.price === null && d.killerKind === "hero")).toBe(true);
    expect(OLD.assists.every((a) => a === null)).toBe(true);
    expect(OLD.durationSec).toBe(3239);
  });

  it("a partida sem a análise do replay não tem linha do tempo", () => {
    const bare = PLAYERS.map((p) => ({ player_slot: p.player_slot, hero_id: p.hero_id }));
    expect(buildTimeline(sourceFromRows("y", bare, null, NAMES))).toBeNull();
  });
});
