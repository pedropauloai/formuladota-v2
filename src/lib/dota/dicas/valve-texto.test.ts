import { describe, expect, it } from "vitest";
import { blocosHtml, formatarNumero, formatarValores, separarIngles, textoValve, type Resolvedor } from "./valve-texto";
import bkb from "./__fixtures__/item-bkb.json";
import blink from "./__fixtures__/item-blink-pt.json";
import antimage from "./__fixtures__/heroi-antimage-pt.json";

// Os marcadores resolvem pelos valores especiais do próprio item ou habilidade, como no jogo.
function valoresDe(especiais: { name: string; values_float: number[] }[]): Resolvedor {
  const porNome = new Map(especiais.map((s) => [s.name.toLowerCase(), s.values_float]));
  return (nome) => porNome.get(nome.toLowerCase()) ?? null;
}

describe("números da Valve", () => {
  it("limpa a sobra do ponto flutuante e não põe zero à toa", () => {
    expect(formatarNumero(3.6000001)).toBe("3.6");
    expect(formatarNumero(15)).toBe("15");
    expect(formatarNumero(0.75)).toBe("0.75");
    expect(formatarNumero(-25)).toBe("-25");
    expect(formatarNumero(0.0425)).toBe("0.0425");
  });

  it("junta os valores por nível com a barra do jogo e repete um só quando todos são iguais", () => {
    expect(formatarValores([25, 30, 35, 40])).toBe("25 / 30 / 35 / 40");
    expect(formatarValores([95])).toBe("95");
    expect(formatarValores([15, 15, 15, 15])).toBe("15");
    expect(formatarValores([14, 21, 28, 35], true)).toBe("14% / 21% / 28% / 35%");
    expect(formatarValores([])).toBe("");
  });
});

describe("o nome em inglês que a Valve põe no texto", () => {
  it("sai do fim da descrição do item", () => {
    const { texto, ingles } = separarIngles(bkb.pt.desc_loc);
    expect(ingles).toBe("Black King Bar (BKB)");
    expect(texto.endsWith("Básica</span>")).toBe(true);
    expect(texto).not.toContain("Em inglês");
  });

  it("sai do começo da descrição da habilidade", () => {
    const manaBreak = antimage.abilities[0]!;
    const { texto, ingles } = separarIngles(manaBreak.desc_loc);
    expect(ingles).toBe("Mana Break");
    expect(texto).toBe("Queima o mana de um adversário a cada ataque e causa dano proporcional ao mana queimado.");
  });

  it("sai da frase de lore no espanhol da América Latina", () => {
    const { texto, ingles } = separarIngles(bkb.es.lore_loc);
    expect(ingles).toBe("Black King Bar");
    expect(texto).toBe("Un poderoso bastón imbuido de la fuerza de los gigantes.");
  });

  it("não mexe no texto em inglês", () => {
    expect(separarIngles(bkb.en.desc_loc)).toEqual({ texto: bkb.en.desc_loc, ingles: null });
  });
});

describe("blocos do item", () => {
  it("separa cada <h1> com o texto dele", () => {
    const blocos = blocosHtml("<h1>Ativa: Cortar Árvore</h1> Destrói.\n\n<h1>Passiva: Transposição</h1> Causa dano.");
    expect(blocos).toEqual([
      { titulo: "Ativa: Cortar Árvore", html: " Destrói.\n\n" },
      { titulo: "Passiva: Transposição", html: " Causa dano." },
    ]);
  });

  it("guarda o texto que vem antes do primeiro título", () => {
    expect(blocosHtml("Solto. <h1>Passiva: X</h1> Y")).toEqual([
      { titulo: null, html: "Solto. " },
      { titulo: "Passiva: X", html: " Y" },
    ]);
  });
});

describe("texto com os números no lugar dos marcadores", () => {
  it("resolve a Adaga de Translocação com o alcance e a espera do jogo", () => {
    const { texto } = separarIngles(blink.desc_loc);
    const [bloco] = blocosHtml(texto);
    const { trechos, faltando } = textoValve(bloco!.html, valoresDe(blink.special_values));
    expect(faltando).toEqual([]);
    expect(trechos).toEqual([
      "Teletransporte-se a um ponto alvo que está a até ",
      ["1200", "v"],
      " unidades de distância.\n\nA Adaga de Translocação não poderá ser usada por ",
      ["3", "v"],
      " segundos após sofrer dano de um herói inimigo ou Roshan.",
    ]);
  });

  it("põe a porcentagem em cada nível, os níveis do Bastão e o destaque da Valve", () => {
    const { texto } = separarIngles(bkb.pt.desc_loc);
    const [bloco] = blocosHtml(texto);
    const { trechos, faltando } = textoValve(bloco!.html, valoresDe(bkb.pt.special_values));
    expect(faltando).toEqual([]);
    expect(trechos).toContainEqual(["60%", "v"]);
    expect(trechos).toContainEqual(["9 / 8 / 7", "v"]);
    expect(trechos).toContainEqual(["Básica", "s"]);
  });

  it("mantém o espaço fino do espanhol antes do símbolo de porcentagem", () => {
    const { texto } = separarIngles(bkb.es.desc_loc);
    const { trechos } = textoValve(blocosHtml(texto)[0]!.html, valoresDe(bkb.es.special_values));
    expect(trechos).toContainEqual(["60 %", "v"]);
  });

  it("deixa %% virar % e não confunde porcentagem solta com marcador", () => {
    const nada: Resolvedor = () => null;
    expect(textoValve("máximo com 0%% de mana", nada).trechos).toEqual(["máximo com 0% de mana"]);
    expect(textoValve("reduz 50% e 30% mais", nada).trechos).toEqual(["reduz 50% e 30% mais"]);
  });

  it("aponta o marcador que não tem valor", () => {
    const { faltando } = textoValve("causa %dano_que_nao_existe% de dano", () => null);
    expect(faltando).toEqual(["dano_que_nao_existe"]);
  });

  it("resolve o marcador de talento {s:bonus_...}", () => {
    const talento = antimage.talents.find((t) => t.name === "special_bonus_unique_antimage_mana_break_damage")!;
    const { trechos } = textoValve(talento.name_loc, (nome) => (nome === "bonus_percent_damage_per_burn" ? [10] : null));
    expect(trechos).toEqual(["+", ["10", "v"], "% de mana queimado como dano para Quebra de Mana"]);
  });

  it("converte o HTML da Valve em trechos e guarda a cor do destaque", () => {
    const { trechos } = textoValve(
      "<b>negrito</b> e <i>itálico</i> <font color='#7d7d7d'>(longa distância)</font> <font color=\"#5b93d1\">Mágico</font>&nbsp;&amp;",
      () => null,
    );
    expect(trechos).toEqual([
      ["negrito", "b"],
      " e ",
      ["itálico", "i"],
      " ",
      ["(longa distância)", "m"],
      " ",
      ["Mágico", "s", "#5b93d1"],
      " &",
    ]);
  });
});
