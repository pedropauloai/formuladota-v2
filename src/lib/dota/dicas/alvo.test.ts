import { describe, expect, it } from "vitest";
import { dicaEstatistica, dicaHabilidade, dicaHeroi, dicaItem, dicaTalento, lerAlvo } from "./alvo";

describe("endereço da dica no HTML (data-dica)", () => {
  it("lê cada tipo de dica", () => {
    expect(lerAlvo("item:blink")).toEqual({ tipo: "item", chave: "blink" });
    expect(lerAlvo("habilidade:antimage_mana_break")).toEqual({ tipo: "habilidade", chave: "antimage_mana_break" });
    expect(lerAlvo("heroi:1")).toEqual({ tipo: "heroi", id: 1 });
    expect(lerAlvo("talento:34:special_bonus_unique_tinker_5")).toEqual({ tipo: "talento", heroi: 34, chave: "special_bonus_unique_tinker_5" });
    expect(lerAlvo("estatistica:gpm")).toEqual({ tipo: "estatistica", id: "gpm" });
  });

  it("recusa endereço que sairia da pasta das dicas ou que não existe", () => {
    expect(lerAlvo("item:../../etc")).toBeNull();
    expect(lerAlvo("item:Blink")).toBeNull();
    expect(lerAlvo("heroi:0")).toBeNull();
    expect(lerAlvo("heroi:abc")).toBeNull();
    expect(lerAlvo("talento:34:")).toBeNull();
    expect(lerAlvo("coisa:x")).toBeNull();
    expect(lerAlvo(undefined)).toBeNull();
  });

  it("monta os atributos com foco de teclado e sem dica quando falta a chave", () => {
    expect(dicaItem("blink")).toEqual({ "data-dica": "item:blink", tabIndex: 0 });
    expect(dicaItem("blink", { focavel: false })).toEqual({ "data-dica": "item:blink" });
    expect(dicaItem(null)).toEqual({});
    expect(dicaHeroi(0)).toEqual({});
    expect(dicaHeroi(74, { lado: "right" })).toEqual({ "data-dica": "heroi:74", "data-dica-lado": "right", tabIndex: 0 });
    expect(dicaHabilidade("invoker_sun_strike")["data-dica"]).toBe("habilidade:invoker_sun_strike");
    expect(dicaTalento(34, "special_bonus_unique_tinker_5")["data-dica"]).toBe("talento:34:special_bonus_unique_tinker_5");
    expect(dicaEstatistica("netWorth", { focavel: false })).toEqual({ "data-dica": "estatistica:netWorth" });
  });

  it("o que os atributos escrevem a leitura devolve igual", () => {
    for (const atributos of [dicaItem("ultimate_scepter"), dicaHeroi(129), dicaTalento(1, "special_bonus_unique_antimage"), dicaEstatistica("kda")]) {
      expect(lerAlvo(atributos["data-dica"])).not.toBeNull();
    }
  });
});
