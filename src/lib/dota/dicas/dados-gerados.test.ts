import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { VERSAO_DICAS } from "./versao";

// O que o `pnpm gen:dicas` gravou em public/dicas: nenhuma dica pode chegar ao jogador com marcador cru da Valve.
const PASTA = fileURLToPath(new URL("../../../../public/dicas", import.meta.url));

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : [caminho];
  });
}

const todos = arquivos(PASTA).map((caminho) => ({
  caminho: relative(PASTA, caminho).replace(/\\/g, "/"),
  texto: readFileSync(caminho, "utf8").replace(/\r\n/g, "\n"),
}));

const MARCADOR_CRU = /%[A-Za-z_][A-Za-z0-9_]*%|\{[a-z]:[A-Za-z0-9_]+\}|\$[a-z_]{3,}/;

describe("dicas geradas em public/dicas", () => {
  it("varre os três idiomas e os três tipos de dica", () => {
    // Controle: o leitor acha as dicas de verdade (item, habilidade e herói em pt, en e es).
    expect(todos.length).toBeGreaterThan(3000);
    for (const idioma of ["pt", "en", "es"]) {
      for (const tipo of ["item", "habilidade", "heroi"]) {
        expect(todos.some((a) => a.caminho.startsWith(`${idioma}/${tipo}/`))).toBe(true);
      }
    }
  });

  it("não deixa marcador da Valve sem número em nenhuma dica", () => {
    const comMarcador = todos.filter((a) => MARCADOR_CRU.test(a.texto)).map((a) => a.caminho);
    expect(comMarcador).toEqual([]);
  });

  it("acha o número do jogo na dica do Bastão Preto da Realeza (controle positivo)", () => {
    const bkb = JSON.parse(todos.find((a) => a.caminho === "pt/item/black_king_bar.json")!.texto);
    expect(bkb.nome).toBe("Bastão Preto da Realeza");
    expect(JSON.stringify(bkb.blocos)).toContain('["60%","v"]');
    expect(MARCADOR_CRU.test("Concede %spell_reduce%%% de resistência")).toBe(true);
  });

  it("tem a versão do endereço igual ao hash do conteúdo gravado", () => {
    const hash = createHash("sha256");
    for (const { caminho, texto } of [...todos].sort((a, b) => (a.caminho < b.caminho ? -1 : 1))) hash.update(`${caminho}\n${texto.replace(/\n$/, "")}\n`);
    expect(hash.digest("hex").slice(0, 10)).toBe(VERSAO_DICAS);
  });
});
