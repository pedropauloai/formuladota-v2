import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OpenDotaError } from "./opendota-fetch";

// A rodada do cron com o banco e o OpenDota de mentira: o que ela pede, o que grava e quando falha.
const h = vi.hoisted(() => {
  const state = {
    registered: [] as { dota_match_id: number }[],
    cache: new Map<number, Record<string, unknown>>(),
    upserts: [] as Record<string, unknown>[],
    failWrite: false,
  };
  const client = {
    from: (table: string) => {
      if (table === "party_participacoes") {
        const query = {
          select: () => query,
          eq: () => query,
          not: () => query,
          order: () => query,
          limit: async () => ({ data: state.registered, error: null }),
        };
        return query;
      }
      return {
        select: () => ({
          in: async (_col: string, ids: number[]) => ({
            data: ids.flatMap((id) => (state.cache.has(id) ? [state.cache.get(id)] : [])),
            error: null,
          }),
        }),
        upsert: async (row: Record<string, unknown>) => {
          state.upserts.push(row);
          return { error: state.failWrite ? { message: "banco fora do ar" } : null };
        },
      };
    },
  };
  return { state, client, fetch: vi.fn() };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => h.client }));
vi.mock("./opendota-fetch", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./opendota-fetch")>()),
  openDotaFetch: h.fetch,
}));

const { refreshPartyMatchCache } = await import("./party-match-cache-server");

const fixture = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8")) as Record<string, unknown>;
const SEM_ANALISE = fixture("opendota-9112676726-sem-analise.json");
const ANALISADA = fixture("opendota-9112644603-analisada.json");

const NOW = new Date("2026-12-01T12:00:00Z");
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

beforeEach(() => {
  h.state.registered = [9112676726, 9112644603, 9112625071, 9106943004].map((id) => ({ dota_match_id: id }));
  h.state.cache.clear();
  h.state.upserts = [];
  h.state.failWrite = false;
  h.fetch.mockReset();
});

describe("rodada do cron do placar das partidas com a galera", () => {
  it("partidas novas: busca as 3 mais novas e grava só as colunas que mudaram", async () => {
    h.fetch.mockImplementation(async (path: string) => {
      if (path === "/matches/9112676726") return json(SEM_ANALISE);
      if (path === "/matches/9112644603") return json(ANALISADA);
      throw new OpenDotaError("OpenDota respondeu 404", 404);
    });
    const round = await refreshPartyMatchCache(NOW);
    expect(round).toEqual({ idas: 3, guardadas: 2, analisadas: 1, pedidos: 0, falhas: 0 });
    expect(h.fetch.mock.calls.map((c) => c[0])).toEqual(["/matches/9112676726", "/matches/9112644603", "/matches/9112625071"]);
    const byId = new Map(h.state.upserts.map((u) => [u.dota_match_id, u]));
    expect(byId.get(9112676726)).toMatchObject({ parsed: false, data: SEM_ANALISE });
    expect(byId.get(9112644603)).toMatchObject({ parsed: true });
    // O OpenDota ainda sem a partida: nada de data no que se grava (não apaga o que houver).
    expect(byId.get(9112625071)).toEqual({ dota_match_id: 9112625071, checked_at: NOW.toISOString() });
  });

  it("OpenDota fora do ar: conta a falha, marca a tentativa e não derruba a tarefa", async () => {
    h.fetch.mockRejectedValue(new OpenDotaError("OpenDota respondeu 503", 503));
    const round = await refreshPartyMatchCache(NOW);
    expect(round.falhas).toBe(3);
    expect(h.state.upserts.every((u) => Object.keys(u).sort().join() === "checked_at,dota_match_id")).toBe(true);
  });

  it("pede a análise do replay da partida guardada sem ela", async () => {
    h.state.registered = [{ dota_match_id: 9112676726 }];
    h.state.cache.set(9112676726, {
      dota_match_id: 9112676726,
      parsed: false,
      parse_requested_at: null,
      parse_requests: 0,
      checked_at: "2026-12-01T11:50:00Z",
      created_at: "2026-12-01T11:50:00Z",
      match_id: 9112676726,
      start_time: 1796092021,
      duration: 3239,
    });
    h.fetch.mockResolvedValue(json({ job: { jobId: 1 } }));
    const round = await refreshPartyMatchCache(NOW);
    expect(round.pedidos).toBe(1);
    expect(h.fetch).toHaveBeenCalledWith("/request/9112676726", expect.objectContaining({ method: "POST" }));
    expect(h.state.upserts[0]).toMatchObject({ parse_requests: 1, parse_requested_at: NOW.toISOString() });
  });

  it("nada a fazer: não vai ao OpenDota", async () => {
    h.state.registered = [{ dota_match_id: 9112644603 }];
    h.state.cache.set(9112644603, {
      dota_match_id: 9112644603,
      parsed: true,
      parse_requested_at: null,
      parse_requests: 0,
      checked_at: "2026-12-01T11:00:00Z",
      created_at: "2026-12-01T11:00:00Z",
      match_id: 9112644603,
      start_time: 1796088316,
      duration: 3052,
    });
    expect((await refreshPartyMatchCache(NOW)).idas).toBe(0);
    expect(h.fetch).not.toHaveBeenCalled();
  });

  it("banco que não grava derruba a tarefa, para o cron avisar", async () => {
    h.state.failWrite = true;
    h.fetch.mockResolvedValue(json(SEM_ANALISE));
    await expect(refreshPartyMatchCache(NOW)).rejects.toThrow(/gravar o cache das partidas falhou/);
  });
});
