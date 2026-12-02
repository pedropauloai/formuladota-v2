import { describe, expect, it } from "vitest";
import { filtrarPedidos, filtrarPessoas, pedidosDe, statusDaUrl, totaisDe, type PedidoAuditoria, type PessoaVista } from "./modelo";

function pedido(over: Partial<PedidoAuditoria>): PedidoAuditoria {
  return {
    id: "pedido-1",
    criado_em: "2026-11-26T20:34:25+00:00",
    pago_em: null,
    produto: "Vaga na party da live",
    opcao: "1 partida",
    quantidade: 1,
    valor_cents: 1500,
    metodo: "pix",
    status: "pago",
    mp_id: null,
    avisado: true,
    entregue_em: null,
    utm_source: null,
    referrer_host: null,
    doacao: false,
    pixFora: null,
    ...over,
  };
}

function pessoa(over: Partial<PessoaVista>): PessoaVista {
  return {
    chave: "u1",
    user_id: "u1",
    admin: false,
    nome: "Nome no pedido",
    email: "um@teste.com",
    whatsapp: "5531999998888",
    pago_cents: 0,
    doado_cents: 0,
    reembolsado_cents: 0,
    pedidos_pagos: 0,
    doacoes: 0,
    pedidos: 0,
    primeira_compra: null,
    ultima_compra: null,
    partidas_compradas: 0,
    partidas_doacao: 0,
    partidas_jogadas: 0,
    ultima_partida: null,
    saldo: 0,
    ultima_atividade: null,
    lista: [],
    nomeVisto: "Jogador Um",
    avatarUrl: null,
    ...over,
  };
}

const PAGOU = pessoa({ chave: "u1", pedidos_pagos: 1, pago_cents: 2500, saldo: 2, lista: [pedido({ id: "a1", mp_id: "137845092" })] });
const REEMBOLSO = pessoa({ chave: "u2", user_id: "u2", nomeVisto: "Ação Dois", reembolsado_cents: 1500, lista: [pedido({ id: "a2", status: "reembolsado", criado_em: "2026-11-27T10:00:00+00:00" })] });
const SO_PIX = pessoa({ chave: "u3", user_id: "u3", nomeVisto: "Três", whatsapp: null, lista: [pedido({ id: "a3", status: "expirado", criado_em: "2026-11-20T10:00:00+00:00" })] });
const CORTESIA = pessoa({ chave: "u4", user_id: "u4", nomeVisto: "Quatro", nome: null, email: null, whatsapp: null, saldo: 1 });
const TODAS = [PAGOU, REEMBOLSO, SO_PIX, CORTESIA];
// Doação da live convertida em partidas (Pix de fora com origem doacao): não é venda, mas a pessoa aparece.
const DOADOR = pessoa({
  chave: "u5",
  user_id: "u5",
  nomeVisto: "Cinco",
  doado_cents: 100000,
  doacoes: 2,
  pedidos: 2,
  partidas_doacao: 82,
  saldo: 82,
  lista: [pedido({ id: "a5", metodo: "pix_fora", valor_cents: 50000, doacao: true })],
});

describe("filtrarPessoas", () => {
  it("por padrão mostra quem pagou ou teve reembolso", () => {
    expect(filtrarPessoas(TODAS, { busca: "", todos: false }).map((p) => p.chave)).toEqual(["u1", "u2"]);
  });

  it("por padrão mostra também quem doou", () => {
    expect(filtrarPessoas([...TODAS, DOADOR], { busca: "", todos: false }).map((p) => p.chave)).toEqual(["u1", "u2", "u5"]);
  });

  it("todos inclui quem só gerou Pix e quem só ganhou cortesia", () => {
    expect(filtrarPessoas(TODAS, { busca: "", todos: true })).toHaveLength(4);
  });

  it("busca sem acento e sem diferenciar maiúscula", () => {
    expect(filtrarPessoas(TODAS, { busca: "acao", todos: true }).map((p) => p.chave)).toEqual(["u2"]);
  });

  it("acha pelo código do pagamento no Mercado Pago e pelo e-mail", () => {
    expect(filtrarPessoas(TODAS, { busca: "137845092", todos: true }).map((p) => p.chave)).toEqual(["u1"]);
    expect(filtrarPessoas(TODAS, { busca: "UM@TESTE", todos: false }).map((p) => p.chave)).toEqual(["u1", "u2"]);
  });

  it("acha pelo WhatsApp digitado com máscara", () => {
    expect(filtrarPessoas([PAGOU, SO_PIX], { busca: "(31) 99999-8888", todos: true }).map((p) => p.chave)).toEqual(["u1"]);
  });
});

describe("pedidos", () => {
  it("junta os pedidos de todos, do mais novo ao mais velho, com a origem", () => {
    const linhas = pedidosDe(TODAS);
    expect(linhas.map((l) => l.id)).toEqual(["a2", "a1", "a3"]);
    expect(linhas[0]?.origem).toBe("direto");
    expect(linhas[0]?.pessoa.chave).toBe("u2");
  });

  it("filtra pelo status e busca pelo produto", () => {
    const linhas = pedidosDe(TODAS);
    expect(filtrarPedidos(linhas, { busca: "", status: "expirado" }).map((l) => l.id)).toEqual(["a3"]);
    expect(filtrarPedidos(linhas, { busca: "vaga na party", status: "todos" })).toHaveLength(3);
  });

  it("status da URL que não existe vira todos", () => {
    expect(statusDaUrl("pendente")).toBe("pendente");
    expect(statusDaUrl("qualquer")).toBe("todos");
    expect(statusDaUrl(undefined)).toBe("todos");
  });
});

describe("totaisDe", () => {
  it("soma o pago, o reembolsado e o saldo da lista mostrada", () => {
    expect(totaisDe([PAGOU, REEMBOLSO, CORTESIA])).toEqual({ pessoas: 3, pagoCents: 2500, doadoCents: 0, reembolsadoCents: 1500, pedidosPagos: 1, saldo: 3 });
  });

  it("soma a doação à parte do que foi pago", () => {
    expect(totaisDe([PAGOU, DOADOR])).toEqual({ pessoas: 2, pagoCents: 2500, doadoCents: 100000, reembolsadoCents: 0, pedidosPagos: 1, saldo: 84 });
  });
});
