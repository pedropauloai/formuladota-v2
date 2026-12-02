import { describe, expect, it } from "vitest";
import { janelaDoPeriodo, normalizarLinha, periodoPago, situacaoDoPedido, vodValido, type Janela, type PedidoLike } from "./live";
import { benefitsStartAt, type ContractPayment } from "@/lib/battlepass/contract";

const DIA = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();
const D0 = Date.parse("2026-12-01T15:00:00.000Z");
const dia = (n: number) => new Date(D0 + n * DIA);

describe("a janela da análise na live: uma por período de 30 dias pago", () => {
  it("mensal (Pix de 30 dias): uma janela, o período inteiro", () => {
    const periodo = { inicio: iso(D0), fim: iso(D0 + 30 * DIA) };
    for (const n of [0, 15, 29.9]) {
      expect(janelaDoPeriodo(periodo, dia(n))).toEqual({ inicio: iso(D0), fim: iso(D0 + 30 * DIA), indice: 1, total: 1 });
    }
  });

  it("mensal no cartão (de 28 a 59 dias): continua uma janela só, até o fim do período", () => {
    expect(janelaDoPeriodo({ inicio: iso(D0), fim: iso(D0 + 31 * DIA) }, dia(30.5))).toEqual({ inicio: iso(D0), fim: iso(D0 + 31 * DIA), indice: 1, total: 1 });
    expect(janelaDoPeriodo({ inicio: iso(D0), fim: iso(D0 + 28 * DIA) }, dia(27))).toEqual({ inicio: iso(D0), fim: iso(D0 + 28 * DIA), indice: 1, total: 1 });
    expect(janelaDoPeriodo({ inicio: iso(D0), fim: iso(D0 + 45 * DIA) }, dia(40))).toMatchObject({ indice: 1, total: 1 });
  });

  it("anual (365 dias): 12 janelas de 30 dias contadas do começo, a última com o resto", () => {
    const periodo = { inicio: iso(D0), fim: iso(D0 + 365 * DIA) };
    expect(janelaDoPeriodo(periodo, dia(0))).toEqual({ inicio: iso(D0), fim: iso(D0 + 30 * DIA), indice: 1, total: 12 });
    expect(janelaDoPeriodo(periodo, dia(29.9))).toMatchObject({ indice: 1 });
    expect(janelaDoPeriodo(periodo, dia(30))).toEqual({ inicio: iso(D0 + 30 * DIA), fim: iso(D0 + 60 * DIA), indice: 2, total: 12 });
    expect(janelaDoPeriodo(periodo, dia(95))).toEqual({ inicio: iso(D0 + 90 * DIA), fim: iso(D0 + 120 * DIA), indice: 4, total: 12 });
    expect(janelaDoPeriodo(periodo, dia(329.9))).toMatchObject({ indice: 11 });
    expect(janelaDoPeriodo(periodo, dia(330))).toEqual({ inicio: iso(D0 + 330 * DIA), fim: iso(D0 + 365 * DIA), indice: 12, total: 12 });
    expect(janelaDoPeriodo(periodo, dia(364.9))).toMatchObject({ indice: 12 });
  });

  it("na folga do cartão (o período acabou e a renovação não chegou), fica na última janela: nada de direito novo", () => {
    expect(janelaDoPeriodo({ inicio: iso(D0), fim: iso(D0 + 30 * DIA) }, dia(32))).toEqual({ inicio: iso(D0), fim: iso(D0 + 30 * DIA), indice: 1, total: 1 });
    expect(janelaDoPeriodo({ inicio: iso(D0), fim: iso(D0 + 365 * DIA) }, dia(366))).toMatchObject({ indice: 12 });
  });
});

describe("o período pago que vale agora", () => {
  const pago = (inicio: number, fim: number, status = "pago") => ({ status, periodStart: iso(D0 + inicio * DIA), periodEnd: iso(D0 + fim * DIA) });

  it("o pagamento pago mais recente que já começou; o Pix pago adiantado ainda não vale", () => {
    const pagamentos = [pago(0, 30), pago(30, 60), pago(60, 90)];
    expect(periodoPago(pagamentos, [], dia(45))).toEqual({ inicio: iso(D0 + 30 * DIA), fim: iso(D0 + 60 * DIA) });
  });

  it("pagamento devolvido, pendente ou sem período não conta", () => {
    const pagamentos = [pago(0, 30), pago(10, 40, "reembolsado"), pago(10, 40, "pendente"), { status: "pago", periodStart: null, periodEnd: null }];
    expect(periodoPago(pagamentos, [], dia(15))).toEqual({ inicio: iso(D0), fim: iso(D0 + 30 * DIA) });
  });

  it("o anual pago vale o ano inteiro", () => {
    expect(periodoPago([pago(0, 365)], [], dia(200))).toEqual({ inicio: iso(D0), fim: iso(D0 + 365 * DIA) });
  });

  it("sem pagamento, a própria assinatura (o Battlepass criado à mão, como o de teste)", () => {
    const assinaturas = [{ status: "authorized", startedAt: iso(D0), nextPaymentDate: iso(D0 + 30 * DIA) }];
    expect(periodoPago([], assinaturas, dia(3))).toEqual({ inicio: iso(D0), fim: iso(D0 + 30 * DIA) });
  });

  it("assinatura sem a data de começo: os 30 dias antes do fim", () => {
    const assinaturas = [{ status: "cancelled", startedAt: null, nextPaymentDate: iso(D0 + 30 * DIA) }];
    expect(periodoPago([], assinaturas, dia(3))).toEqual({ inicio: iso(D0), fim: iso(D0 + 30 * DIA) });
  });

  it("sem pagamento e sem assinatura que valha: nenhum período", () => {
    expect(periodoPago([], [{ status: "pending", startedAt: iso(D0), nextPaymentDate: null }], dia(3))).toBeNull();
    expect(periodoPago([], [], dia(3))).toBeNull();
  });
});

describe("a situação do pedido de quem assina", () => {
  const janela: Janela = { inicio: iso(D0), fim: iso(D0 + 30 * DIA), indice: 1, total: 1 };
  const pedido = (status: PedidoLike["status"], inicioDaJanela: number): PedidoLike => ({ status, periodoInicio: iso(D0 + inicioDaJanela * DIA) });

  it("sem o Battlepass ativo não pede", () => {
    expect(situacaoDoPedido({ ativo: false, janela, pedidos: [] })).toEqual({ pode: false, bloqueio: "sem_battlepass", janela });
    expect(situacaoDoPedido({ ativo: true, janela: null, pedidos: [] })).toEqual({ pode: false, bloqueio: "sem_battlepass", janela: null });
  });

  it("sem pedido no período, pode pedir até o fim da janela", () => {
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [] })).toEqual({ pode: true, bloqueio: null, janela });
  });

  it("com um pedido na fila, não abre outro, nem no período seguinte", () => {
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [pedido("na_fila", 0)] })).toMatchObject({ pode: false, bloqueio: "pedido_aberto" });
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [pedido("na_fila", -30)] })).toMatchObject({ pode: false, bloqueio: "pedido_aberto" });
  });

  it("analisada neste período: o próximo pedido só na próxima janela", () => {
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [pedido("analisada", 0)] })).toEqual({ pode: false, bloqueio: "periodo_usado", janela });
  });

  it("analisada no período anterior: pode pedir de novo", () => {
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [pedido("analisada", -30)] })).toMatchObject({ pode: true, bloqueio: null });
  });

  it("a recusa devolve o direito do período", () => {
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [pedido("recusada", 0), pedido("recusada", 0)] })).toMatchObject({ pode: true, bloqueio: null });
  });

  it("no anual, a análise da janela 1 não gasta a da janela 2", () => {
    const anual = { inicio: iso(D0), fim: iso(D0 + 365 * DIA) };
    const segunda = janelaDoPeriodo(anual, dia(31));
    expect(situacaoDoPedido({ ativo: true, janela: segunda, pedidos: [pedido("analisada", 0)] })).toMatchObject({ pode: true, bloqueio: null });
    expect(situacaoDoPedido({ ativo: true, janela: segunda, pedidos: [pedido("analisada", 30)] })).toMatchObject({ pode: false, bloqueio: "periodo_usado" });
  });

  it("antes do 8º dia da assinatura nova, não pede e diz quando o direito começa", () => {
    const liberaEm = iso(D0 + 7 * DIA);
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [], liberaEm })).toEqual({ pode: false, bloqueio: "carencia", janela, liberaEm });
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [], liberaEm: null })).toMatchObject({ pode: true, bloqueio: null });
  });

  it("sem o Battlepass, o bloqueio continua o de quem não assina, mesmo na carência", () => {
    expect(situacaoDoPedido({ ativo: false, janela, pedidos: [], liberaEm: iso(D0 + 7 * DIA) })).toMatchObject({ bloqueio: "sem_battlepass" });
  });

  it("na volta depois de vencer, a análise espera o 8º dia da assinatura nova; a renovação não espera", () => {
    const pagamento = (dia0: number, over: Partial<ContractPayment> = {}): ContractPayment => ({
      id: `pag-${dia0}`, subscriptionId: "sub-pix", method: "pix", status: "pago",
      paidAt: iso(D0 + dia0 * DIA), periodEnd: iso(D0 + (dia0 + 30) * DIA), refundRequestedAt: null, ...over,
    });
    const volta = [pagamento(-60), pagamento(0)];
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [], liberaEm: benefitsStartAt(volta, dia(3)) })).toMatchObject({ bloqueio: "carencia", liberaEm: iso(D0 + 7 * DIA) });
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [], liberaEm: benefitsStartAt(volta, dia(8)) })).toMatchObject({ pode: true });
    const renovacao = [pagamento(-30, { method: "cartao", subscriptionId: "sub-cartao" }), pagamento(0, { method: "cartao", subscriptionId: "sub-cartao" })];
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [], liberaEm: benefitsStartAt(renovacao, dia(1)) })).toMatchObject({ pode: true });
  });

  it("o horário do banco com microssegundos conta como o mesmo começo de janela", () => {
    const doBanco = { status: "analisada" as const, periodoInicio: "2026-12-01T15:00:00.000417+00:00" };
    expect(situacaoDoPedido({ ativo: true, janela, pedidos: [doBanco] })).toMatchObject({ bloqueio: "periodo_usado" });
  });
});

describe("o texto do pedido e da decisão", () => {
  it("a linha do pedido vira uma linha só, sem espaço sobrando, e vazia vira nada", () => {
    expect(normalizarLinha("  olha  a minha\nrota \t até os 10  ")).toBe("olha a minha rota até os 10");
    expect(normalizarLinha("   \n ")).toBeNull();
    expect(normalizarLinha(undefined)).toBeNull();
  });

  it("o link do VOD é https e cabe na coluna", () => {
    expect(vodValido("https://www.youtube.com/watch?v=abc&t=3600s")).toBe(true);
    expect(vodValido("http://youtube.com/watch?v=abc")).toBe(false);
    expect(vodValido("javascript:alert(1)")).toBe(false);
    expect(vodValido("https://exemplo.com/com espaço")).toBe(false);
    expect(vodValido(`https://x.com/${"a".repeat(500)}`)).toBe(false);
  });
});
