import { describe, expect, it } from "vitest";
import { IMMORTAL_FLOOR, IMMORTAL_LEADERBOARD_TOP, MAX_MATCH_DELTA, RESET_RETENTION, mmrToTier } from "@/lib/mmr";
import { ESCADA_DE_MEDALHAS } from "./escada";

describe("a escala de medalhas da /liga", () => {
  it("cada faixa começa e termina na medalha certa do motor de MMR", () => {
    ESCADA_DE_MEDALHAS.forEach((degrau, i) => {
      expect(mmrToTier(degrau.de).tier).toBe(i + 1);
      if (degrau.ate !== null) {
        expect(mmrToTier(degrau.ate).tier).toBe(i + 1);
        expect(mmrToTier(degrau.ate + 1).tier).toBe(i + 2);
      }
    });
  });

  it("o Imortal começa no piso do motor e não tem teto", () => {
    const imortal = ESCADA_DE_MEDALHAS.at(-1)!;
    expect(imortal.de).toBe(IMMORTAL_FLOOR);
    expect(imortal.ate).toBeNull();
  });

  // Os números que o texto da /liga afirma (liga.mmr3, mmr4 e mmr5 em messages): se o motor mudar, o texto muda junto.
  it("o texto da página bate com o motor: 30 por partida, Imortal em 5.620, posição até #30 e 20% na virada", () => {
    expect(MAX_MATCH_DELTA).toBe(30);
    expect(IMMORTAL_LEADERBOARD_TOP).toBe(30);
    expect(IMMORTAL_FLOOR).toBe(5620);
    expect(RESET_RETENTION).toBe(0.8);
  });
});
