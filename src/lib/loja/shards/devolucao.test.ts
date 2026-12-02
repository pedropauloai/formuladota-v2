import { describe, expect, it } from "vitest";
import { PRAZO_DE_ARREPENDIMENTO_MS, avaliarDevolucao, menorSaldoDesde, prazoDaDevolucao, type CompraDeShards } from "./devolucao";

const PAGO = "2026-12-02T15:00:00.000Z";
const compra = (extra: Partial<CompraDeShards> = {}): CompraDeShards => ({
  id: "c1",
  shards: 1000,
  valorCents: 1000,
  status: "pago",
  pagoEm: PAGO,
  menorSaldoDesde: 1000,
  devolucaoEmAndamento: false,
  ...extra,
});
const depois = (ms: number) => new Date(Date.parse(PAGO) + ms);
const HORA = 60 * 60 * 1000;

describe("prazo do arrependimento", () => {
  it("são 7 dias corridos (168 horas) depois do pagamento", () => {
    expect(PRAZO_DE_ARREPENDIMENTO_MS).toBe(168 * HORA);
    expect(prazoDaDevolucao(PAGO).toISOString()).toBe("2026-12-09T15:00:00.000Z");
  });
});

describe("avaliarDevolucao", () => {
  it("pacote pago, no prazo e nunca usado volta inteiro", () => {
    expect(avaliarDevolucao(compra(), depois(2 * HORA))).toEqual({ pode: true, ate: new Date("2026-12-09T15:00:00.000Z") });
  });

  it("vale até o último milissegundo dos 7 dias, e não depois", () => {
    expect(avaliarDevolucao(compra(), depois(PRAZO_DE_ARREPENDIMENTO_MS)).pode).toBe(true);
    expect(avaliarDevolucao(compra(), depois(PRAZO_DE_ARREPENDIMENTO_MS + 1))).toEqual({ pode: false, motivo: "prazo" });
  });

  it("pacote usado, mesmo em parte, não volta pelo site", () => {
    expect(avaliarDevolucao(compra({ menorSaldoDesde: 999 }), depois(HORA))).toEqual({ pode: false, motivo: "gasto" });
    expect(avaliarDevolucao(compra({ menorSaldoDesde: null }), depois(HORA))).toEqual({ pode: false, motivo: "gasto" });
  });

  it("pacote já devolvido ou que não está pago não volta", () => {
    expect(avaliarDevolucao(compra({ status: "reembolsado" }), depois(HORA))).toEqual({ pode: false, motivo: "devolvido" });
    expect(avaliarDevolucao(compra({ status: "em_revisao" }), depois(HORA))).toEqual({ pode: false, motivo: "status" });
    expect(avaliarDevolucao(compra({ status: "pago", pagoEm: null }), depois(HORA))).toEqual({ pode: false, motivo: "status" });
  });

  it("devolução já começada segue, mesmo depois do prazo: o próximo toque termina o estorno", () => {
    expect(avaliarDevolucao(compra({ devolucaoEmAndamento: true, menorSaldoDesde: 0 }), depois(PRAZO_DE_ARREPENDIMENTO_MS + HORA))).toEqual({ pode: false, motivo: "andamento" });
  });
});

describe("menorSaldoDesde", () => {
  // Linhas do extrato na ordem em que entraram (id crescente); o valor é o Shards de cada uma.
  const linhas = (valores: number[]) => valores.map((shards, i) => ({ id: i + 1, shards }));

  it("tinha 2.000 ganhos, comprou 1.000 e trocou 1.500: o pacote ficou intacto", () => {
    // 2.000 ganhos (linha 1), pacote (linha 2), troca (linha 3): saldo 2.000, 3.000, 1.500.
    expect(menorSaldoDesde(linhas([2000, 1000, -1500]), 2)).toBe(1500);
  });

  it("comprou com saldo zero e trocou tudo: o pacote foi gasto", () => {
    expect(menorSaldoDesde(linhas([1000, -1000]), 1)).toBe(0);
  });

  it("ganhar depois não desgasta o pacote", () => {
    expect(menorSaldoDesde(linhas([1000, -1000, 1000]), 1)).toBe(0);
  });

  it("dois pacotes e uma troca: o mais antigo ainda tem 500 no saldo, o mais novo não", () => {
    const extrato = linhas([1000, 1000, -1500]);
    expect(menorSaldoDesde(extrato, 1)).toBe(500);
    expect(menorSaldoDesde(extrato, 2)).toBe(500);
  });

  it("linha da compra que não está no extrato devolve null", () => {
    expect(menorSaldoDesde(linhas([1000]), 9)).toBeNull();
  });

  it("a ordem é a de entrada no extrato, mesmo que as linhas cheguem embaralhadas", () => {
    expect(menorSaldoDesde([{ id: 3, shards: -1500 }, { id: 1, shards: 2000 }, { id: 2, shards: 1000 }], 2)).toBe(1500);
  });
});
