import { describe, expect, it } from "vitest";
import type { Pessoa } from "../pessoas";
import { NomesDaSala } from "./nomes-da-sala";

/** A sessão de mentira: guarda os nomes recebidos e conta cada busca, com o nome que o servidor tem agora. */
function sala(servidor: Record<string, string>, falha = false) {
  let pessoas: Record<string, Pessoa> = {};
  const buscas: string[][] = [];
  const nomes = new NomesDaSala(
    async (ids) => {
      buscas.push(ids);
      if (falha) return { ok: false as const, code: "rede" };
      return { ok: true as const, data: Object.fromEntries(ids.filter((id) => id in servidor).map((id) => [id, { nome: servidor[id] ?? "", avatarUrl: null }])) };
    },
    () => pessoas,
    (novas) => {
      pessoas = { ...pessoas, ...novas };
    },
  );
  return { nomes, buscas, pessoas: () => pessoas, servidor };
}

describe("NomesDaSala: os nomes de quem aparece na sala", () => {
  it("busca só quem ainda não tem nome, e uma vez só", async () => {
    const s = sala({ a: "Ana", b: "Bia" });
    await s.nomes.garantir(["a", "b", "a"], 0);
    await s.nomes.garantir(["a", "b"], 1_000);
    expect(s.buscas).toEqual([["a", "b"]]);
    expect(s.pessoas().a?.nome).toBe("Ana");
  });

  it("passado um minuto, busca de novo todos: o nick corrigido pelo admin chega a quem está na sala", async () => {
    const s = sala({ a: "brunosttrj_89878" });
    await s.nomes.garantir(["a"], 0);
    s.servidor.a = "Nasky";
    await s.nomes.garantir(["a"], 30_000);
    expect(s.pessoas().a?.nome).toBe("brunosttrj_89878");
    await s.nomes.garantir(["a"], 60_000);
    expect(s.pessoas().a?.nome).toBe("Nasky");
  });

  it("renovar uma pessoa busca o nome dela na hora (quem corrigiu vê sem esperar)", async () => {
    const s = sala({ a: "velho" });
    await s.nomes.garantir(["a"], 0);
    s.servidor.a = "Novo";
    await s.nomes.renovar("a");
    expect(s.pessoas().a?.nome).toBe("Novo");
  });

  it("a busca que falhou é tentada de novo na próxima vez", async () => {
    const s = sala({ a: "Ana" }, true);
    await s.nomes.garantir(["a"], 0);
    await s.nomes.garantir(["a"], 1_000);
    expect(s.buscas).toEqual([["a"], ["a"]]);
  });
});
