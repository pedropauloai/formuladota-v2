import { describe, expect, it } from "vitest";
import catalogo from "@/data/dota-heroes.json";
import oficiais from "@/data/dota-hero-aliases.json";
import { APELIDOS_BR, lerApelidosDoJogo } from "./apelidos";
import { buscarHerois, indiceDeHerois, type ApelidosDoJogo } from "./herois";

const doJogo = oficiais as ApelidosDoJogo[];
const indice = indiceDeHerois(catalogo, doJogo, APELIDOS_BR);
const primeiro = (consulta: string) => buscarHerois(consulta, indice)[0]?.heroi.nome;
const topo = (consulta: string, n: number) => buscarHerois(consulta, indice).slice(0, n).map((a) => a.heroi.nome).sort();
const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

describe("apelidos dos arquivos do jogo (NameAliases)", () => {
  it("separa por ponto e vírgula ou vírgula, com ou sem espaço", () => {
    expect(lerApelidosDoJogo("am;wei")).toEqual(["am", "wei"]);
    expect(lerApelidosDoJogo("Rizzrack; Shredder; Timbersaw")).toEqual(["Rizzrack", "Shredder", "Timbersaw"]);
    expect(lerApelidosDoJogo("dk,davion,dragon's blood")).toEqual(["dk", "davion", "dragon's blood"]);
    expect(lerApelidosDoJogo(";; ,")).toEqual([]);
    expect(lerApelidosDoJogo(undefined)).toEqual([]);
  });

  it("não repete o mesmo apelido escrito de outro jeito", () => {
    expect(lerApelidosDoJogo("ES;es; Es")).toEqual(["ES"]);
  });

  it("todo herói do catálogo tem a linha dele no arquivo gerado do jogo", () => {
    const comLinha = new Set(doJogo.map((h) => h.id));
    expect(catalogo.filter((h) => !comLinha.has(h.id)).map((h) => h.name_en)).toEqual([]);
    expect(doJogo.find((h) => h.id === 1)).toEqual({ id: 1, interno: "antimage", apelidos: ["am", "wei"] });
  });
});

describe("casamento dos apelidos", () => {
  it("as siglas do doteiro levam ao herói certo em primeiro", () => {
    expect(primeiro("am")).toBe("Anti-Mage");
    expect(primeiro("cm")).toBe("Crystal Maiden");
    expect(primeiro("wr")).toBe("Windranger");
    expect(primeiro("pa")).toBe("Phantom Assassin");
    expect(primeiro("sf")).toBe("Shadow Fiend");
    expect(primeiro("qop")).toBe("Queen of Pain");
    expect(primeiro("od")).toBe("Outworld Devourer");
    expect(primeiro("np")).toBe("Nature's Prophet");
    expect(primeiro("furion")).toBe("Nature's Prophet");
    expect(primeiro("wk")).toBe("Wraith King");
  });

  it("sigla que a Valve dá a mais de um herói traz todos eles no topo", () => {
    expect(topo("es", 3)).toEqual(["Earth Spirit", "Earthshaker", "Ember Spirit"]);
    expect(topo("bm", 3)).toEqual(["Beastmaster", "Brewmaster", "Broodmother"]);
  });

  it("maiúscula, espaço, hífen e apóstrofo não atrapalham", () => {
    expect(primeiro("AM")).toBe("Anti-Mage");
    expect(primeiro("Anti Mage")).toBe("Anti-Mage");
    expect(primeiro("antimage")).toBe("Anti-Mage");
    expect(primeiro("natures")).toBe("Nature's Prophet");
    expect(primeiro("  QoP ")).toBe("Queen of Pain");
  });

  it("o começo e um pedaço do nome também acham", () => {
    expect(primeiro("invo")).toBe("Invoker");
    expect(primeiro("tink")).toBe("Tinker");
    expect(primeiro("maiden")).toBe("Crystal Maiden");
    expect(primeiro("shaker")).toBe("Earthshaker");
  });

  it("duas letras são lidas como sigla antes de começo de nome", () => {
    expect(primeiro("dr")).toBe("Drow Ranger");
    expect(primeiro("tp")).toBe("Treant Protector");
  });

  it("começo de palavra do nome vem antes de começo de apelido", () => {
    const sp = buscarHerois("sp", indice).map((a) => a.heroi.nome);
    expect(sp.indexOf("Storm Spirit")).toBeLessThan(sp.indexOf("Broodmother"));
  });

  it("o nome antigo do arquivo do jogo acha o herói", () => {
    expect(primeiro("nevermore")).toBe("Shadow Fiend");
    expect(primeiro("zuus")).toBe("Zeus");
    expect(primeiro("wisp")).toBe("Io");
    expect(primeiro("skeleton king")).toBe("Wraith King");
  });

  it("diz qual apelido casou, e nada quando foi pelo nome ou o apelido já está no nome", () => {
    expect(buscarHerois("am", indice)[0]?.apelido).toBe("am");
    expect(buscarHerois("furion", indice)[0]?.apelido).toBe("furion");
    expect(buscarHerois("invo", indice)[0]?.apelido).toBeNull();
    expect(buscarHerois("ember", indice)[0]).toMatchObject({ heroi: { nome: "Ember Spirit" }, apelido: null });
  });

  it("o endereço de cada herói é o da ficha", () => {
    expect(buscarHerois("np", indice)[0]?.heroi.slug).toBe("natures-prophet");
    expect(buscarHerois("am", indice)[0]?.heroi.slug).toBe("anti-mage");
  });

  it("sem nada digitado vem a lista inteira, em ordem alfabética", () => {
    const todos = buscarHerois("", indice);
    expect(todos).toHaveLength(catalogo.length);
    expect(todos.slice(0, 3).map((a) => a.heroi.nome)).toEqual(["Abaddon", "Alchemist", "Ancient Apparition"]);
  });

  it("o limite corta a lista, e o que não casa com nada não traz herói", () => {
    expect(buscarHerois("a", indice, 6)).toHaveLength(6);
    expect(buscarHerois("xyzw", indice)).toEqual([]);
  });
});

describe("apelidos brasileiros", () => {
  const brasileiros = Object.entries(APELIDOS_BR).flatMap(([id, lista]) => lista.map((apelido) => ({ id: Number(id), apelido })));

  it("cada um leva ao herói dele em primeiro", () => {
    expect(brasileiros.length).toBeGreaterThan(0);
    for (const { id, apelido } of brasileiros) expect(buscarHerois(apelido, indice)[0]?.heroi.id, apelido).toBe(id);
  });

  it("a lista só tem o que falta: nada repete apelido oficial, nome antigo ou pedaço do nome", () => {
    for (const { id, apelido } of brasileiros) {
      const heroi = catalogo.find((h) => h.id === id);
      const jogo = doJogo.find((h) => h.id === id);
      const jaAcha = [heroi?.name_en ?? "", jogo?.interno ?? "", ...(jogo?.apelidos ?? [])].map(semAcento);
      expect(jaAcha.some((termo) => termo.includes(semAcento(apelido))), apelido).toBe(false);
    }
  });

  it("a lista continua curta", () => {
    expect(brasileiros.length).toBeLessThanOrEqual(10);
  });
});
