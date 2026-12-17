import { describe, expect, it } from "vitest";
import { sugerirPacote } from "./sugestao";

// Catálogo fictício, fora de ordem e com duas opções pelo mesmo preço.
const pacote = (shards: number, precoCents: number) => ({
  id: String(shards), slug: "fixture", label: "teste", shards, precoCents, bonusPct: 0, bonusShards: 0,
});
const opcoes = [pacote(250, 204), pacote(110, 104), pacote(210, 204)];
describe("comparação de pacotes fixos", () => {
  it("sem consulta, não destaca automaticamente a compra", () => {
    expect(sugerirPacote(" ", opcoes).tipo).toBe("vazio");
  });
  it("sugere o menor preço suficiente, inclusive no limite; desempata pelo maior total", () => {
    expect(sugerirPacote(" 110 ", opcoes)).toEqual({ tipo: "pacote", pacote: opcoes[1] });
    expect(sugerirPacote("111", opcoes)).toEqual({ tipo: "pacote", pacote: opcoes[0] });
    expect(sugerirPacote("250", opcoes)).toEqual({ tipo: "pacote", pacote: opcoes[0] });
  });
  it("não inventa oferta, soma de pacotes ou quantia livre", () => {
    expect(sugerirPacote("251", opcoes).tipo).toBe("acima");
    expect(sugerirPacote("1", []).tipo).toBe("acima");
  });
  it.each(["0", "-2", "1.5", "1,3", "1e2", "10000000000000000000", "1 00", "R$42"])("recusa %s", (texto) => {
    expect(sugerirPacote(texto, opcoes).tipo).toBe("invalido");
  });
});
