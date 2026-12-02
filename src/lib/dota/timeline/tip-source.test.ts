import { describe, expect, it } from "vitest";
import { linhaDoTempo, registrarLinhaDoTempo } from "./tip-source";
import type { TimelineData } from "./types";

const linha = (matchId: string) => ({ matchId }) as TimelineData;

describe("a linha do tempo que as dicas de acontecimento leem", () => {
  it("fica registrada enquanto alguma parte da aba Gráficos usa", () => {
    const dados = linha("9112676726");
    const soltarFaixa = registrarLinhaDoTempo(dados);
    const soltarMapa = registrarLinhaDoTempo(dados);
    expect(linhaDoTempo()).toBe(dados);
    soltarFaixa();
    expect(linhaDoTempo()).toBe(dados);
    soltarMapa();
    expect(linhaDoTempo()).toBeNull();
  });

  it("a linha nova (com a reprodução do STRATZ) vale, e soltar a antiga não apaga a nova", () => {
    const antiga = linha("1");
    const nova = linha("1");
    const soltarAntiga = registrarLinhaDoTempo(antiga);
    const soltarNova = registrarLinhaDoTempo(nova);
    soltarAntiga();
    expect(linhaDoTempo()).toBe(nova);
    soltarNova();
    expect(linhaDoTempo()).toBeNull();
  });

  it("soltar duas vezes não desconta o uso de outra parte", () => {
    const dados = linha("2");
    const soltar = registrarLinhaDoTempo(dados);
    const soltarOutra = registrarLinhaDoTempo(dados);
    soltar();
    soltar();
    expect(linhaDoTempo()).toBe(dados);
    soltarOutra();
    expect(linhaDoTempo()).toBeNull();
  });
});
