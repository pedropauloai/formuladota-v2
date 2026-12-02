import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lerLocalizacao, rotulosValve } from "./localizacao";

// Trecho real dos arquivos de idioma do jogo (abilities_brazilian.txt e dota_brazilian.txt do pak01_dir.vpk).
const trecho = readFileSync(new URL("./__fixtures__/localizacao-pt.txt", import.meta.url), "utf8");

describe("arquivo de idioma da Valve", () => {
  it("lê chave e valor sem diferenciar maiúscula e desfaz o escape das aspas", () => {
    const mapa = lerLocalizacao(trecho);
    expect(mapa.get("dota_ability_variable_str")).toBe("de Força");
    expect(mapa.get("DOTA_TOOLTIP_DAMAGE_MAGICAL".toLowerCase())).toBe('<font color="#5b93d1">Mágico</font>');
    expect(mapa.get("dota_tooltip_ability_item_blink")).toBe("Adaga de Translocação");
  });

  it("monta os rótulos das dicas na ordem das funções do datafeed", () => {
    const rotulos = rotulosValve(lerLocalizacao(trecho));
    expect(rotulos.funcoes).toEqual(["Carregador", "Suporte", "Bombardeador", "Desativador", "Caçador", "Resistente", "Escapista", "Empurrador", "Iniciador"]);
    expect(rotulos.variaveis.get("selected_attrib")).toBe("ao atributo selecionado");
    expect(rotulos.atributos).toEqual({ str: "Força", agi: "Agilidade", int: "Inteligência", uni: "Universal" });
    expect(rotulos.ataque).toEqual({ corpo: "Corpo a corpo", distancia: "Longo alcance" });
  });

  it("traz os rótulos da interface da dica com o termo do jogo", () => {
    const rotulos = rotulosValve(lerLocalizacao(trecho));
    expect(rotulos.interface).toEqual({
      ouro: "Ouro",
      recarga: "Intervalo entre usos",
      mana: "Custo de mana",
      receita: "Receita",
      cetro: "Cetro de Aghanim",
      fragmento: "Fragmento de Aghanim",
      inata: "Habilidade nativa",
      talento: "Árvore de talentos",
      complexidade: "Complexidade",
    });
    expect(rotulos.neutro).toContain("{d:neutral_item_tier_number}");
  });

  it("falha alto quando falta um rótulo no arquivo do jogo", () => {
    const semFuncoes = trecho.split("\n").filter((l) => !l.includes("DOTA_HeroRole_Carry")).join("\n");
    expect(() => rotulosValve(lerLocalizacao(semFuncoes))).toThrow(/DOTA_HeroRole_Carry/i);
  });
});
