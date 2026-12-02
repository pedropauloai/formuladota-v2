import { describe, expect, it } from "vitest";
import { computeRankBadges, valveMedal } from "./rank-badges";

describe("medalha real da Valve das telas de identidade", () => {
  it("sem medalha pública no perfil do Dota, nenhuma medalha (nada de Arauto inventado)", () => {
    expect(valveMedal(null)).toBeNull();
    expect(valveMedal(undefined, 50)).toBeNull();
  });

  it("dezena é a medalha e unidade é a estrela", () => {
    expect(valveMedal(55)).toEqual({ rank: "legend", stars: 5 });
    expect(valveMedal(71)).toEqual({ rank: "divine", stars: 1 });
  });

  it("Imortal não tem estrela, e o top 100 mundial ganha a medalha vermelha", () => {
    expect(valveMedal(80)).toEqual({ rank: "immortal", stars: undefined });
    expect(valveMedal(80, 42)).toEqual({ rank: "immortal-top-100", stars: undefined });
    expect(valveMedal(80, 101)?.rank).toBe("immortal");
  });
});

describe("medalhas da fila e da sala", () => {
  it("sem medalha da Valve, a SKILL cai no MMR da temporada (o aceite da partida segue igual)", () => {
    expect(computeRankBadges({ careerRankTier: null, seasonMmr: 5700 }).skillRank).toBe("immortal");
    expect(computeRankBadges({ careerRankTier: 35, seasonMmr: 5700 }).skillRank).toBe("crusader");
  });

  it("a faixa de nível não faz mais parte das medalhas", () => {
    expect(Object.keys(computeRankBadges({ careerRankTier: 35 }))).not.toContain("honorRank");
  });
});
