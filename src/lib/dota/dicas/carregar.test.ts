import { describe, expect, it } from "vitest";
import { criarCarregador, enderecoDica } from "./carregar";
import { ESTATISTICAS } from "./estatisticas";
import { VERSAO_DICAS } from "./versao";

function respostas(mapa: Record<string, () => Response>) {
  const pedidos: string[] = [];
  const buscar = async (url: string) => {
    pedidos.push(url);
    const resposta = mapa[url.split("?")[0]!];
    if (!resposta) throw new Error("sem rede");
    return resposta();
  };
  return { pedidos, buscar };
}

describe("leitura das dicas no navegador", () => {
  it("monta o endereço com o idioma e a versão do conteúdo, que fura o cache a cada patch", () => {
    expect(enderecoDica("pt", "item", "blink")).toBe(`/dicas/pt/item/blink.json?v=${VERSAO_DICAS}`);
    expect(enderecoDica("es", "heroi", "1")).toBe(`/dicas/es/heroi/1.json?v=${VERSAO_DICAS}`);
  });

  it("busca uma vez só e guarda em memória para os próximos mouses", async () => {
    const { pedidos, buscar } = respostas({ "/dicas/pt/item/blink.json": () => Response.json({ nome: "Adaga de Translocação" }) });
    const carregador = criarCarregador(buscar);
    expect(carregador.pronta("pt", "item", "blink")).toBeUndefined();
    const [a, b] = await Promise.all([carregador.carregar("pt", "item", "blink"), carregador.carregar("pt", "item", "blink")]);
    expect(a).toEqual({ nome: "Adaga de Translocação" });
    expect(b).toBe(a);
    expect(carregador.pronta("pt", "item", "blink")).toBe(a);
    expect(pedidos).toHaveLength(1);
  });

  it("guarda que a dica não existe (404) e não pergunta de novo", async () => {
    const { pedidos, buscar } = respostas({ "/dicas/pt/item/velho.json": () => new Response("", { status: 404 }) });
    const carregador = criarCarregador(buscar);
    expect(await carregador.carregar("pt", "item", "velho")).toBeNull();
    expect(await carregador.carregar("pt", "item", "velho")).toBeNull();
    expect(carregador.pronta("pt", "item", "velho")).toBeNull();
    expect(pedidos).toHaveLength(1);
  });

  it("tenta de novo no próximo mouse quando a rede falhou", async () => {
    const { pedidos, buscar } = respostas({});
    const carregador = criarCarregador(buscar);
    expect(await carregador.carregar("pt", "habilidade", "antimage_blink")).toBeNull();
    expect(carregador.pronta("pt", "habilidade", "antimage_blink")).toBeUndefined();
    await carregador.carregar("pt", "habilidade", "antimage_blink");
    expect(pedidos).toHaveLength(2);
  });
});

describe("textos das estatísticas", () => {
  it("têm nome e linha nos três idiomas, sem travessão no que o site escreve", () => {
    for (const [id, idiomas] of Object.entries(ESTATISTICAS)) {
      for (const idioma of ["pt", "en", "es"] as const) {
        const texto = idiomas[idioma];
        expect(texto.nome.trim(), `${id} ${idioma}`).not.toBe("");
        expect(texto.texto.trim(), `${id} ${idioma}`).not.toBe("");
        expect(texto.texto, `${id} ${idioma}`).not.toMatch(/[—–]/);
      }
    }
    expect(Object.keys(ESTATISTICAS).length).toBeGreaterThan(40);
  });
});
