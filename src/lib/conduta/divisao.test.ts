import { describe, expect, it } from "vitest";
import { atribuirFuncoes, chanceDeVitoria, divisoesPossiveis, FUNCOES, forcaDaMedalha, melhorDivisao, type JogadorFila } from "./divisao";

const TODAS = [...FUNCOES];
const fila = (forcas: number[], over: (i: number) => Partial<JogadorFila> = () => ({})): JogadorFila[] =>
  forcas.map((forca, i) => ({ entryId: `e${i}`, userId: `u${i}`, roles: TODAS, forca, unidade: `e${i}`, ...over(i) }));
const bits = (m: number) => m.toString(2).split("").filter((b) => b === "1").length;
const lado = (d: NonNullable<ReturnType<typeof melhorDivisao>>, userId: string) =>
  d.radiant.some((a) => a.userId === userId) ? "radiant" : d.dire.some((a) => a.userId === userId) ? "dire" : null;

/** Força bruta independente: a menor diferença entre todas as divisões, com ou sem a regra dos dois mais fortes. */
function menorDiferenca(forcas: number[], separar: boolean): number {
  const n = forcas.length;
  const ordem = forcas.map((f, i) => ({ f, i })).sort((a, b) => b.f - a.f || a.i - b.i);
  const [p, s] = [ordem[0]!.i, ordem[1]!.i];
  let melhor = Infinity;
  for (let m = 0; m < 1 << n; m++) {
    if (bits(m) !== n / 2) continue;
    const a = forcas.filter((_, i) => m & (1 << i)).reduce((x, y) => x + y, 0);
    const b = forcas.reduce((x, y) => x + y, 0) - a;
    if (separar && Boolean(m & (1 << p)) === Boolean(m & (1 << s))) continue;
    melhor = Math.min(melhor, Math.abs(a - b));
  }
  return melhor;
}

describe("as divisões possíveis", () => {
  it("10 jogadores têm 126 divisões, cada uma com o primeiro da fila fixo no mesmo lado", () => {
    const todas = divisoesPossiveis(10);
    expect(todas).toHaveLength(126);
    expect(new Set(todas).size).toBe(126);
    for (const m of todas) {
      expect(m & 1).toBe(1);
      expect(bits(m)).toBe(5);
      // O espelho (o outro time) não aparece: seria a mesma divisão contada duas vezes.
      expect(todas).not.toContain(~m & 0b1111111111);
    }
  });

  it("partidas menores do teste têm 10 (6 jogadores) e 1 (2 jogadores) divisões", () => {
    expect(divisoesPossiveis(6)).toHaveLength(10);
    expect(divisoesPossiveis(2)).toEqual([1]);
  });

  it("número ímpar ou zero de jogadores não tem divisão", () => {
    expect(divisoesPossiveis(9)).toEqual([]);
    expect(divisoesPossiveis(0)).toEqual([]);
  });
});

describe("a melhor divisão", () => {
  it("separa os dois mais fortes mesmo quando juntar os dois daria times mais parelhos", () => {
    const forcas = [5000, 4500, 500, 5000, 4500, 500, 4500, 500, 500, 500];
    // Sem a regra, a menor diferença (3.000) junta os dois 5.000; com a regra, a menor é 4.000.
    expect(menorDiferenca(forcas, false)).toBe(3000);
    expect(menorDiferenca(forcas, true)).toBe(4000);
    const d = melhorDivisao(fila(forcas))!;
    expect(d.maisFortesSeparados).toBe(true);
    expect(d.diferenca).toBe(4000);
    expect(lado(d, "u0")).not.toBe(lado(d, "u3"));
  });

  it("a diferença escolhida é a menor possível com os dois mais fortes separados (casos variados)", () => {
    const casos = [
      [77, 3465, 5520, 5620, 1000, 2400, 3100, 4100, 77, 2000],
      [3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000],
      [5620, 5620, 5620, 77, 77, 77, 4000, 4000, 2000, 1000],
      [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000],
    ];
    for (const forcas of casos) {
      const d = melhorDivisao(fila(forcas))!;
      expect(d.maisFortesSeparados).toBe(true);
      expect(d.diferenca).toBe(menorDiferenca(forcas, true));
      expect(d.somaRadiant + d.somaDire).toBe(forcas.reduce((x, y) => x + y, 0));
      expect(Math.abs(d.somaRadiant - d.somaDire)).toBe(d.diferenca);
    }
  });

  it("o primeiro da fila fica nos Iluminados e cada time tem 5", () => {
    const d = melhorDivisao(fila([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))!;
    expect(d.radiant).toHaveLength(5);
    expect(d.dire).toHaveLength(5);
    expect(lado(d, "u0")).toBe("radiant");
    expect(d.mascara & 1).toBe(1);
  });

  it("a party nunca se divide", () => {
    const forcas = [5620, 77, 77, 5520, 3000, 3000, 3000, 3000, 3000, 3000];
    const d = melhorDivisao(fila(forcas, (i) => (i === 1 || i === 2 ? { unidade: "grupo" } : {})))!;
    expect(lado(d, "u1")).toBe(lado(d, "u2"));
  });

  it("os dois mais fortes no mesmo grupo: a regra cede e o grupo fica junto", () => {
    const forcas = [5620, 5620, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000];
    const d = melhorDivisao(fila(forcas, (i) => (i < 2 ? { unidade: "duo" } : {})))!;
    expect(d.maisFortesSeparados).toBe(false);
    expect(lado(d, "u0")).toBe(lado(d, "u1"));
  });

  it("cada time cobre as 5 funções escolhidas, mesmo que a divisão mais parelha não feche as funções", () => {
    // Só os jogadores 2 e 3 jogam de mid: a divisão de diferença zero junta os dois e deixa o outro time sem mid.
    const forcas = [5000, 4000, 1000, 1000, 3000, 3000, 2000, 2000, 500, 500];
    const papeis = (i: number) => (i === 2 || i === 3 ? ["midlane"] : TODAS.filter((r) => r !== "midlane"));
    expect(menorDiferenca(forcas, true)).toBe(0);
    const d = melhorDivisao(fila(forcas, (i) => ({ roles: papeis(i) })))!;
    expect(d.diferenca).toBe(1000);
    expect(lado(d, "u2")).not.toBe(lado(d, "u3"));
    for (const time of [d.radiant, d.dire]) {
      expect(new Set(time.map((a) => a.role)).size).toBe(5);
    }
  });

  it("quando nenhuma divisão fecha as funções, não forma partida", () => {
    // Três jogadores só de mid: um time ficaria com dois mids.
    const d = melhorDivisao(fila([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], (i) => (i < 3 ? { roles: ["midlane"] } : {})));
    expect(d).toBeNull();
  });

  it("empate fica com a primeira divisão na ordem da fila", () => {
    const iguais = fila(Array.from({ length: 10 }, () => 3000));
    const d = melhorDivisao(iguais)!;
    // A primeira máscara válida com os dois "mais fortes" (os dois primeiros, pela ordem) separados: 0, 2, 3, 4 e 5.
    expect(d.mascara).toBe(0b0000111101);
    expect(d.diferenca).toBe(0);
  });

  it("menos de 2 jogadores ou número ímpar não forma partida", () => {
    expect(melhorDivisao(fila([3000]))).toBeNull();
    expect(melhorDivisao(fila([1, 2, 3]))).toBeNull();
  });
});

describe("atribuição de funções (a mesma ordem da função do banco)", () => {
  it("cada jogador recebe a primeira função livre que escolheu, voltando atrás quando trava", () => {
    const membros = [
      { userId: "a", entryId: "ea", roles: ["safelane", "midlane"] },
      { userId: "b", entryId: "eb", roles: ["safelane"] },
      { userId: "c", entryId: "ec", roles: ["offlane", "support", "support_dedicated"] },
      { userId: "d", entryId: "ed", roles: ["support"] },
      { userId: "e", entryId: "ee", roles: ["offlane", "support_dedicated"] },
    ];
    expect(atribuirFuncoes(membros, TODAS, "dire")).toEqual([
      { userId: "a", entryId: "ea", team: "dire", role: "midlane" },
      { userId: "b", entryId: "eb", team: "dire", role: "safelane" },
      { userId: "c", entryId: "ec", team: "dire", role: "offlane" },
      { userId: "d", entryId: "ed", team: "dire", role: "support" },
      { userId: "e", entryId: "ee", team: "dire", role: "support_dedicated" },
    ]);
  });

  it("sem saída, devolve null", () => {
    expect(atribuirFuncoes([{ userId: "a", entryId: "ea", roles: [] }], TODAS, "radiant")).toBeNull();
  });
});

describe("força e chance de vitória", () => {
  it("a força vem da medalha real da Valve, no meio da estrela", () => {
    expect(forcaDaMedalha(80, null)).toBe(5620);
    expect(forcaDaMedalha(75, null)).toBe(5520);
    expect(forcaDaMedalha(53, null)).toBe(3465);
    expect(forcaDaMedalha(11, null)).toBe(77);
  });

  it("sem medalha legível, vale o MMR de fila; sem nada, 1.000", () => {
    expect(forcaDaMedalha(null, 4200)).toBe(4200);
    expect(forcaDaMedalha(0, null)).toBe(1000);
  });

  it("times iguais têm 50% cada; 400 de média a mais dá 91%", () => {
    expect(chanceDeVitoria([3000, 3000], [3000, 3000])).toEqual({ a: 50, b: 50 });
    expect(chanceDeVitoria([3400, 3400], [3000, 3000])).toEqual({ a: 91, b: 9 });
  });

  it("as duas chances sempre somam 100", () => {
    for (const [a, b] of [[[5620, 77], [3465, 3000]], [[1000], [1001]], [[4000, 4100, 3900], [2000, 6000, 4000]]] as const) {
      const c = chanceDeVitoria([...a], [...b])!;
      expect(c.a + c.b).toBe(100);
    }
  });

  it("time vazio não tem chance calculada", () => {
    expect(chanceDeVitoria([], [3000])).toBeNull();
  });
});
