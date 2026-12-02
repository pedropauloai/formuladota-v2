import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO } from "./regras";
import { compilarLista } from "./palavras";
import { extrairEvidencias, segundosDesconectado, type JogadorDaPartida } from "./evidencia";

const lista = compilarLista(["lixo", "se mata"]);
const jogador = (slot: number, leaver: number | null, raw: JogadorDaPartida["raw"] = { duration: 2400 }): JogadorDaPartida => ({
  userId: `u${slot}`,
  playerSlot: slot,
  leaverStatus: leaver,
  raw,
});
const extrair = (jogadores: JogadorDaPartida[], chat: unknown = null) => extrairEvidencias({ jogadores, chat, config: CONFIG_PADRAO, lista });
const queda = (inicio: number, fim: number | null) => [
  { type: "connection_log", event: "disconnect", time: inicio },
  ...(fim === null ? [] : [{ type: "connection_log", event: "reconnect", time: fim }]),
];

describe("saída marcada pela Valve", () => {
  it("saída 3 (clicou em abandonar) vira abandono que pune sozinho", () => {
    expect(extrair([jogador(0, 3)])).toEqual([{ userId: "u0", tipo: "saida_valve", motivo: "abandono", automatica: true, detalhe: { saida: 3 } }]);
  });

  it("saída 2 (desconectou por mais de 5 minutos) também é abandono automático", () => {
    expect(extrair([jogador(1, 2)])).toMatchObject([{ motivo: "abandono", automatica: true, detalhe: { saida: 2 } }]);
  });

  it("saída 4 vira AFK automático", () => {
    expect(extrair([jogador(2, 4)])).toMatchObject([{ tipo: "saida_valve", motivo: "afk", automatica: true }]);
  });

  it("saída 1 (desconectado no fim, sem abandono) vira desconexão automática", () => {
    expect(extrair([jogador(3, 1)])).toMatchObject([{ tipo: "saida_valve", motivo: "desconexao", automatica: true, detalhe: { saida: 1 } }]);
  });

  it("saída 5 e 6 (não entrou) viram abandono para o PPA decidir", () => {
    expect(extrair([jogador(128, 5), jogador(129, 6)])).toMatchObject([
      { userId: "u128", motivo: "abandono", automatica: false, detalhe: { saida: 5 } },
      { userId: "u129", motivo: "abandono", automatica: false, detalhe: { saida: 6 } },
    ]);
  });

  it("saída 0 ou desconhecida não gera nada", () => {
    expect(extrair([jogador(0, 0), jogador(1, null)])).toEqual([]);
  });
});

describe("desconexão com volta", () => {
  it("soma o tempo fora entre cada queda e a volta", () => {
    expect(segundosDesconectado([...queda(100, 160), ...queda(500, 570)], 2400)).toEqual({ segundos: 130, quedas: 2 });
  });

  it("queda sem volta conta até o fim da partida", () => {
    expect(segundosDesconectado(queda(2300, null), 2400)).toEqual({ segundos: 100, quedas: 1 });
  });

  it("registro estranho (fora de ordem, sem tempo) não quebra", () => {
    expect(segundosDesconectado([{ event: "reconnect", time: 10 }, { event: "disconnect" }, "lixo"], 2400)).toEqual({ segundos: 0, quedas: 0 });
    expect(segundosDesconectado(null, 2400)).toEqual({ segundos: 0, quedas: 0 });
  });

  it("2 minutos ou mais fora vira desconexão automática; queda de segundos, nada", () => {
    const longa = jogador(4, 0, { duration: 2400, connection_log: queda(1000, 1130) });
    const curta = jogador(3, 0, { duration: 2400, connection_log: queda(1065, 1066) });
    expect(extrair([longa, curta])).toEqual([
      { userId: "u4", tipo: "desconexao", motivo: "desconexao", automatica: true, detalhe: { segundos: 130, quedas: 1 } },
    ]);
  });

  it("quem saiu (saída 2 a 4) não ganha desconexão em dobro", () => {
    const saiu = jogador(0, 3, { duration: 2400, connection_log: queda(1000, null) });
    expect(extrair([saiu]).map((e) => e.tipo)).toEqual(["saida_valve"]);
  });
});

describe("chat", () => {
  const chat = [
    { type: "chat", player_slot: 130, slot: 7, key: "seu LIXO", time: 300 },
    { type: "chatwheel", player_slot: 130, slot: 7, key: "lixo", time: 310 },
    { type: "chat", player_slot: 130, slot: 7, key: "gg", time: 320 },
    { type: "chat", slot: 2, key: "vai, se mata", time: -30 },
    { type: "chat", player_slot: 131, key: "lixeira", time: 400 },
  ];

  it("mensagem com palavra da lista vira evidência para o PPA, com o trecho e a palavra", () => {
    const ev = extrair([jogador(130, 0), jogador(2, 0), jogador(131, 0)], chat);
    expect(ev).toEqual([
      { userId: "u2", tipo: "chat", motivo: "comunicacao_toxica", automatica: false, detalhe: { mensagens: [{ tempo: -30, texto: "vai, se mata", palavras: ["se mata"] }] } },
      { userId: "u130", tipo: "chat", motivo: "comunicacao_toxica", automatica: false, detalhe: { mensagens: [{ tempo: 300, texto: "seu LIXO", palavras: ["lixo"] }] } },
    ]);
  });

  it("chat que não é lista (nulo, objeto) não quebra", () => {
    expect(extrair([jogador(0, 0)], { erro: true })).toEqual([]);
  });

  it("guarda no máximo 20 mensagens por jogador", () => {
    const muitas = Array.from({ length: 30 }, (_, i) => ({ type: "chat", player_slot: 0, key: "lixo", time: i }));
    const [ev] = extrair([jogador(0, 0)], muitas);
    expect((ev?.detalhe.mensagens as unknown[]).length).toBe(20);
  });
});

describe("venda de itens", () => {
  it("3.000 ou mais de ouro de venda vira destruir item para o PPA", () => {
    expect(extrair([jogador(0, 0, { duration: 2400, gold_reasons: { "6": 3000, "12": 900 } })])).toEqual([
      { userId: "u0", tipo: "venda_itens", motivo: "destruir_item", automatica: false, detalhe: { ouro: 3000 } },
    ]);
  });

  it("abaixo do mínimo não gera nada", () => {
    expect(extrair([jogador(0, 0, { duration: 2400, gold_reasons: { "6": 2999 } })])).toEqual([]);
  });
});

describe("partida inteira", () => {
  it("jogador sem conta no site não gera evidência", () => {
    expect(extrair([{ userId: null, playerSlot: 0, leaverStatus: 3, raw: null }])).toEqual([]);
  });

  it("o caso real banido em julho (saída 1 e 6.482 de venda) aparece como desconexão e venda", () => {
    const julho = jogador(3, 1, { duration: 2267, connection_log: [], gold_reasons: { "0": 600, "1": -619, "6": 6482, "12": 3252 } });
    expect(extrair([julho]).map((e) => [e.tipo, e.motivo, e.automatica])).toEqual([
      ["saida_valve", "desconexao", true],
      ["venda_itens", "destruir_item", false],
    ]);
  });
});
