// Teste do módulo benchmark-immortal (versão vitest, para o repo).
// Roda com: pnpm test -- src/lib/analise/benchmark-immortal.test.ts
// Fixture: recorte real de /benchmarks?hero_id=1 (Anti-Mage), GPM p50 609 sem filtro,
// 651 com bracket=7, e tudo null com bracket=8 — sondas de 05/12/2026.
import { describe, expect, it } from "vitest";
import {
  BRACKET_DIVINO,
  BRACKET_IMORTAL,
  escolherBenchmark,
  compararComBenchmark,
  lerBenchmarks,
  medianaDe,
} from "./benchmark-immortal";

const SEM_FILTRO = {
  hero_id: 1,
  result: {
    gold_per_min: [
      { percentile: 0.1, value: 385 },
      { percentile: 0.5, value: 609 },
      { percentile: 0.9, value: 795 },
    ],
    xp_per_min: [
      { percentile: 0.1, value: 568 },
      { percentile: 0.5, value: 945 },
      { percentile: 0.9, value: 1317 },
    ],
  },
};

const BRACKET_7 = {
  hero_id: 1,
  result: {
    gold_per_min: [
      { percentile: 0.1, value: 446 },
      { percentile: 0.5, value: 651 },
      { percentile: 0.9, value: 814 },
    ],
  },
};

const BRACKET_8_TUDO_NULO = {
  hero_id: 1,
  result: {
    gold_per_min: [
      { percentile: 0.1, value: null },
      { percentile: 0.5, value: null },
      { percentile: 0.9, value: null },
    ],
  },
};

describe("benchmark-immortal", () => {
  it("medianaDe lê o percentil 0.5 e devolve null sem valor", () => {
    expect(medianaDe(SEM_FILTRO.result.gold_per_min)).toBe(609);
    expect(medianaDe(BRACKET_8_TUDO_NULO.result.gold_per_min)).toBe(null);
    expect(medianaDe(undefined)).toBe(null);
  });

  it("lerBenchmarks extrai mediana/p10/p90 e descarta stat todo nulo", () => {
    const lido = lerBenchmarks(SEM_FILTRO);
    expect(lido?.gold_per_min).toEqual({ mediana: 609, p10: 385, p90: 795 });
    expect(lido?.xp_per_min).toEqual({ mediana: 945, p10: 568, p90: 1317 });
    expect(lerBenchmarks(BRACKET_8_TUDO_NULO)).toBe(null);
    expect(lerBenchmarks({})).toBe(null);
    expect(lerBenchmarks(null)).toBe(null);
  });

  it("escolherBenchmark cai de Immortal (vazio) para Divine e rotula certo", () => {
    const escolhido = escolherBenchmark([
      { bracket: BRACKET_IMORTAL, dados: lerBenchmarks(BRACKET_8_TUDO_NULO) },
      { bracket: BRACKET_DIVINO, dados: lerBenchmarks(BRACKET_7) },
      { bracket: null, dados: lerBenchmarks(SEM_FILTRO) },
    ]);
    expect(escolhido?.bracket).toBe(7);
    expect(escolhido?.rotulo).toBe("Divine");
    expect(escolhido?.dados.gold_per_min?.mediana).toBe(651);
  });

  it("escolherBenchmark prefere Immortal quando há dados e devolve null sem nada", () => {
    const comImmortal = escolherBenchmark([
      { bracket: BRACKET_IMORTAL, dados: lerBenchmarks(SEM_FILTRO) },
      { bracket: BRACKET_DIVINO, dados: lerBenchmarks(BRACKET_7) },
    ]);
    expect(comImmortal?.rotulo).toBe("Immortal");
    expect(
      escolherBenchmark([
        { bracket: BRACKET_IMORTAL, dados: null },
        { bracket: null, dados: null },
      ]),
    ).toBe(null);
  });

  it("compararComBenchmark mede diferença e custo em ouro só para GPM", () => {
    const c = compararComBenchmark("gold_per_min", 512, 40, { mediana: 651, p10: 446, p90: 814 });
    expect(c.diferenca).toBe(-139);
    expect(c.custoOuro).toBe(-139 * 40);
    expect(c.acima).toBe(false);
    const x = compararComBenchmark("xp_per_min", 1000, 40, { mediana: 945, p10: 568, p90: 1317 });
    expect(x.custoOuro).toBe(null);
    expect(x.acima).toBe(true);
  });
});
