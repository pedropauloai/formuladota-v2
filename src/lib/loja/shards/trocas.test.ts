import { describe, expect, it } from "vitest";
import { PRECO_PARTIDA_SHARDS, PRECO_POR_RARIDADE, TIPOS_DE_TROCA, estadoDaTroca, precoDoCosmetico } from "./trocas";
import { SHARDS_POR_REAL } from "./pacotes";

describe("preço das trocas", () => {
  it("uma partida na party custa 1.500 Shards, o mesmo que R$ 15 na escala", () => {
    expect(PRECO_PARTIDA_SHARDS).toBe(1500);
    expect(PRECO_PARTIDA_SHARDS / SHARDS_POR_REAL).toBe(15);
  });

  it("cosmético vai de 1.000 a 5.000 pela raridade", () => {
    expect(PRECO_POR_RARIDADE).toEqual({ comum: 1000, raro: 2000, epico: 3000, lendario: 4000, imortal: 5000 });
    for (const preco of Object.values(PRECO_POR_RARIDADE)) {
      expect(preco).toBeGreaterThanOrEqual(1000);
      expect(preco).toBeLessThanOrEqual(5000);
    }
  });

  it("mérito só se troca com permissão explícita; grátis e exclusivo de plano não se trocam", () => {
    expect(precoDoCosmetico({ rarity: "lendario", trocaShards: true, requirement: { kind: "merito", tier: "lendario" } })).toBe(4000);
    expect(precoDoCosmetico({ rarity: "raro", trocaShards: true, requirement: { kind: "merito", minLevel: 6 } })).toBe(2000);
    expect(precoDoCosmetico({ rarity: "raro", trocaShards: false, requirement: { kind: "merito", minLevel: 6 } })).toBeNull();
    expect(precoDoCosmetico({ rarity: "comum", trocaShards: true, requirement: { kind: "free" } })).toBeNull();
    expect(precoDoCosmetico({ rarity: "imortal", trocaShards: true, requirement: { kind: "locked" } })).toBeNull();
  });

  it("lugar na frente da fila nunca se vende: só existem a partida e o cosmético", () => {
    expect([...TIPOS_DE_TROCA]).toEqual(["partida", "cosmetico"]);
  });
});

describe("estadoDaTroca", () => {
  it("item que a pessoa já tem não se troca", () => {
    expect(estadoDaTroca({ preco: 2000, saldo: 9000, jaTem: true })).toEqual({ tipo: "tem" });
  });

  it("com saldo, troca; sem saldo, diz quanto falta", () => {
    expect(estadoDaTroca({ preco: 1500, saldo: 1500, jaTem: false })).toEqual({ tipo: "trocar" });
    expect(estadoDaTroca({ preco: 1500, saldo: 1200, jaTem: false })).toEqual({ tipo: "falta", faltam: 300 });
  });

  it("visitante (sem saldo lido) vê o botão que leva ao login", () => {
    expect(estadoDaTroca({ preco: 1500, saldo: null, jaTem: false })).toEqual({ tipo: "entrar" });
  });

  it("item fora da venda não mostra botão", () => {
    expect(estadoDaTroca({ preco: null, saldo: 9000, jaTem: false })).toEqual({ tipo: "fora" });
  });
});
