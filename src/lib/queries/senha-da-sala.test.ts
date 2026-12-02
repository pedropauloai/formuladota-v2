import { describe, expect, it } from "vitest";
import { senhaVisivel } from "./senha-da-sala";

describe("senhaVisivel", () => {
  it("mostra a senha que a função devolveu", () => {
    expect(senhaVisivel("ab12cd")).toBe("ab12cd");
  });

  it("esconde quando a função não devolve senha (fora do elenco ou visitante)", () => {
    expect(senhaVisivel(null)).toBeNull();
    expect(senhaVisivel(undefined)).toBeNull();
    expect(senhaVisivel("")).toBeNull();
  });

  it("esconde quando a resposta não é texto", () => {
    expect(senhaVisivel({ password: "x" })).toBeNull();
    expect(senhaVisivel(123)).toBeNull();
  });
});
