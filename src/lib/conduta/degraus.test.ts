import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO, DEGRAUS_PADRAO, DIA_MS, type Degrau } from "./regras";
import { contarDegraus, decidirAutomatica, decisaoDoDegrau, posicaoNaEscada, proximoDegrau, type EntradaHistorico } from "./degraus";

const AGORA = new Date("2026-12-02T12:00:00Z");
const diasAtras = (d: number) => new Date(AGORA.getTime() - d * DIA_MS);
const daqui = (d: number) => new Date(AGORA.getTime() + d * DIA_MS);
const entrada = (over: Partial<EntradaHistorico> = {}): EntradaHistorico => ({
  criadoEm: diasAtras(60),
  motivo: "atrapalhar",
  tolerancia: false,
  degrau: 1,
  revogado: false,
  ...over,
});

describe("degraus", () => {
  it("sem histórico, a primeira punição é o aviso do degrau 1", () => {
    expect(proximoDegrau([], DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA)).toEqual(DEGRAUS_PADRAO[0]);
  });

  it("cada punição que conta nos últimos 180 dias sobe um degrau", () => {
    expect(proximoDegrau([entrada()], DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA)).toMatchObject({ degrau: 2, punicao: "baixa_prioridade", partidas: 3 });
    expect(proximoDegrau([entrada(), entrada()], DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA)).toMatchObject({ degrau: 3, punicao: "suspensao", dias: 7 });
    expect(proximoDegrau([entrada(), entrada(), entrada()], DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA)).toMatchObject({ degrau: 4, punicao: "banimento" });
  });

  it("o último degrau é o teto", () => {
    const cinco = Array.from({ length: 5 }, () => entrada());
    expect(proximoDegrau(cinco, DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA).degrau).toBe(4);
  });

  it("tolerada, revogada e mais velha que a janela não contam", () => {
    const historico = [
      entrada({ tolerancia: true, degrau: null }),
      entrada({ revogado: true }),
      entrada({ criadoEm: diasAtras(181) }),
    ];
    expect(contarDegraus(historico, CONFIG_PADRAO, AGORA)).toBe(0);
    expect(proximoDegrau(historico, DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA).degrau).toBe(1);
  });

  it("a escada é a que vier do banco, na ordem dos degraus", () => {
    const curta: Degrau[] = [
      { degrau: 2, punicao: "banimento", partidas: null, dias: null },
      { degrau: 1, punicao: "suspensao", partidas: null, dias: 30 },
    ];
    expect(proximoDegrau([], curta, CONFIG_PADRAO, AGORA)).toMatchObject({ degrau: 1, punicao: "suspensao" });
    expect(proximoDegrau([entrada()], curta, CONFIG_PADRAO, AGORA)).toMatchObject({ degrau: 2, punicao: "banimento" });
  });

  it("sem degrau nenhum na tabela, recusa em vez de inventar punição", () => {
    expect(() => proximoDegrau([], [], CONFIG_PADRAO, AGORA)).toThrow();
  });
});

describe("decisão automática e tolerância", () => {
  const pesado = [entrada(), entrada(), entrada()];

  it("desconexão vira só aviso tolerado, mesmo com histórico pesado", () => {
    const d = decidirAutomatica({ motivo: "desconexao", saidaValve: 1 }, pesado, DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA);
    expect(d).toMatchObject({ punicao: "aviso", degrau: null, tolerancia: true, ate: null });
  });

  it("abandono por desconexão (saída 2) sem outro abandono em 30 dias vira aviso tolerado", () => {
    const historico = [entrada({ motivo: "afk", criadoEm: diasAtras(31) }), entrada({ motivo: "abandono", criadoEm: diasAtras(45) })];
    const d = decidirAutomatica({ motivo: "abandono", saidaValve: 2 }, historico, DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA);
    expect(d).toMatchObject({ punicao: "aviso", degrau: null, tolerancia: true });
  });

  it("o segundo abandono em 30 dias sobe degrau, mesmo que o primeiro tenha sido tolerado", () => {
    const historico = [entrada({ motivo: "abandono", tolerancia: true, degrau: null, criadoEm: diasAtras(10) }), entrada({ criadoEm: diasAtras(100) })];
    const d = decidirAutomatica({ motivo: "abandono", saidaValve: 2 }, historico, DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA);
    expect(d).toMatchObject({ punicao: "baixa_prioridade", degrau: 2, tolerancia: false, partidas: 3 });
  });

  it("AFK nos últimos 30 dias também tira o isolamento", () => {
    const historico = [entrada({ motivo: "afk", criadoEm: diasAtras(5) })];
    const d = decidirAutomatica({ motivo: "abandono", saidaValve: 2 }, historico, DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA);
    expect(d).toMatchObject({ degrau: 2, tolerancia: false });
  });

  it("abandono revogado não tira o isolamento", () => {
    const historico = [entrada({ motivo: "abandono", revogado: true, criadoEm: diasAtras(5) })];
    const d = decidirAutomatica({ motivo: "abandono", saidaValve: 2 }, historico, DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA);
    expect(d).toMatchObject({ punicao: "aviso", tolerancia: true });
  });

  it("abandono clicado (saída 3) não tem tolerância por padrão e sobe pela escada", () => {
    const historico = [entrada(), entrada()];
    const d = decidirAutomatica({ motivo: "abandono", saidaValve: 3 }, historico, DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA);
    expect(d).toMatchObject({ punicao: "suspensao", degrau: 3, tolerancia: false, dias: 7, ate: daqui(7) });
  });

  it("com a tolerância do clique ligada, o abandono clicado isolado também vira aviso", () => {
    const config = { ...CONFIG_PADRAO, toleranciaAbandonoClicado: true };
    const d = decidirAutomatica({ motivo: "abandono", saidaValve: 3 }, [entrada(), entrada()], DEGRAUS_PADRAO, config, AGORA);
    expect(d).toMatchObject({ punicao: "aviso", tolerancia: true });
  });

  it("AFK nunca tem tolerância", () => {
    expect(decidirAutomatica({ motivo: "afk", saidaValve: 4 }, [], DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA)).toMatchObject({
      punicao: "baixa_prioridade",
      degrau: 2,
      tolerancia: false,
    });
    expect(decidirAutomatica({ motivo: "afk", saidaValve: 4 }, [entrada()], DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA)).toMatchObject({
      punicao: "baixa_prioridade",
      degrau: 2,
    });
  });

  it("a decisão leva a contagem que ela viu, para o banco conferir na gravação", () => {
    expect(decidirAutomatica({ motivo: "afk", saidaValve: 4 }, [entrada(), entrada()], DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA).contagem).toBe(2);
  });
});

describe("degrau inicial (decisão do PPA de 02/12/2026)", () => {
  const sozinho = (motivo: "abandono" | "afk", saidaValve: number, historico: EntradaHistorico[] = [], config = CONFIG_PADRAO) =>
    decidirAutomatica({ motivo, saidaValve }, historico, DEGRAUS_PADRAO, config, AGORA);

  it("o abandono de propósito (saída 3) sem histórico já começa na baixa prioridade do degrau 2", () => {
    expect(sozinho("abandono", 3)).toMatchObject({ punicao: "baixa_prioridade", degrau: 2, tolerancia: false, partidas: 3, ate: daqui(7) });
  });

  it("o AFK sem histórico também começa no degrau 2", () => {
    expect(sozinho("afk", 4)).toMatchObject({ punicao: "baixa_prioridade", degrau: 2, tolerancia: false, partidas: 3 });
  });

  it("quem já está no degrau 2 ou acima segue a escada de onde está", () => {
    expect(sozinho("afk", 4, [entrada({ motivo: "abandono", degrau: 2 })])).toMatchObject({ punicao: "suspensao", degrau: 3, ate: daqui(7) });
    expect(sozinho("abandono", 3, [entrada({ motivo: "afk", degrau: 3 })])).toMatchObject({ punicao: "banimento", degrau: 4 });
  });

  it("depois de começar no degrau 2, a punição seguinte de qualquer motivo é o degrau 3", () => {
    expect(proximoDegrau([entrada({ motivo: "afk", degrau: 2 })], DEGRAUS_PADRAO, CONFIG_PADRAO, AGORA)).toMatchObject({ degrau: 3, punicao: "suspensao" });
  });

  it("o degrau inicial de cada saída vem da configuração", () => {
    expect(sozinho("afk", 4, [], { ...CONFIG_PADRAO, degrauInicialAfk: 3 })).toMatchObject({ punicao: "suspensao", degrau: 3 });
    expect(sozinho("abandono", 3, [], { ...CONFIG_PADRAO, degrauInicialAbandonoClicado: 1 })).toMatchObject({ punicao: "aviso", degrau: 1, tolerancia: false });
  });

  it("o abandono por queda que não é tolerado sobe a escada a partir do degrau 1, salvo outra configuração", () => {
    const outroAbandono = [entrada({ motivo: "abandono", tolerancia: true, degrau: null, criadoEm: diasAtras(10) })];
    expect(sozinho("abandono", 2, outroAbandono)).toMatchObject({ punicao: "aviso", degrau: 1, tolerancia: false });
    expect(sozinho("abandono", 2, outroAbandono, { ...CONFIG_PADRAO, degrauInicialAbandonoQueda: 2 })).toMatchObject({ punicao: "baixa_prioridade", degrau: 2 });
  });

  it("a queda isolada e a desconexão com volta continuam só aviso tolerado", () => {
    const config = { ...CONFIG_PADRAO, degrauInicialAbandonoQueda: 3, degrauInicialAfk: 3, degrauInicialAbandonoClicado: 3 };
    expect(sozinho("abandono", 2, [], config)).toMatchObject({ punicao: "aviso", degrau: null, tolerancia: true });
    expect(decidirAutomatica({ motivo: "desconexao", saidaValve: 1 }, [], DEGRAUS_PADRAO, config, AGORA)).toMatchObject({ punicao: "aviso", degrau: null, tolerancia: true });
  });

  it("degrau inicial acima da escada fica no último degrau", () => {
    expect(sozinho("afk", 4, [], { ...CONFIG_PADRAO, degrauInicialAfk: 9 })).toMatchObject({ punicao: "banimento", degrau: 4 });
  });

  it("a posição é o degrau mais alto que conta, nunca abaixo do número de punições que contam", () => {
    expect(posicaoNaEscada([], CONFIG_PADRAO, AGORA)).toBe(0);
    expect(posicaoNaEscada([entrada({ degrau: 3 })], CONFIG_PADRAO, AGORA)).toBe(3);
    expect(posicaoNaEscada([entrada(), entrada()], CONFIG_PADRAO, AGORA)).toBe(2);
    expect(posicaoNaEscada([entrada({ degrau: 3, revogado: true }), entrada()], CONFIG_PADRAO, AGORA)).toBe(1);
    expect(posicaoNaEscada([entrada({ degrau: 3, criadoEm: diasAtras(181) })], CONFIG_PADRAO, AGORA)).toBe(0);
  });
});

describe("prazos", () => {
  it("suspensão vence nos dias do degrau", () => {
    expect(decisaoDoDegrau(DEGRAUS_PADRAO[2]!, CONFIG_PADRAO, AGORA, 2)).toMatchObject({ punicao: "suspensao", dias: 7, ate: daqui(7), partidas: null });
  });

  it("baixa prioridade vence no teto; sem teto, só com as partidas", () => {
    expect(decisaoDoDegrau(DEGRAUS_PADRAO[1]!, CONFIG_PADRAO, AGORA, 1)).toMatchObject({ partidas: 3, ate: daqui(7) });
    expect(decisaoDoDegrau(DEGRAUS_PADRAO[1]!, { ...CONFIG_PADRAO, baixaPrioridadeTetoDias: null }, AGORA, 1)).toMatchObject({ partidas: 3, ate: null });
  });

  it("aviso e banimento não têm prazo", () => {
    expect(decisaoDoDegrau(DEGRAUS_PADRAO[0]!, CONFIG_PADRAO, AGORA, 0).ate).toBeNull();
    expect(decisaoDoDegrau(DEGRAUS_PADRAO[3]!, CONFIG_PADRAO, AGORA, 3).ate).toBeNull();
  });
});
