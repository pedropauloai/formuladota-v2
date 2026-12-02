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

  it("quem não assina e nunca teve relatório tem o grátis disponível", () => {
    expect(estadoDeAcesso({ ...base, assinante: false })).toEqual({ tipo: "sem_assinatura", gratis: "disponivel" });
  });

  it("o grátis sai uma vez: quem já teve relatório (grátis ou como assinante) não tem outro", () => {
    expect(estadoDeAcesso({ ...base, assinante: false, relatorios: 1, temGratis: true })).toEqual({ tipo: "sem_assinatura", gratis: "usado" });
    expect(estadoDeAcesso({ ...base, assinante: false, relatorios: 3, temGratis: false })).toEqual({ tipo: "sem_assinatura", gratis: "usado" });
  });

  it("sem a Steam, o grátis espera o vínculo", () => {
    expect(estadoDeAcesso({ ...base, assinante: false, temSteam: false })).toEqual({ tipo: "sem_assinatura", gratis: "sem_steam" });
  });
});

describe("podeVerRelatorio", () => {
  it("o assinante vê todos os seus; quem não assina, só o grátis", () => {
    expect(podeVerRelatorio({ tipo: "assinante" }, { gratis: false })).toBe(true);
    expect(podeVerRelatorio({ tipo: "sem_assinatura", gratis: "usado" }, { gratis: true })).toBe(true);
    expect(podeVerRelatorio({ tipo: "sem_assinatura", gratis: "usado" }, { gratis: false })).toBe(false);
    expect(podeVerRelatorio({ tipo: "sem_assinatura", gratis: "disponivel" }, null)).toBe(false);
    expect(podeVerRelatorio({ tipo: "visitante" }, { gratis: true })).toBe(false);
    expect(podeVerRelatorio({ tipo: "desligada" }, { gratis: true })).toBe(false);
  });
});
