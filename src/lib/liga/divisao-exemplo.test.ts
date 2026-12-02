import { describe, expect, it } from "vitest";
import { calculateMmrDelta, ELO_K, seedMmrFromRankTier } from "@/lib/mmr";
import {
  SEMENTE_PADRAO,
  balancear,
  chanceDeVitoria,
  doisMaisFortes,
  jogadoresDeExemplo,
  melhorAteCada,
  melhorSemARegra,
  todasAsDivisoes,
} from "./divisao-exemplo";

describe("as 126 divisões", () => {
  const divisoes = todasAsDivisoes(10);

  it("são 126, todas diferentes, com o primeiro da fila sempre no time A", () => {
    expect(divisoes).toHaveLength(126);
    expect(new Set(divisoes.map((d) => d.join(","))).size).toBe(126);
    for (const d of divisoes) {
      expect(d).toHaveLength(5);
      expect(d[0]).toBe(0);
    }
  });

  it("nenhuma é o espelho de outra", () => {
    const chaves = new Set(divisoes.map((d) => d.join(",")));
    for (const d of divisoes) {
      const espelho = [...Array(10).keys()].filter((i) => !d.includes(i));
      expect(chaves.has(espelho.join(","))).toBe(false);
    }
  });
});

describe("os jogadores de exemplo", () => {
  it("a mesma semente dá a mesma partida (servidor e navegador desenham igual)", () => {
    expect(jogadoresDeExemplo(SEMENTE_PADRAO)).toEqual(jogadoresDeExemplo(SEMENTE_PADRAO));
    expect(jogadoresDeExemplo(SEMENTE_PADRAO)).not.toEqual(jogadoresDeExemplo(SEMENTE_PADRAO + 1));
  });

  it("cada medalha é real e a força é a semente de MMR do site", () => {
    for (let s = 1; s <= 50; s += 1) {
      for (const j of jogadoresDeExemplo(s)) {
        const medalha = Math.floor(j.rankTier / 10);
        const estrela = j.rankTier % 10;
        expect(medalha).toBeGreaterThanOrEqual(1);
        expect(medalha).toBeLessThanOrEqual(8);
        expect(estrela).toBe(medalha === 8 ? 0 : estrela);
        if (medalha < 8) expect(estrela).toBeGreaterThanOrEqual(1);
        expect(estrela).toBeLessThanOrEqual(5);
        expect(j.forca).toBe(seedMmrFromRankTier(j.rankTier));
      }
    }
  });
});

describe("a divisão escolhida", () => {
  it("é a de menor diferença entre as que separam os dois mais fortes, conferida na força bruta", () => {
    for (let s = 1; s <= 300; s += 1) {
      const jogadores = jogadoresDeExemplo(s);
      const b = balancear(jogadores);
      const [primeiro, segundo] = doisMaisFortes(jogadores);
      const forca = new Map(jogadores.map((j) => [j.id, j.forca]));
      const soma = (ids: number[]) => ids.reduce((t, id) => t + forca.get(id)!, 0);
      let menor = Infinity;
      for (const timeA of todasAsDivisoes(10)) {
        if (timeA.includes(primeiro) === timeA.includes(segundo)) continue;
        const timeB = jogadores.map((j) => j.id).filter((id) => !timeA.includes(id));
        menor = Math.min(menor, Math.abs(soma(timeA) - soma(timeB)));
      }
      const escolhida = b.divisoes[b.escolhida]!;
      expect(escolhida.separaOsDoisMaisFortes).toBe(true);
      expect(escolhida.diferenca).toBe(menor);
      // Empate fica com a primeira na ordem da busca.
      expect(b.divisoes.findIndex((d) => d.separaOsDoisMaisFortes && d.diferenca === menor)).toBe(b.escolhida);
    }
  });

  it("70 das 126 separam os dois mais fortes", () => {
    for (let s = 1; s <= 50; s += 1) expect(balancear(jogadoresDeExemplo(s)).validas).toBe(70);
  });

  it("os dois mais fortes: maior força, e no empate quem chegou antes", () => {
    const empate = [
      { id: 0, rankTier: 55, forca: 3773 },
      { id: 1, rankTier: 80, forca: 5620 },
      { id: 2, rankTier: 80, forca: 5620 },
    ];
    expect(doisMaisFortes(empate)).toEqual([1, 2]);
  });

  it("na cena da página a regra muda a divisão, com um Imortal só e medalhas de Guardião a Imortal", () => {
    const jogadores = jogadoresDeExemplo(SEMENTE_PADRAO);
    const b = balancear(jogadores);
    const semRegra = b.divisoes[melhorSemARegra(b)]!;
    expect(semRegra.separaOsDoisMaisFortes).toBe(false);
    expect(semRegra.diferenca).toBeLessThan(b.divisoes[b.escolhida]!.diferenca);
    expect(jogadores.filter((j) => j.rankTier >= 80)).toHaveLength(1);
    const medalhas = jogadores.map((j) => Math.floor(j.rankTier / 10));
    expect(Math.min(...medalhas)).toBe(2);
    expect(Math.max(...medalhas)).toBe(8);
    expect(b.chanceA).toBeGreaterThan(0.45);
    expect(b.chanceA).toBeLessThan(0.55);
  });
});

describe("chance de vitória", () => {
  it("times iguais dão 50%, e as duas chances somam 100%", () => {
    expect(chanceDeVitoria(4000, 4000)).toBe(0.5);
    expect(chanceDeVitoria(4200, 4000) + chanceDeVitoria(4000, 4200)).toBeCloseTo(1, 10);
    expect(chanceDeVitoria(4400, 4000)).toBeCloseTo(10 / 11, 10);
  });

  it("é a mesma expectativa do Elo que move o MMR do site", () => {
    const chance = chanceDeVitoria(4300, 4000);
    const { radiantDelta } = calculateMmrDelta({ radiantAvgMmr: 4300, direAvgMmr: 4000, radiantWon: true });
    expect(radiantDelta).toBe(Math.round(ELO_K * (1 - chance)));
  });
});

describe("a busca andando", () => {
  it("termina na escolhida e nunca mostra uma divisão que junta os dois mais fortes", () => {
    for (let s = 1; s <= 100; s += 1) {
      const b = balancear(jogadoresDeExemplo(s));
      const passos = melhorAteCada(b);
      expect(passos).toHaveLength(127);
      expect(passos[126]).toBe(b.escolhida);
      for (const i of passos) expect(b.divisoes[i]!.separaOsDoisMaisFortes).toBe(true);
    }
  });

  it("a diferença do melhor até agora só cai", () => {
    const b = balancear(jogadoresDeExemplo(SEMENTE_PADRAO));
    const difs = melhorAteCada(b).slice(1).map((i) => b.divisoes[i]!.diferenca);
    for (let k = 1; k < difs.length; k += 1) expect(difs[k]).toBeLessThanOrEqual(difs[k - 1]!);
  });
});
