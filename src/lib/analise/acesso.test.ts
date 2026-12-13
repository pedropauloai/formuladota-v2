import { describe, expect, it } from "vitest";
import { estadoDeAcesso, podeVerRelatorio, type EntradaAcesso } from "./acesso";

const base: EntradaAcesso = { chave: true, logado: true, assinante: true, temSteam: true, relatorios: 0, temGratis: false };

describe("estadoDeAcesso", () => {
  it("chave desligada esconde tudo, de todo mundo (sem exceção para o admin)", () => {
    expect(estadoDeAcesso({ ...base, chave: false })).toEqual({ tipo: "desligada" });
  });

  it("visitante vê o que é e como assinar", () => {
    expect(estadoDeAcesso({ ...base, logado: false, assinante: false })).toEqual({ tipo: "visitante" });
  });

  it("assinante com a Steam vê as partidas; sem a Steam, o caminho para vincular", () => {
    expect(estadoDeAcesso(base)).toEqual({ tipo: "assinante" });
    expect(estadoDeAcesso({ ...base, temSteam: false })).toEqual({ tipo: "sem_steam" });
  });

  it("quem não assina, com a Steam vinculada, vê a lista simples (o grátis continua valendo uma vez)", () => {
    expect(estadoDeAcesso({ ...base, assinante: false })).toEqual({ tipo: "lista", gratis: "disponivel" });
  });

  it("o grátis sai uma vez: quem já teve relatório (grátis ou como assinante) não tem outro", () => {
    expect(estadoDeAcesso({ ...base, assinante: false, relatorios: 1, temGratis: true })).toEqual({ tipo: "lista", gratis: "usado" });
    expect(estadoDeAcesso({ ...base, assinante: false, relatorios: 3, temGratis: false })).toEqual({ tipo: "lista", gratis: "usado" });
  });

  it("sem a Steam, não há lista: só a explicação, e o grátis espera o vínculo", () => {
    expect(estadoDeAcesso({ ...base, assinante: false, temSteam: false })).toEqual({ tipo: "sem_assinatura", gratis: "sem_steam" });
  });
});

describe("podeVerRelatorio", () => {
  it("o assinante vê todos os seus; quem não assina, só o grátis (na lista ou na explicação)", () => {
    expect(podeVerRelatorio({ tipo: "assinante" }, { gratis: false })).toBe(true);
    expect(podeVerRelatorio({ tipo: "sem_assinatura", gratis: "usado" }, { gratis: true })).toBe(true);
    expect(podeVerRelatorio({ tipo: "sem_assinatura", gratis: "usado" }, { gratis: false })).toBe(false);
    expect(podeVerRelatorio({ tipo: "sem_assinatura", gratis: "disponivel" }, null)).toBe(false);
    expect(podeVerRelatorio({ tipo: "lista", gratis: "disponivel" }, { gratis: true })).toBe(true);
    expect(podeVerRelatorio({ tipo: "lista", gratis: "usado" }, { gratis: false })).toBe(false);
    expect(podeVerRelatorio({ tipo: "visitante" }, { gratis: true })).toBe(false);
    expect(podeVerRelatorio({ tipo: "desligada" }, { gratis: true })).toBe(false);
  });
});

describe("leitura indisponível", () => {
  const entrada = { chave: true, logado: true, assinante: false, temSteam: true, relatorios: 0, temGratis: false };
  it("não confunde falha de consulta com falta de histórico nem oferece relatório grátis", () => {
    const estado = estadoDeAcesso({ ...entrada, leituraFalhou: true });
    expect(estado).toEqual({ tipo: "indisponivel" });
    expect(podeVerRelatorio(estado, { gratis: true })).toBe(false);
    expect(estadoDeAcesso(entrada)).toEqual({ tipo: "lista", gratis: "disponivel" });
  });
  it("mantém visitantes e chave desligada como estados próprios", () => {
    expect(estadoDeAcesso({ ...entrada, logado: false, leituraFalhou: true })).toEqual({ tipo: "visitante" });
    expect(estadoDeAcesso({ ...entrada, chave: false, leituraFalhou: true })).toEqual({ tipo: "desligada" });
  });
});
