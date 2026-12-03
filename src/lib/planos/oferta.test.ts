import { describe, expect, it } from "vitest";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { PRECO_PARTIDA_SHARDS, PRECO_POR_RARIDADE } from "@/lib/loja/shards/trocas";
import { contaDoAnual, oQueOBonusCompra } from "./oferta";

describe("a conta do anual", () => {
  it("com o preço de hoje: paga 10 mensalidades, leva 12 meses e poupa 2", () => {
    expect(contaDoAnual()).toEqual({
      mesesPagos: 10,
      mesesLevados: 12,
      mesesGratis: 2,
      totalNoMensalCents: 107880,
      economiaCents: 17980,
    });
  });

  it("o total no mensal menos a economia é o preço do anual, sem centavo sobrando", () => {
    const conta = contaDoAnual();
    expect(conta).not.toBeNull();
    expect(conta!.totalNoMensalCents - conta!.economiaCents).toBe(BATTLEPASS.annualCents);
    expect(conta!.mesesPagos * BATTLEPASS.priceCents).toBe(BATTLEPASS.annualCents);
  });

  it("anual que não é um número inteiro de mensalidades não vira promessa de meses grátis", () => {
    expect(contaDoAnual(8990, 90000)).toBeNull();
  });

  it("anual que custa 12 mensalidades ou mais não tem conta a mostrar", () => {
    expect(contaDoAnual(8990, 8990 * 12)).toBeNull();
    expect(contaDoAnual(8990, 8990 * 13)).toBeNull();
  });

  it("segue outro preço inteiro: 11 mensalidades dão 1 mês grátis", () => {
    expect(contaDoAnual(5000, 55000)).toEqual({
      mesesPagos: 11,
      mesesLevados: 12,
      mesesGratis: 1,
      totalNoMensalCents: 60000,
      economiaCents: 5000,
    });
  });
});

describe("o que o bônus do mês compra", () => {
  it("a partida no time do PPA vem primeiro e cabe num mês de bônus", () => {
    const [partida] = oQueOBonusCompra();
    expect(partida).toEqual({ chave: "partida", shards: PRECO_PARTIDA_SHARDS, meses: 1 });
  });

  it("cada raridade da coleção pede os meses de bônus que a tabela de trocas manda", () => {
    expect(oQueOBonusCompra().slice(1)).toEqual([
      { chave: "comum", shards: 1000, meses: 1 },
      { chave: "raro", shards: 2000, meses: 2 },
      { chave: "epico", shards: 3000, meses: 2 },
      { chave: "lendario", shards: 4000, meses: 3 },
      { chave: "imortal", shards: 5000, meses: 4 },
    ]);
  });

  it("os preços são os da tabela de trocas, a mesma que o banco cobra", () => {
    for (const troca of oQueOBonusCompra().slice(1)) {
      expect(troca.shards).toBe(PRECO_POR_RARIDADE[troca.chave as keyof typeof PRECO_POR_RARIDADE]);
    }
  });

  it("um bônus maior encurta a espera; um bônus inválido não promete nada", () => {
    expect(oQueOBonusCompra(5000).every((t) => t.meses === 1)).toBe(true);
    expect(oQueOBonusCompra(0)).toEqual([]);
    expect(oQueOBonusCompra(-10)).toEqual([]);
  });
});
