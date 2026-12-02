import { describe, expect, it } from "vitest";
import { montarComoGanhar } from "./regras";

// O formato que a progresso_regras (migration 250) devolve.
const doBanco = {
  party: { xp: 100, shards: 200 },
  marcos: [
    { partidas: 10, shards: 500 },
    { partidas: 1, shards: 200 },
  ],
  compra: { xp_por_real: 1 },
  niveis: [
    { nivel: 2, xp: 350, shards: 150 },
    { nivel: 3, xp: 750, shards: 200 },
    { nivel: 30, xp: 72050, shards: 4000 },
  ],
};
const pacotes = [
  { precoCents: 1000, shards: 1000 },
  { precoCents: 2500, shards: 2750 },
];

describe("como ganhar Shards", () => {
  it("monta cada fonte com o número que o banco credita", () => {
    const tela = montarComoGanhar(doBanco, { battlepassShards: 1500, quizXp: null, pacotes });
    expect(tela).toEqual({
      partida: { shards: 200, xp: 100 },
      marcos: [
        { partidas: 1, shards: 200 },
        { partidas: 10, shards: 500 },
      ],
      battlepass: 1500,
      pacotes,
      niveis: [
        { nivel: 2, shards: 150 },
        { nivel: 3, shards: 200 },
        { nivel: 30, shards: 4000 },
      ],
      xp: { partida: 100, porReal: 1, quiz: null },
    });
  });

  it("o quiz só entra ligado, com o XP que ele dá", () => {
    expect(montarComoGanhar(doBanco, { battlepassShards: 1500, quizXp: 22, pacotes })?.xp.quiz).toBe(22);
  });

  it("fonte que hoje não dá nada não aparece, sem número inventado", () => {
    const semNada = { ...doBanco, party: { xp: 0, shards: 0 }, marcos: [{ partidas: 1, shards: 0 }], niveis: [{ nivel: 2, xp: 350, shards: 0 }] };
    const tela = montarComoGanhar(semNada, { battlepassShards: 0, quizXp: 0, pacotes: [] });
    expect(tela).toEqual({ partida: null, marcos: [], battlepass: null, pacotes: [], niveis: [], xp: { partida: null, porReal: 1, quiz: null } });
  });

  it("resposta fora do formato não vira tela", () => {
    expect(montarComoGanhar(null, { battlepassShards: 1500, quizXp: null, pacotes })).toBeNull();
    expect(montarComoGanhar({ party: { xp: "100" } }, { battlepassShards: 1500, quizXp: null, pacotes })).toBeNull();
  });
});
