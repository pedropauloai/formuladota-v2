import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import pt from "../../../messages/pt.json";
import { filtrarPaginas, paginasDaBusca, TODAS_AS_PAGINAS, type FiltroPaginas } from "./paginas";

const APP = fileURLToPath(new URL("../../app", import.meta.url));
const DESLIGADO: FiltroPaginas = {
  logado: false,
  admin: false,
  loja: false,
  lojaShards: false,
  sala: false,
  liga: false,
  rankedComPro: false,
  minhasPartidas: false,
  condutaLiga: false,
  chatGlobal: false,
};
const chaves = (filtro: Partial<FiltroPaginas>) => paginasDaBusca({ ...DESLIGADO, ...filtro }).map((p) => p.chave);

describe("páginas da busca: filtro por chave e por admin", () => {
  it("visitante com tudo desligado vê só as páginas abertas", () => {
    expect(chaves({})).toEqual(["meta", "liga", "partidas", "ranking", "mmr", "overlay", "planos", "novidades", "conduta"]);
  });

  it("separa a loja de Shards da loja e só a oferece com a chave própria", () => {
    expect(chaves({ loja: true, admin: true })).not.toContain("shards");
    expect(chaves({ lojaShards: true })).toContain("shards");
    expect(TODAS_AS_PAGINAS.find((p) => p.chave === "shards")?.href).toBe("/planos/shards");
  });

  it("quem entrou ganha coleção, perfil e configurações", () => {
    expect(chaves({ logado: true })).toEqual(["meta", "liga", "partidas", "ranking", "mmr", "overlay", "planos", "novidades", "colecao", "perfil", "configuracoes", "conduta"]);
  });

  it("cada página atrás de chave aparece só com a chave ligada, no lugar dela na barra", () => {
    expect(chaves({ loja: true })).toEqual(["meta", "liga", "partidas", "ranking", "mmr", "overlay", "loja", "fila", "planos", "novidades", "conduta"]);
    expect(chaves({ sala: true })).toContain("sala");
    expect(chaves({ liga: true })).toEqual(expect.arrayContaining(["ranking", "times", "torneios"]));
    expect(chaves({ rankedComPro: true })).toContain("subirMmr");
    expect(chaves({ logado: true, minhasPartidas: true })).toContain("minhasPartidas");
    expect(chaves({ logado: true })).not.toContain("minhasPartidas");
  });

  it("Minhas partidas pede quem entrou, mesmo com a chave ligada", () => {
    expect(chaves({ minhasPartidas: true })).not.toContain("minhasPartidas");
  });

  it("as páginas do admin só aparecem para o admin", () => {
    expect(chaves({ logado: true }).some((c) => c.startsWith("admin"))).toBe(false);
    const doAdmin = paginasDaBusca({ ...DESLIGADO, logado: true, admin: true }).filter((p) => p.grupo === "admin");
    expect(doAdmin.map((p) => p.href)).toEqual([
      "/admin/dashboard",
      "/admin/loja",
      "/admin/loja/compras",
      "/admin/loja/agenda",
      "/admin/loja/fila",
      "/admin/battlepass",
      "/admin/enquetes",
      "/admin/users",
      "/admin/temporadas",
      "/admin/torneios",
      "/admin/lobbies",
      "/admin/partidas",
    ]);
  });

  it("a chave vale também para o admin: desligada, a página some para ele", () => {
    const desligadas = chaves({ logado: true, admin: true });
    for (const chave of ["fila", "sala", "subirMmr", "adminSalas", "adminPros", "adminFichas", "adminConduta", "adminChat"]) expect(desligadas).not.toContain(chave);
    const ligadas = chaves({ logado: true, admin: true, loja: true, sala: true, rankedComPro: true, condutaLiga: true, chatGlobal: true });
    expect(ligadas).toEqual(expect.arrayContaining(["fila", "sala", "subirMmr", "adminSalas", "adminPros", "adminFichas", "adminConduta", "adminChat"]));
  });

  it("cada endereço é uma página que existe no site", () => {
    for (const p of TODAS_AS_PAGINAS) {
      // A query string não é caminho: /me?tab=conta é a página /me.
      const caminho = p.href?.split("?")[0] ?? null;
      if (caminho) expect(existsSync(join(APP, ...caminho.split("/").filter(Boolean), "page.tsx")), caminho).toBe(true);
    }
  });

  it("Minhas partidas leva direto à aba Histórico da conta do perfil", () => {
    expect(TODAS_AS_PAGINAS.find((p) => p.chave === "minhasPartidas")?.href).toBe("/me?tab=conta");
  });

  it("o menu inteiro da coluna do admin está na busca, na mesma ordem", () => {
    const layout = readFileSync(join(APP, "admin", "layout.tsx"), "utf8");
    const doMenu = [...layout.matchAll(/AdminNavLink href="([^"]+)"/g)].map((m) => m[1]);
    expect(doMenu.length).toBeGreaterThan(10);
    expect(TODAS_AS_PAGINAS.filter((p) => p.grupo === "admin").map((p) => p.href)).toEqual(doMenu);
  });

  it("o que se digita filtra as páginas pelo rótulo e pelos termos, e sem nada vêm todas na ordem da barra", () => {
    const rotuladas = paginasDaBusca({ ...DESLIGADO, logado: true, loja: true }).map((p) => ({
      ...p,
      rotulo: pt.buscaPaginas.paginas[p.chave],
      termos: pt.buscaPaginas.termos[p.chave],
    }));
    const achadas = (consulta: string) => filtrarPaginas(consulta, rotuladas).map((p) => p.chave);
    expect(achadas("")).toEqual(rotuladas.map((p) => p.chave));
    expect(achadas("como funciona o mmr")[0]).toBe("mmr");
    expect(achadas("ranking")[0]).toBe("ranking");
    expect(achadas("fila")[0]).toBe("fila");
    expect(achadas("FILA")[0]).toBe("fila");
    expect(achadas("config")).toEqual(["configuracoes"]);
    expect(achadas("battlepass")).toEqual(["planos"]);
    expect(achadas("colecao")).toEqual(["colecao"]);
    expect(achadas("xyzw")).toEqual([]);
  });

  it("toda página tem o rótulo e os termos de busca em português", () => {
    const busca = (pt as Record<string, unknown>).buscaPaginas as { paginas?: Record<string, unknown>; termos?: Record<string, unknown> } | undefined;
    for (const p of TODAS_AS_PAGINAS) {
      expect(typeof busca?.paginas?.[p.chave], p.chave).toBe("string");
      expect(typeof busca?.termos?.[p.chave], p.chave).toBe("string");
    }
  });
});
