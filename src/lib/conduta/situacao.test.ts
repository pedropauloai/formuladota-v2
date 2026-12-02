import { describe, expect, it } from "vitest";
import { DIA_MS } from "./regras";
import { bloqueioDaFila, historicoDoExtrato, mensagemBloqueioFila, situacaoAtual, type EntradaExtrato } from "./situacao";

const AGORA = new Date("2026-12-02T12:00:00Z");
const dias = (d: number) => new Date(AGORA.getTime() + d * DIA_MS);
let seq = 0;
const linha = (over: Partial<EntradaExtrato> = {}): EntradaExtrato => ({
  id: `x${++seq}`,
  criadoEm: dias(-2),
  motivo: "abandono",
  punicao: "aviso",
  degrau: 1,
  tolerancia: false,
  partidas: null,
  cumpridas: 0,
  dias: null,
  ate: null,
  revogadoEm: null,
  dotaMatchId: "8876919975",
  origem: "automatica",
  ...over,
});

describe("situação do jogador na liga", () => {
  it("sem extrato, sem punição", () => {
    expect(situacaoAtual([], AGORA)).toEqual({ tipo: "livre" });
  });

  it("banimento ativo manda sobre tudo", () => {
    const extrato = [
      linha({ punicao: "suspensao", dias: 7, ate: dias(5) }),
      linha({ punicao: "banimento", degrau: 4, criadoEm: dias(-1) }),
      linha({ punicao: "baixa_prioridade", partidas: 3, ate: dias(5) }),
    ];
    expect(situacaoAtual(extrato, AGORA)).toEqual({ tipo: "banido", desde: dias(-1) });
  });

  it("suspensão ativa mostra até quando (a mais longa); vencida não conta", () => {
    expect(situacaoAtual([linha({ punicao: "suspensao", ate: dias(3) }), linha({ punicao: "suspensao", ate: dias(6) })], AGORA)).toEqual({
      tipo: "suspenso",
      ate: dias(6),
    });
    expect(situacaoAtual([linha({ punicao: "suspensao", ate: dias(-1), criadoEm: dias(-40) })], AGORA)).toEqual({ tipo: "livre" });
  });

  it("baixa prioridade soma as partidas que faltam e mostra o prazo mais longo", () => {
    const extrato = [
      linha({ punicao: "baixa_prioridade", partidas: 3, cumpridas: 1, ate: dias(4) }),
      linha({ punicao: "baixa_prioridade", partidas: 2, cumpridas: 0, ate: dias(6) }),
    ];
    expect(situacaoAtual(extrato, AGORA)).toEqual({ tipo: "baixa_prioridade", restantes: 4, ate: dias(6) });
  });

  it("baixa prioridade sem teto não tem prazo", () => {
    const extrato = [linha({ punicao: "baixa_prioridade", partidas: 3, ate: null }), linha({ punicao: "baixa_prioridade", partidas: 1, ate: dias(2) })];
    expect(situacaoAtual(extrato, AGORA)).toEqual({ tipo: "baixa_prioridade", restantes: 4, ate: null });
  });

  it("baixa prioridade cumprida ou vencida pelo teto não conta", () => {
    const extrato = [
      linha({ punicao: "baixa_prioridade", partidas: 3, cumpridas: 3, ate: dias(4), criadoEm: dias(-40) }),
      linha({ punicao: "baixa_prioridade", partidas: 3, cumpridas: 0, ate: dias(-1), criadoEm: dias(-40) }),
    ];
    expect(situacaoAtual(extrato, AGORA)).toEqual({ tipo: "livre" });
  });

  it("revogada não conta", () => {
    expect(situacaoAtual([linha({ punicao: "banimento", revogadoEm: dias(-1) })], AGORA)).toEqual({ tipo: "livre" });
  });

  it("aviso dos últimos 30 dias aparece; mais velho, não", () => {
    expect(situacaoAtual([linha({ criadoEm: dias(-29) })], AGORA)).toEqual({ tipo: "aviso", desde: dias(-29) });
    expect(situacaoAtual([linha({ criadoEm: dias(-31) })], AGORA)).toEqual({ tipo: "livre" });
  });
});

describe("a fila da liga", () => {
  it("suspenso e banido não entram; baixa prioridade e aviso entram", () => {
    expect(bloqueioDaFila({ tipo: "suspenso", ate: dias(3) })).toEqual({ codigo: "suspenso", ate: dias(3) });
    expect(bloqueioDaFila({ tipo: "banido", desde: dias(-3) })).toEqual({ codigo: "banido" });
    expect(bloqueioDaFila({ tipo: "baixa_prioridade", restantes: 2, ate: null })).toBeNull();
    expect(bloqueioDaFila({ tipo: "aviso", desde: dias(-1) })).toBeNull();
    expect(bloqueioDaFila({ tipo: "livre" })).toBeNull();
  });

  it("a mensagem diz até quando", () => {
    const data = (d: Date) => d.toISOString().slice(0, 10);
    expect(mensagemBloqueioFila({ codigo: "suspenso", ate: dias(3) }, data)).toBe("Você está suspenso da liga até 2026-12-05. Veja o porquê na aba Conduta do seu perfil.");
    expect(mensagemBloqueioFila({ codigo: "banido" }, data)).toBe("Você está banido da liga. Veja o porquê na aba Conduta do seu perfil.");
  });
});

describe("histórico para os degraus", () => {
  it("leva só o que a escada precisa, com a revogação", () => {
    const [h] = historicoDoExtrato([linha({ motivo: "afk", tolerancia: true, degrau: null, revogadoEm: dias(-1) })]);
    expect(h).toEqual({ criadoEm: dias(-2), motivo: "afk", tolerancia: true, degrau: null, revogado: true });
  });
});
