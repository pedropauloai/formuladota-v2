import { describe, expect, it, vi } from "vitest";
import { acaoRelatorioGratis } from "./acao-planos";
import { estadoDeAcesso } from "./acesso";

describe("convite de relatório em Planos", () => {
  const elegivel = { chave: true, logado: true, assinante: false, temSteam: true, relatorios: 0, temGratis: false };
  it("preserva o convite público e de elegíveis sem consulta adicional", async () => {
    const ler = vi.fn();
    for (const logado of [false, true]) {
      expect(await acaoRelatorioGratis(estadoDeAcesso({ ...elegivel, logado }), ler)).toEqual({ tipo: "testar", href: "/minhas-partidas" });
    }
    expect(ler).not.toHaveBeenCalled();
  });
  it("não oferece outro grátis a quem já teve relatório pago ou grátis", async () => {
    const estado = estadoDeAcesso({ ...elegivel, relatorios: 1 });
    expect(await acaoRelatorioGratis(estado, async () => null)).toBeNull();
    expect(await acaoRelatorioGratis(estado, async () => "9112676726")).toEqual({ tipo: "abrir", href: "/minhas-partidas/9112676726" });
    expect(await acaoRelatorioGratis(estado, async () => "id-invalido")).toBeNull();
    expect(await acaoRelatorioGratis(estado, async () => { throw new Error("mock"); })).toBeNull();
  });
  it("pede o vínculo sem prometer outro relatório, e permite reabrir o grátis se já existir", async () => {
    const estado = estadoDeAcesso({ ...elegivel, temSteam: false });
    expect((await acaoRelatorioGratis(estado, async () => null))?.tipo).toBe("vincular");
    expect((await acaoRelatorioGratis(estado, async () => "9112676726"))?.tipo).toBe("abrir");
  });
  it("não oferece ação se assinante, leitura indisponível ou recurso desligado", async () => {
    const ler = vi.fn();
    for (const patch of [{ assinante: true }, { chave: false }, { leituraFalhou: true }]) {
      expect(await acaoRelatorioGratis(estadoDeAcesso({ ...elegivel, ...patch }), ler)).toBeNull();
    }
    expect(ler).not.toHaveBeenCalled();
  });
});
