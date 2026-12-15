import { beforeEach, describe, expect, it, vi } from "vitest";

const stubs = vi.hoisted(() => ({
  from: vi.fn(),
  chave: vi.fn(),
  assinatura: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("react", () => ({ cache: (fn: unknown) => fn }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: stubs.from }) }));
vi.mock("@/lib/battlepass/server", () => ({ hasActiveBattlepass: stubs.assinatura }));
vi.mock("./flag", () => ({ minhasPartidasOn: stubs.chave }));

import { acessoDe } from "./pagina-server";

const usuario = "usuario-ficticio";

function preparar(data: { gratis: boolean }[] | null, error: unknown = null) {
  const limit = vi.fn().mockResolvedValue({ data, error });
  const eq = vi.fn().mockReturnValue({ limit });
  const select = vi.fn().mockReturnValue({ eq });
  stubs.from.mockImplementation((tabela: string) => {
    if (tabela === "steam_links") return {
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { steam_id_64: "76561197960265729" }, error: null }),
        }),
      }),
    };
    if (tabela === "relatorios_partida") return { select };
    throw new Error(`Tabela inesperada: ${tabela}`);
  });
  return { eq, limit };
}

describe("acessoDe: existência de relatório", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    stubs.chave.mockResolvedValue(true);
    stubs.assinatura.mockResolvedValue(false);
  });

  it.each([false, true])("um relatório já conta como usado (grátis=%s)", async (gratis) => {
    const { eq, limit } = preparar([{ gratis }]);
    const acesso = await acessoDe(usuario);
    expect(eq).toHaveBeenCalledExactlyOnceWith("user_id", usuario);
    expect(limit).toHaveBeenCalledExactlyOnceWith(1);
    expect(acesso.estado).toEqual({ tipo: "lista", gratis: "usado" });
  });

  it("sem relatório o grátis continua disponível", async () => {
    preparar([]);
    expect((await acessoDe(usuario)).estado).toEqual({ tipo: "lista", gratis: "disponivel" });
  });

  it("falha de leitura não oferece um grátis", async () => {
    preparar(null, { message: "falha de leitura" });
    expect((await acessoDe(usuario)).estado).toEqual({ tipo: "indisponivel" });
  });
});
