import { readFileSync } from "node:fs";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import pt from "../../../../messages/pt.json";
import es from "../../../../messages/es.json";
import type { EventoRef } from "@/lib/dota/dicas/alvo";
import type { DicaEvento, LinhaEvento } from "@/lib/dota/dicas/tipos";
import { buildTimeline, nameKey, sourceFromMatch } from "@/lib/dota/timeline/build";
import type { Raw } from "@/lib/dota/timeline/read";
import type { TimelineData } from "@/lib/dota/timeline/types";
import type { T } from "./event-labels";
import { dicaDoEvento } from "./event-tip";
import { numberFormats } from "./format";

// A partida real 9112676726 (a mesma de timeline.test.ts): o PPA de Tinker nos Iluminados, derrota em 53:59.
const MATCH = JSON.parse(readFileSync(new URL("../../../lib/dota/__fixtures__/opendota-9112676726-analisada.json", import.meta.url), "utf8")) as Raw;
const DATA = buildTimeline(sourceFromMatch(MATCH, new Map([[nameKey("radiant", 0), "PPA"]]))) as TimelineData;

const tradutor = (messages: Record<string, unknown>, locale: string) =>
  createTranslator({ locale, messages, namespace: "linhaTempo" }) as unknown as T;

function dica(ref: EventoRef, idioma: "pt" | "es" = "pt"): DicaEvento {
  const resultado = dicaDoEvento(DATA, ref, tradutor(idioma === "pt" ? pt : es, idioma), numberFormats(idioma));
  if (!resultado) throw new Error(`sem dica para ${JSON.stringify(ref)}`);
  return resultado;
}

/** Cada linha como o jogador lê: a frase com os nomes, "rótulo: valor" e "rótulo: heróis". */
function linhas(d: DicaEvento): string[] {
  const texto = (l: LinhaEvento) => {
    if ("frase" in l) return l.frase.map((p) => (typeof p === "string" ? p : p.nome)).join("");
    if ("valor" in l) return `${l.rotulo}: ${l.valor}`;
    return `${l.rotulo}: ${l.herois.map((h) => h.nome).join(", ") || l.vazio}`;
  };
  return d.secoes.flat().map(texto);
}

describe("dica de cada acontecimento da aba Gráficos (partida real)", () => {
  it("vítima: quem matou quem, no segundo, com o ouro em jogo", () => {
    const d = dica({ tipo: "vitima", jogador: 0, t: 430 });
    expect(d).toMatchObject({ titulo: "Vítima", tempo: "7:10", icone: { heroi: { nome: "Jakiro", time: "dire" } } });
    expect(linhas(d)).toEqual(["Jakiro foi morto(a) por Tinker (+277 de ouro)", "Ouro perdido pela vítima: 42"]);
  });

  it("vítima no espanhol da América Latina segue a ordem do jogo", () => {
    const d = dica({ tipo: "vitima", jogador: 0, t: 430 }, "es");
    expect(d.titulo).toBe("Víctima");
    expect(linhas(d)[0]).toBe("Tinker asesinó a Jakiro (+277 de oro)");
  });

  it("morte: quem matou e o preço inteiro do box", () => {
    const d = dica({ tipo: "morte", indice: 5 });
    expect(d).toMatchObject({ titulo: "Morte", tempo: "5:21", icone: { heroi: { nome: "Tinker" } } });
    expect(linhas(d)).toEqual(["Tinker foi morto(a) por Jakiro", "Fora: 21 s", "Perdido: 36", "Entregue: 302", "Farm perdido: 79", "Preço: 417"]);
    expect(d.secoes[1]?.at(-1)).toMatchObject({ forte: true });
  });

  it("morte para a torre diz que foi a torre", () => {
    expect(linhas(dica({ tipo: "morte", indice: 31 }))[0]).toBe("Tinker foi morto(a) por torre");
  });

  it("runa: o nome e a cor do jogo e quem coletou", () => {
    const d = dica({ tipo: "runa", indice: 10 });
    expect(d).toMatchObject({ titulo: "Runa de Sabedoria", cor: "#FFC0CB", tempo: "7:32" });
    expect(linhas(d)).toEqual(["Coletada por Tinker"]);
  });

  it("recompra: quem fez e depois de qual morte", () => {
    const d = dica({ tipo: "recompra", indice: 1 });
    expect(d).toMatchObject({ titulo: "Recompra", tempo: "34:45" });
    expect(linhas(d)).toEqual(["Tinker usou a recompra", "Depois de morrer para Mirana aos 34:05"]);
  });

  it("sentinela: de quem, o tipo, quanto durou e quem destruiu", () => {
    const destruida = dica({ tipo: "sentinela", indice: 1 });
    expect(destruida).toMatchObject({ titulo: "Sentinela Observadora", tempo: "-0:20 a 3:16", icone: { item: "ward_observer" } });
    expect(linhas(destruida)).toEqual(["Posta por Clinkz", "Durou: 3:36", "Destruída por Mirana"]);
    expect(linhas(dica({ tipo: "sentinela", indice: 2 }))).toEqual(["Posta por Nyx Assassin", "Durou: 7:00", "Expirou"]);
    const ateOFim = dica({ tipo: "sentinela", indice: 115 });
    expect(ateOFim).toMatchObject({ titulo: "Sentinela Reveladora", tempo: "47:21 a 53:59" });
    expect(linhas(ateOFim)).toEqual(["Posta por Ring Master", "Durou: 6:38", "Ficou até o fim da partida"]);
  });

  it("prédio: qual foi, quem derrubou e quando", () => {
    const torre = dica({ tipo: "predio", id: "radiant_tower1_bot" });
    expect(torre).toMatchObject({ titulo: "Torre nível 1 de baixo dos Iluminados", tempo: "15:24", icone: { simbolo: "torre", time: "radiant" } });
    expect(linhas(torre)).toEqual(["Derrubada por Tidehunter"]);
    expect(linhas(dica({ tipo: "predio", id: "radiant_tower1_top" }))).toEqual(["Derrubada pelos Temidos"]);
    expect(dica({ tipo: "predio", id: "radiant_melee_rax_mid" })).toMatchObject({ titulo: "Quartel de guerreiros do meio dos Iluminados", tempo: "31:27" });
    expect(linhas(dica({ tipo: "predio", id: "radiant_melee_rax_mid" }))).toEqual(["Derrubado por Shadow Shaman"]);
    const dePe = dica({ tipo: "predio", id: "radiant_tower2_top" });
    expect(dePe.tempo).toBeNull();
    expect(linhas(dePe)).toEqual(["De pé até o fim da partida"]);
  });

  it("objetivos da faixa: primeira vítima, Tormenta e Roshan com a Égide", () => {
    const sangue = dica({ tipo: "objetivo", indice: 0 });
    expect(sangue).toMatchObject({ titulo: "Primeira vítima", tempo: "1:36" });
    expect(linhas(sangue)).toEqual(["Tidehunter foi morto(a) por Luna (+349 de ouro)", "Ouro perdido pela vítima: 22"]);
    const tormenta = dica({ tipo: "objetivo", indice: 7 });
    expect(tormenta).toMatchObject({ titulo: "Tormenta", tempo: "29:36" });
    expect(linhas(tormenta)).toEqual(["Abatida pelos Iluminados"]);
    const roshan = dica({ tipo: "objetivo", indice: 18 });
    expect(roshan).toMatchObject({ titulo: "Roshan", tempo: "37:47" });
    expect(linhas(roshan)).toEqual(["Abatido pelos Temidos", "Lycan pegou a Égide aos 37:48"]);
    expect(dica({ tipo: "objetivo", indice: 1 }).titulo).toBe("Torre nível 1 de baixo dos Iluminados");
  });

  it("batalha: quem morreu de cada lado e o ouro trocado", () => {
    const d = dica({ tipo: "batalha", indice: 0 });
    expect(d).toMatchObject({ titulo: "Batalha entre equipes", tempo: "5:06 a 5:51", icone: { simbolo: "batalha", time: "dire" } });
    expect(linhas(d)).toEqual(["Mortes dos Iluminados: Tinker, Nyx Assassin", "Mortes dos Temidos: Jakiro", "190 de ouro para os Temidos"]);
  });

  it("Roshan no minimapa: vivo, abatido com a Égide e talvez de volta", () => {
    expect(linhas(dica({ tipo: "roshan", t: 600 }))).toEqual(["Roshan vivo"]);
    expect(linhas(dica({ tipo: "roshan", t: 2300 }))).toEqual(["Roshan abatido pelos Temidos às 37:47", "Égide com Lycan"]);
    expect(linhas(dica({ tipo: "roshan", t: 2900 }))[0]).toBe("Roshan pode ter voltado");
  });

  it("portal: o nome do jogo e o texto sem dizer onde ficam (o 7.42 tirou os portais dos cantos)", () => {
    const d = dica({ tipo: "portal" });
    expect(d.titulo).toBe("Portal Gêmeo");
    expect(linhas(d)[0]).toMatch(/canalização/);
    expect(linhas(d)[0]).not.toMatch(/canto/);
  });

  it("acontecimento que não existe nesta partida não abre caixinha", () => {
    const t = tradutor(pt, "pt");
    const fmt = numberFormats("pt");
    expect(dicaDoEvento(DATA, { tipo: "morte", indice: 9999 }, t, fmt)).toBeNull();
    expect(dicaDoEvento(DATA, { tipo: "predio", id: "radiant_tower9_mid" }, t, fmt)).toBeNull();
    expect(dicaDoEvento(DATA, { tipo: "vitima", jogador: 42, t: 430 }, t, fmt)).toBeNull();
    expect(dicaDoEvento(null, { tipo: "portal" }, t, fmt)).toBeNull();
  });
});
