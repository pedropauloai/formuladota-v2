import { describe, expect, it } from "vitest";
import { avisoAindaVale, mensagemAvisoFila } from "./aviso-fila";

const SITE = "https://www.formuladota.com.br";

describe("texto do aviso no Discord", () => {
  it("diz quantos estão na fila e quantos faltam, com o link", () => {
    expect(mensagemAvisoFila({ jogadores: 6, total: 10, site: SITE, teste: false })).toBe(
      "A fila da liga chegou a 6 de 10. Faltam 4 para sair partida: https://www.formuladota.com.br/dashboard"
    );
  });

  it("singular quando falta um", () => {
    expect(mensagemAvisoFila({ jogadores: 9, total: 10, site: SITE, teste: false })).toContain("Falta 1 para sair partida");
  });

  it("aviso de teste vem marcado", () => {
    expect(mensagemAvisoFila({ jogadores: 6, total: 10, site: "http://localhost:3300/", teste: true })).toBe(
      "[TESTE] A fila da liga chegou a 6 de 10. Faltam 4 para sair partida: http://localhost:3300/dashboard"
    );
  });
});

describe("aviso na barra do site", () => {
  const agora = new Date("2026-12-02T12:00:00Z");
  const minutos = (m: number) => new Date(agora.getTime() - m * 60_000);

  it("vale por 15 minutos enquanto a fila continuar no mínimo", () => {
    expect(avisoAindaVale({ criadoEm: minutos(14), jogadoresAgora: 6, minimo: 6, total: 10 }, agora)).toBe(true);
    expect(avisoAindaVale({ criadoEm: minutos(16), jogadoresAgora: 7, minimo: 6, total: 10 }, agora)).toBe(false);
  });

  it("some quando a fila cai abaixo do mínimo ou fecha a partida", () => {
    expect(avisoAindaVale({ criadoEm: minutos(1), jogadoresAgora: 5, minimo: 6, total: 10 }, agora)).toBe(false);
    expect(avisoAindaVale({ criadoEm: minutos(1), jogadoresAgora: 10, minimo: 6, total: 10 }, agora)).toBe(false);
  });
});
