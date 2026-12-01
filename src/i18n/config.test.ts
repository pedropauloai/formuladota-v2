import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, localeFromAcceptLanguage, localeFromCountry } from "./config";

describe("idioma de quem nunca escolheu (pedido do PPA de 01/12/2026: focar no público que ele atende)", () => {
  it("o padrão é o português: é ele que vai na prévia do link (WhatsApp, Discord)", () => {
    expect(DEFAULT_LOCALE).toBe("pt");
  });

  it("navegador em português ou em espanhol fica no idioma dele", () => {
    expect(localeFromAcceptLanguage("pt-BR,pt;q=0.9")).toBe("pt");
    expect(localeFromAcceptLanguage("es-AR,es;q=0.9")).toBe("es");
  });

  it("navegador em outro idioma, e o robô da prévia do link, ficam no português", () => {
    expect(localeFromAcceptLanguage("en-US,en;q=0.9")).toBe("pt");
    expect(localeFromAcceptLanguage("de-DE")).toBe("pt");
  });

  it("sem o cabeçalho do idioma, decide o país, e o resto do mundo fica no português", () => {
    expect(localeFromAcceptLanguage(null)).toBeNull();
    expect(localeFromAcceptLanguage("")).toBeNull();
    expect(localeFromCountry("BR")).toBe("pt");
    expect(localeFromCountry("AR")).toBe("es");
    expect(localeFromCountry("US")).toBe("pt");
    expect(localeFromCountry(null)).toBe("pt");
  });
});
