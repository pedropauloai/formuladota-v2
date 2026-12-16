import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateSession } from "./middleware";

const h = vi.hoisted(() => ({
  logado: false,
  status: "ok",
  steam: vi.fn(),
}));

vi.mock("@/lib/env", () => ({ publicEnv: {} }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: h.logado ? { id: "visitante-teste" } : null } }) },
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          single: () => {
            expect(table).toBe("profiles");
            return { data: { doctrine_accepted_at: null, behavior_status: h.status } };
          },
          maybeSingle: () => {
            expect(table).toBe("steam_links");
            h.steam();
            return { data: null };
          },
        }),
      }),
    }),
  }),
}));

async function abrir(path: string, method = "GET") {
  const res = await updateSession(new NextRequest("https://teste.invalid" + path, {
    method, headers: { "accept-language": "pt-BR" },
  }));
  return res.headers.get("location")?.replace("https://teste.invalid", "") ?? res.status;
}

describe("leitura do ranking sem Steam", () => {
  beforeEach(() => {
    h.logado = true;
    h.status = "ok";
    h.steam.mockClear();
  });

  it.each([true, false])("abre só a vitrine (logado: %s)", async (logado) => {
    h.logado = logado;
    expect(await abrir("/ranking?q=nome")).toBe(200);
    expect(await abrir("/ranking", "HEAD")).toBe(200);
    expect(await abrir("/mmr")).toBe(200);
    expect(await abrir("/partidas")).toBe(200);
    expect(h.steam).not.toHaveBeenCalled();
    expect(await abrir("/ranking/detalhes")).toBe(logado ? "/vincular/steam" : "/");
    // POST de quem já está logado continua pedindo Steam; o visitante mantém a ação de login do menu.
    expect(await abrir("/ranking", "POST")).toBe(logado ? "/vincular/steam" : 200);
  });

  it("mantém a exigência de Steam para agir e a restrição de conduta no ranking", async () => {
    expect(await abrir("/criar-lobby")).toBe("/vincular/steam");
    expect(await abrir("/checkout")).toBe("/vincular/steam");
    h.status = "banned";
    expect(await abrir("/ranking")).toBe("/banned");
  });
});
