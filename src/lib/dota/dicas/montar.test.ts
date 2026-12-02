import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blocosAtivosEmIngles, componentesDe, montarHabilidade, montarHeroi, montarItem, rotuloNeutro, type HabilidadeBruta, type HeroiBruto, type ItemListaBruto } from "./montar";
import { lerLocalizacao, rotulosValve } from "./localizacao";
import { lerKv, valoresDoJogo } from "./kv";
import bkb from "./__fixtures__/item-bkb.json";
import listaPt from "./__fixtures__/lista-itens-pt.json";
import antimageJson from "./__fixtures__/heroi-antimage-pt.json";
import extrasJson from "./__fixtures__/habilidades-extras-pt.json";

// Dados reais do datafeed oficial (dota2.com/datafeed) e trecho real do arquivo de idioma do jogo.
const rotulos = rotulosValve(lerLocalizacao(readFileSync(new URL("./__fixtures__/localizacao-pt.txt", import.meta.url), "utf8")));
const antimage = antimageJson as unknown as HeroiBruto;
const extras = extrasJson as unknown as Record<"bane_brain_sap" | "night_stalker_hunter_in_the_night" | "sandking_epicenter" | "item_tome_of_knowledge", HabilidadeBruta> & { tinker: HeroiBruto };
// Trecho real do arquivo de dados do Tinker no jogo: o talento 5 tira 0,5s da canalização do Transporte Keen.
const jogoTinker = valoresDoJogo(lerKv(readFileSync(new URL("./__fixtures__/kv-tinker-keen.txt", import.meta.url), "utf8")));
const valoresVisiveis = (texto: unknown[] | undefined) => (texto ?? []).filter((t): t is [string, string] => Array.isArray(t) && t[1] === "v").map((t) => t[0]);
const lista = listaPt as ItemListaBruto[];
const habilidade = (nome: string) => antimage.abilities.find((a) => a.name === nome)!;
const nomeNaLista = (nome: string) => lista.find((i) => i.name === nome)!.name_loc;

describe("componentes do item", () => {
  const custos = new Map([[8, 1600], [21, 1000], [115, 1450], [29, 500], [25, 450], [17, 450], [62, 0]]);

  it("lista as peças da receita e o pergaminho com o custo dele", () => {
    expect(componentesDe("item_black_king_bar", lista, custos)).toEqual([
      { chave: "mithril_hammer", nome: nomeNaLista("item_mithril_hammer"), custo: 1600 },
      { chave: "ogre_axe", nome: nomeNaLista("item_ogre_axe"), custo: 1000 },
      { chave: "recipe", nome: nomeNaLista("item_recipe_black_king_bar"), custo: 1450 },
    ]);
  });

  it("usa a primeira receita e deixa de fora o pergaminho que não custa nada", () => {
    expect(componentesDe("item_power_treads", lista, custos)?.map((c) => c.chave)).toEqual(["boots", "gloves", "belt_of_strength"]);
  });

  it("não inventa componente para item sem receita", () => {
    expect(componentesDe("item_blink", lista, custos)).toBeUndefined();
  });
});

describe("dica de item", () => {
  it("monta o Bastão Preto da Realeza com bônus, ativa com recarga e mana, e lore", () => {
    const { dica, removidos } = montarItem(bkb.pt as HabilidadeBruta, { variaveis: rotulos.variaveis, ativos: [0] });
    expect(removidos).toEqual([]);
    expect(dica.nome).toBe("Bastão Preto da Realeza");
    expect(dica.ingles).toBe("Black King Bar (BKB)");
    expect(dica.custo).toBe(4050);
    expect(dica.bonus).toEqual([[["+10", "v"], " de Força"], [["+24", "v"], " de dano"]]);
    expect(dica.blocos).toHaveLength(1);
    expect(dica.blocos[0]).toMatchObject({ titulo: "Ativa: Avatar", ativo: true, recarga: "95", mana: "50" });
    expect(dica.blocos[0]!.texto).toContainEqual(["60%", "v"]);
    expect(dica.lore).toBe("Um bastão poderoso, imbuído com a força de gigantes.");
  });

  it("acha a ativa pelo título em inglês e não põe nome em inglês no texto em inglês", () => {
    expect(blocosAtivosEmIngles(bkb.en.desc_loc)).toEqual([0]);
    const { dica } = montarItem(bkb.en as HabilidadeBruta, { variaveis: new Map([["str", "Strength"], ["damage", "Damage"]]) });
    expect(dica.ingles).toBeUndefined();
    expect(dica.blocos[0]).toMatchObject({ titulo: "Active: Avatar", ativo: true, recarga: "95" });
    expect(dica.bonus[0]).toEqual([["+10", "v"], " Strength"]);
  });

  it("escreve a classe do item neutro com o texto do jogo", () => {
    expect(rotuloNeutro(rotulos.neutro, 2)).toEqual(["Item neutro — Classe ", ["2", "v"]]);
  });

  it("não repete embaixo o nome que é igual em inglês", () => {
    const { dica } = montarItem({ ...(bkb.pt as HabilidadeBruta), name_loc: "Black King Bar (BKB)" }, { variaveis: rotulos.variaveis, ativos: [0] });
    expect(dica).not.toHaveProperty("ingles");
  });

  it("tira o nome em inglês da lore do espanhol", () => {
    const { dica } = montarItem(bkb.es as HabilidadeBruta, { variaveis: new Map([["str", "de fuerza"], ["damage", "de daño"]]), ativos: [0] });
    expect(dica.ingles).toBe("Black King Bar");
    expect(dica.lore).toBe("Un poderoso bastón imbuido de la fuerza de los gigantes.");
  });
});

describe("dica de habilidade", () => {
  it("monta a Quebra de Mana com o cabeçalho do jogo e os valores por nível", () => {
    const { dica, removidos } = montarHabilidade(habilidade("antimage_mana_break"), rotulos);
    expect(removidos).toEqual([]);
    expect(dica.nome).toBe("Quebra de Mana");
    expect(dica.ingles).toBe("Mana Break");
    expect(dica.cabecalho).toEqual([
      { rotulo: "HABILIDADE:", valor: ["Passiva"] },
      { rotulo: "TIPO DE DANO:", valor: [["Físico", "s", "#ae2f28"]] },
      { rotulo: "IGNORA IMUNIDADE A EFEITOS:", valor: ["Não"] },
    ]);
    expect(dica.texto).toEqual(["Queima o mana de um adversário a cada ataque e causa dano proporcional ao mana queimado."]);
    expect(dica.linhas).toEqual([
      { rotulo: "MANA QUEIMADO COMO DANO:", valor: "65" },
      { rotulo: "MANA QUEIMADO POR ACERTO:", valor: "25 / 30 / 35 / 40" },
      { rotulo: "MÁX. DE MANA POR ACERTO:", valor: "1.8 / 2.7 / 3.6 / 4.5" },
    ]);
    expect(dica.recarga).toBeUndefined();
    expect(dica.cetro).toEqual(["Aumenta o máximo de mana queimado por acerto."]);
  });

  it("põe a recarga e a mana de cada nível no Translocar e resolve o texto do Cetro com os valores dele", () => {
    const { dica, removidos } = montarHabilidade(habilidade("antimage_blink"), rotulos);
    expect(removidos).toEqual([]);
    expect(dica.recarga).toBe("10.5 / 9 / 7.5 / 6");
    expect(dica.mana).toBe("60 / 55 / 50 / 45");
    expect(dica.cabecalho[0]).toEqual({ rotulo: "HABILIDADE:", valor: ["Ponto-alvo"] });
    // A duração que só o Cetro dá fica fora das linhas (zero sem o Cetro) e entra no texto do Cetro.
    expect(dica.linhas).toEqual([]);
    expect(dica.cetro?.some((t) => Array.isArray(t) && t[1] === "v" && t[0] !== "0")).toBe(true);
  });

  it("marca a inata e põe a porcentagem nas linhas que a Valve marca como porcentagem", () => {
    const { dica } = montarHabilidade(habilidade("antimage_persectur"), rotulos);
    expect(dica.inata).toBe(true);
    expect(dica.linhas).toContainEqual({ rotulo: "RETARDO MÍN. DE MOV.:", valor: "12%" });
  });

  it("diz quem a habilidade afeta e o raio por nível no Vácuo de Mana", () => {
    const { dica } = montarHabilidade(habilidade("antimage_mana_void"), rotulos);
    expect(dica.cabecalho).toContainEqual({ rotulo: "AFETA:", valor: ["Unidades inimigas"] });
    expect(dica.cabecalho).toContainEqual({ rotulo: "TIPO DE DANO:", valor: [["Mágico", "s", "#5b93d1"]] });
    expect(dica.linhas).toContainEqual({ rotulo: "RAIO:", valor: "400 / 450 / 500" });
    expect(dica.recarga).toBe("100 / 85 / 70");
    expect(dica.mana).toBe("100 / 150 / 200");
  });
});

describe("marcadores difíceis dos dados reais", () => {
  it("bonus_X no texto do Fragmento é o bônus que o Fragmento dá", () => {
    const { dica, removidos } = montarHabilidade(extras.bane_brain_sap, rotulos);
    expect(removidos).toEqual([]);
    expect(valoresVisiveis(dica.fragmento)[0]).toBe("4");
  });

  it("tira só o primeiro bonus_ quando o próprio valor já começa com bonus_", () => {
    const { dica, removidos } = montarHabilidade(extras.night_stalker_hunter_in_the_night, rotulos);
    expect(removidos).toEqual([]);
    expect(valoresVisiveis(dica.cetro)).toEqual(["15%", "70"]);
  });

  it("tira a linha que só tem número durante a partida (tomos usados pela equipe)", () => {
    const { dica, removidos } = montarItem(extras.item_tome_of_knowledge, { variaveis: rotulos.variaveis, ativos: [0] });
    expect(removidos).toEqual([]);
    const texto = dica.blocos.flatMap((b) => b.texto.map((t) => (typeof t === "string" ? t : t[0]))).join("");
    expect(texto).not.toContain("Tomos consumidos");
    expect(texto).toContain("por tomo consumido");
  });

  it("tira a frase cujo valor não existe nem no datafeed nem no jogo, e avisa", () => {
    const { dica, removidos } = montarHabilidade(extras.sandking_epicenter, rotulos);
    expect(removidos).toContain("scepter_explosions_per_pulse");
    expect(JSON.stringify(dica)).not.toMatch(/%[A-Za-z_]+%/);
  });

  it("acha no arquivo de dados do jogo o bônus do talento que o datafeed não traz", () => {
    const { dica, removidos } = montarHeroi(extras.tinker, rotulos, jogoTinker);
    expect(removidos).toEqual([]);
    expect(dica.talentos.special_bonus_unique_tinker_5).toEqual(["-", ["0.5", "v"], "s de canalização para Transporte Keen"]);
  });
});

describe("dica de herói", () => {
  it("mostra o nome em inglês só quando o jogo traduz o nome do herói (Fera Primal)", () => {
    const { dica } = montarHeroi({ ...antimage, name_loc: "Fera Primal" }, rotulos, undefined, "Primal Beast");
    expect(dica.ingles).toBe("Primal Beast");
    expect(montarHeroi(antimage, rotulos, undefined, "Anti-Mage").dica).not.toHaveProperty("ingles");
  });

  it("monta o Anti-Mage com atributo, ataque, funções e os talentos com os números", () => {
    const { dica, removidos } = montarHeroi(antimage, rotulos);
    expect(removidos).toEqual([]);
    expect(dica).toMatchObject({
      nome: "Anti-Mage",
      slug: "antimage",
      atributo: "agi",
      atributoNome: "Agilidade",
      ataque: "Corpo a corpo",
      funcoes: ["Carregador", "Escapista", "Bombardeador"],
      complexidade: 1,
      resumo: "Corta os seus inimigos com ataques que drenam mana",
    });
    expect(dica).not.toHaveProperty("complexidadeRotulo");
    expect(dica).not.toHaveProperty("ingles");
    expect(dica.talentos.special_bonus_unique_antimage_mana_break_damage).toEqual(["+", ["10", "v"], "% de mana queimado como dano para Quebra de Mana"]);
    expect(dica.talentos.special_bonus_unique_antimage).toEqual(["-", ["1", "v"], "s de intervalo entre usos para Translocar"]);
    expect(dica.talentos.special_bonus_unique_antimage_5).toEqual(["+", ["9", "v"], "%/", ["18", "v"], "% de retardo de movimento mín./máx. para Opressor"]);
  });
});
