import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const trocas: { dados: Record<string, unknown>; filtros: [string, unknown][] }[] = [];
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: (tabela: string) => ({
      update: (dados: Record<string, unknown>) => {
        const troca = { dados: { tabela, ...dados }, filtros: [] as [string, unknown][] };
        trocas.push(troca);
        const corrente = {
          eq: (coluna: string, valor: unknown) => {
            troca.filtros.push([coluna, valor]);
            return troca.filtros.length >= 2 ? Promise.resolve({ error: null }) : corrente;
          },
        };
        return corrente;
      },
    }),
  }),
}));

const { nickDaSteamAoLigar } = await import("./steam-nick");

describe("nickDaSteamAoLigar: ao ligar a Steam, o nick vira o nome da Steam", () => {
  beforeEach(() => {
    trocas.length = 0;
  });

  it("grava o nome da Steam no nick, só de quem nunca escolheu o próprio nick", async () => {
    await nickDaSteamAoLigar("pessoa", "  Nasky ");
    expect(trocas).toEqual([{ dados: { tabela: "profiles", username: "Nasky" }, filtros: [["id", "pessoa"], ["official_nick_set", false]] }]);
  });

  it("nome da Steam que não serve (cara de site, curto) não mexe no nick", async () => {
    await nickDaSteamAoLigar("pessoa", "csgo500.com");
    await nickDaSteamAoLigar("pessoa", "x");
    await nickDaSteamAoLigar("pessoa", null);
    expect(trocas).toHaveLength(0);
  });
});
