import { describe, expect, it } from "vitest";
import { internalizePath, localeFromPath, localizePath } from "./pathnames";

describe("endereço da fila da party (/fila desde 01/12/2026; /party e /grupo levam para lá pelo next.config)", () => {
  it("é /fila nos três idiomas", () => {
    expect(localizePath("/fila", "pt")).toBe("/fila");
    expect(localizePath("/fila", "en")).toBe("/fila");
    expect(localizePath("/fila", "es")).toBe("/fila");
  });

  it("/fila não diz o idioma: fica com o cookie", () => {
    expect(internalizePath("/fila")).toBe("/fila");
    expect(localeFromPath("/fila")).toBeNull();
  });

  it("não mexe nas rotas que já existiam", () => {
    expect(localizePath("/torneios", "es")).toBe("/torneos");
    expect(internalizePath("/tournaments")).toBe("/torneios");
  });
});
