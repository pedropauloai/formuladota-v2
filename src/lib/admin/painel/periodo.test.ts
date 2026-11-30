import { describe, expect, it } from "vitest";
import { contagem, duracao, resolverPeriodo, rotuloDia } from "./periodo";

// 30/11/2026 às 22:30 em Brasília (01:30 do dia 1º em UTC): a virada do dia em UTC não pode mudar o dia.
const AGORA = new Date("2026-12-01T01:30:00Z");

describe("resolverPeriodo", () => {
  it("hoje começa na meia-noite de Brasília, não na de UTC", () => {
    const p = resolverPeriodo("hoje", AGORA);
    expect(p.desde.toISOString()).toBe("2026-11-30T03:00:00.000Z");
    expect(p.ate).toBe(AGORA);
  });

  it("7 e 30 dias contam o dia de hoje inteiro e os anteriores", () => {
    expect(resolverPeriodo("7d", AGORA).desde.toISOString()).toBe("2026-11-24T03:00:00.000Z");
    expect(resolverPeriodo("30d", AGORA).desde.toISOString()).toBe("2026-11-01T03:00:00.000Z");
  });

  it("este mês e o mês passado seguem o calendário de Brasília", () => {
    expect(resolverPeriodo("mes", AGORA).desde.toISOString()).toBe("2026-11-01T03:00:00.000Z");
    const passado = resolverPeriodo("mes-passado", AGORA);
    expect(passado.desde.toISOString()).toBe("2026-10-01T03:00:00.000Z");
    expect(passado.ate.toISOString()).toBe("2026-11-01T03:00:00.000Z");
  });

  it("o mês passado de janeiro é dezembro do ano anterior", () => {
    const p = resolverPeriodo("mes-passado", new Date("2027-01-15T12:00:00Z"));
    expect(p.desde.toISOString()).toBe("2026-12-01T03:00:00.000Z");
  });

  it("desde a abertura começa em 06/11 e não compara com antes", () => {
    const p = resolverPeriodo("lancamento", AGORA);
    expect(p.desde.toISOString()).toBe("2026-11-06T03:00:00.000Z");
    expect(p.comparar).toBe(false);
  });

  it("chave desconhecida ou ausente vira 30 dias", () => {
    expect(resolverPeriodo("ano", AGORA).chave).toBe("30d");
    expect(resolverPeriodo(undefined, AGORA).chave).toBe("30d");
  });
});

describe("textos do painel", () => {
  it("dia do eixo", () => expect(rotuloDia("2026-11-26")).toBe("26/11"));
  it("duração em horas e minutos", () => {
    expect(duracao(986)).toBe("16h26");
    expect(duracao(45)).toBe("45 min");
    expect(duracao(60)).toBe("1h00");
  });
  it("plural pelo número", () => {
    expect(contagem(1, "pedido", "pedidos")).toBe("1 pedido");
    expect(contagem(1200, "visita", "visitas")).toBe("1.200 visitas");
  });
});
