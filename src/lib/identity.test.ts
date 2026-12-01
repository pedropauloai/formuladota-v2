import { describe, expect, it } from "vitest";
import { nickDaSteam } from "./identity";

describe("nickDaSteam: o nome da Steam que vira o nick ao ligar a Steam", () => {
  it("usa o nome como está, com acento", () => {
    expect(nickDaSteam("Nasky")).toBe("Nasky");
    expect(nickDaSteam("Nunca desís")).toBe("Nunca desís");
    expect(nickDaSteam("n tenho inimigos")).toBe("n tenho inimigos");
  });

  it("tira os espaços das pontas e os repetidos", () => {
    expect(nickDaSteam("  Albino   Moreno ")).toBe("Albino Moreno");
  });

  it("tira caractere invisível e recusa o nome que só tem isso", () => {
    expect(nickDaSteam("Ti​tico")).toBe("Titico");
    expect(nickDaSteam("​‎⁠")).toBeNull();
  });

  it("recusa nome com menos de 2 ou mais de 32 letras", () => {
    expect(nickDaSteam("a")).toBeNull();
    expect(nickDaSteam("x".repeat(33))).toBeNull();
    expect(nickDaSteam("x".repeat(32))).toBe("x".repeat(32));
  });

  it("recusa nome sem nenhuma letra ou número", () => {
    expect(nickDaSteam("★★★")).toBeNull();
    expect(nickDaSteam("...")).toBeNull();
  });

  it("recusa nome com cara de site (persona de propaganda de aposta)", () => {
    expect(nickDaSteam("csgo500.com")).toBeNull();
    expect(nickDaSteam("www.apostas")).toBeNull();
    expect(nickDaSteam("https://x.gg")).toBeNull();
    expect(nickDaSteam("Jogue em tigrinho.bet")).toBeNull();
    expect(nickDaSteam("x.com")).toBeNull();
    expect(nickDaSteam("t.me/canal")).toBeNull();
  });

  it("sem nome da Steam, nada muda", () => {
    expect(nickDaSteam(null)).toBeNull();
    expect(nickDaSteam(undefined)).toBeNull();
    expect(nickDaSteam("")).toBeNull();
  });
});
