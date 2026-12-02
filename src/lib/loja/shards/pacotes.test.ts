import { describe, expect, it } from "vitest";
import { PACOTES_APROVADOS, SHARDS_POR_REAL, bonusDoPacote, bonusEmShards, paraPacote, shardsDoPacote, shardsSemBonus } from "./pacotes";

describe("escala dos Shards", () => {
  it("R$ 1 vale 100 Shards (1 centavo, 1 Shard)", () => {
    expect(SHARDS_POR_REAL).toBe(100);
    expect(shardsSemBonus(100)).toBe(100);
    expect(shardsSemBonus(1500)).toBe(1500);
  });
});

describe("shardsDoPacote", () => {
  it("os três pacotes aprovados pelo PPA", () => {
    expect(shardsDoPacote(1000, 0)).toBe(1000);
    expect(shardsDoPacote(2500, 10)).toBe(2750);
    expect(shardsDoPacote(5000, 20)).toBe(6000);
  });

  it("o bônus nunca arredonda para cima", () => {
    expect(shardsDoPacote(999, 10)).toBe(1098);
  });

  it("recusa preço ou bônus fora do lugar", () => {
    expect(() => shardsDoPacote(0, 0)).toThrow();
    expect(() => shardsDoPacote(1000, -5)).toThrow();
    expect(() => shardsDoPacote(10.5, 0)).toThrow();
  });
});

describe("bonusDoPacote e bonusEmShards", () => {
  it("diz o bônus de cada pacote aprovado", () => {
    expect(bonusDoPacote(1000, 1000)).toBe(0);
    expect(bonusDoPacote(2500, 2750)).toBe(10);
    expect(bonusDoPacote(5000, 6000)).toBe(20);
    expect(bonusEmShards(2500, 2750)).toBe(250);
    expect(bonusEmShards(5000, 6000)).toBe(1000);
  });

  it("o pacote de R$ 50 dá 1.000 Shards a mais que cinco de R$ 10", () => {
    expect(shardsDoPacote(5000, 20) - 5 * shardsDoPacote(1000, 0)).toBe(1000);
  });
});

describe("paraPacote", () => {
  const linha = { id: "v1", slug: "pacote-2750", label: "2.750 Shards", price_cents: 2500, shards: 2750 };

  it("monta o pacote da tela a partir da opção do banco", () => {
    expect(paraPacote(linha)).toEqual({ id: "v1", slug: "pacote-2750", label: "2.750 Shards", precoCents: 2500, shards: 2750, bonusPct: 10, bonusShards: 250 });
  });

  it("opção sem Shards, com menos Shards que o valor pago ou com número quebrado fica fora", () => {
    expect(paraPacote({ ...linha, shards: null })).toBeNull();
    expect(paraPacote({ ...linha, shards: 2499 })).toBeNull();
    expect(paraPacote({ ...linha, shards: 2750.5 })).toBeNull();
  });

  it("os pacotes aprovados batem com a conta da escala e do bônus", () => {
    expect(PACOTES_APROVADOS.map((p) => shardsDoPacote(p.precoCents, p.bonusPct))).toEqual([1000, 2750, 6000]);
  });
});
