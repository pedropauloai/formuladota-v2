import { describe, expect, it, vi } from "vitest";
import type { Db } from "./dados-sala";
import { salaDoEndereco } from "./endereco";

vi.mock("server-only", () => ({}));

interface Linha {
  id: string;
  slug: string;
  old_slugs: string[];
  is_test: boolean;
  status: "aberta" | "encerrada";
}

/** Banco de mentira com a mesma corrente de consulta do endereço (select, eq, contains, order, limit). */
function banco(linhas: Linha[]): Db {
  const consulta = () => {
    let resto = [...linhas];
    const q = {
      select: () => q,
      eq: (coluna: keyof Linha, valor: unknown) => {
        resto = resto.filter((l) => l[coluna] === valor);
        return q;
      },
      contains: (coluna: "old_slugs", valores: string[]) => {
        resto = resto.filter((l) => valores.every((v) => l[coluna].includes(v)));
        return q;
      },
      order: () => q,
      limit: () => q,
      maybeSingle: async () => ({ data: resto[0] ? { id: resto[0].id, slug: resto[0].slug } : null, error: null }),
    };
    return q;
  };
  return { from: () => consulta() } as unknown as Db;
}

const canal = (id: string, slug: string, antigos: string[] = [], extra: Partial<Linha> = {}): Linha => ({
  id, slug, old_slugs: antigos, is_test: false, status: "aberta", ...extra,
});

describe("salaDoEndereco: o link do canal pelo nome", () => {
  it("o nome atual leva ao canal", async () => {
    const db = banco([canal("a", "party-1")]);
    expect(await salaDoEndereco(db, "party-1")).toEqual({ id: "a", slug: "party-1" });
  });

  it("o nome antigo de um canal renomeado leva ao canal, que responde com o nome atual", async () => {
    const db = banco([canal("a", "duo", ["party-1"])]);
    expect(await salaDoEndereco(db, "party-1")).toEqual({ id: "a", slug: "duo" });
  });

  it("o nome atual de outro canal vem antes do nome antigo", async () => {
    const db = banco([canal("a", "duo", ["party-1"]), canal("b", "party-1")]);
    expect(await salaDoEndereco(db, "party-1")).toEqual({ id: "b", slug: "party-1" });
  });

  it("o nome antigo de um canal de teste não vale fora do servidor de teste", async () => {
    const db = banco([canal("a", "duo", ["party-1"], { is_test: true })]);
    expect(await salaDoEndereco(db, "party-1")).toBeNull();
  });

  it("um nome que nunca foi de canal nenhum não leva a sala nenhuma", async () => {
    const db = banco([canal("a", "duo", ["party-1"])]);
    expect(await salaDoEndereco(db, "geral")).toBeNull();
  });
});
