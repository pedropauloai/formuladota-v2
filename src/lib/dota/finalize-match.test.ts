import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { finalizeMatchmakingLobby, finalizePendingMmr } from "./finalize-match";
import type { OpenDotaMatch } from "./opendota";

const mocks = vi.hoisted(() => ({ apply: vi.fn(), parse: vi.fn() }));

vi.mock("@/lib/queries/apply-match-mmr", () => ({ applyMatchMmr: mocks.apply }));
vi.mock("./opendota", () => ({
  fetchOpenDotaMatch: vi.fn(),
  isMatchParsed: () => false,
  normalizePlayers: () => [],
  requestOpenDotaParse: mocks.parse,
}));

const pending = {
  id: "synthetic-match",
  dota_match_id: "900000001",
  enriched_at: null,
};
const prefetched = new Map([[pending.dota_match_id, {} as OpenDotaMatch]]);

function run() {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data: [pending] }),
  };
  const client = { from: () => query } as unknown as SupabaseClient;
  return finalizePendingMmr(client, { prefetched });
}

describe("finalizePendingMmr: contagem de partidas efetivamente pontuadas", () => {
  it("conta uma partida, não a quantidade de jogadores atualizados", async () => {
    mocks.apply.mockResolvedValueOnce({ applied: 10 });
    expect(await run()).toMatchObject({ applied: 1, waitingParse: 0 });
  });

  it("não conta linha já processada por outra execução ou RPC com retorno zero", async () => {
    mocks.apply.mockResolvedValueOnce({ applied: 0 });
    const result = await run();
    expect(result.applied).toBe(0);
    expect(result.results).toContainEqual({
      dotaMatchId: pending.dota_match_id,
      status: "mmr_nao_aplicado",
    });
  });

  it("não conta quando não há temporada, e conserva o motivo retornado", async () => {
    mocks.apply.mockResolvedValueOnce({ applied: 0, skipped: "sem temporada ativa" });
    const result = await run();
    expect(result.applied).toBe(0);
    expect(result.results).toContainEqual({
      dotaMatchId: pending.dota_match_id,
      status: "mmr_nao_aplicado",
      detail: "sem temporada ativa",
    });
  });

  it("não muda o tratamento de falhas", async () => {
    mocks.apply.mockRejectedValueOnce(new Error("falha fictícia"));
    const result = await run();
    expect(result.applied).toBe(0);
    expect(result.results).toContainEqual({
      dotaMatchId: pending.dota_match_id,
      status: "erro_mmr",
      detail: "falha fictícia",
    });
  });
});

describe("finalizeMatchmakingLobby: persistence and safe retry", () => {
  type Stage = "details" | "match" | "close";
  const od: OpenDotaMatch = { match_id: 900000001, players: [], radiant_win: true, duration: 1800, start_time: 1_790_000_000 };

  function fixture() {
    let enriched = false;
    let storedDotaId: string | null = "900000001";
    let failed: Stage | undefined;
    const calls: Stage[] = [];
    function write(stage: Stage) {
      calls.push(stage);
      if (failed === stage) return { error: { message: stage } };
      if (stage === "match") enriched = true;
      return { error: null };
    }
    const from = (table: string) => {
      switch (table) {
        case "lobbies":
          return {
            select: () => ({ eq: () => ({ maybeSingle: () => ({
              data: {id: "lobby", dota_match_id: "900000001", status: "in_progress"},
            }) }) }),
            update: () => ({ eq: () => ({ in: () => write("close") }) }),
          };
        case "matches":
          return {
            select: () => ({ eq: () => ({ maybeSingle: () => ({
              data: { id: "match", dota_match_id: storedDotaId, enriched_at: enriched ? "persisted" : null },
            }) }) }),
            update: () => ({ eq: () => write("match") }),
          };
        case "steam_links":
          return { select: () => ({ in: () => ({ data: [] }) }) };
        case "match_players":
          return { select: () => ({ eq: () => ({ count: 10 }) }) };
        case "match_details":
          return { upsert: () => write("details") };
        default:
          throw new Error("Unexpected table: " + table);
      }
    };
    const client = { from } as unknown as SupabaseClient;
    return {
      run: () => finalizeMatchmakingLobby(client, "lobby", od),
      closeOnly: () => finalizeMatchmakingLobby(client, "lobby", undefined, { closePersistedOnly: true }),
      fail: (stage?: Stage) => { failed = stage; },
      setStoredResult: (id: string | null, persisted: boolean) => { storedDotaId = id; enriched = persisted; },
      calls,
    };
  }

  it.each([
    ["details", ["details"]],
    ["match", ["details", "match"]],
  ] as const)("leaves lobby open when %s write fails and retries the result", async (failure, until) => {
    const lab = fixture();
    lab.fail(failure);
    expect(await lab.run()).toMatchObject({ success: false, error: expect.stringContaining(failure) });
    expect(lab.calls).toEqual(until);

    lab.fail();
    lab.calls.length = 0;
    expect(await lab.run()).toMatchObject({ success: true });
    expect(lab.calls).toEqual(["details", "match", "close"]);
  });

  it("does not fetch or write a result when close-only cannot confirm persistence", async () => {
    const lab = fixture();
    expect(await lab.closeOnly()).toEqual({ success: false, error: "Resultado ainda não gravado." });
    expect(lab.calls).toEqual([]);
  });

  it.each([
    ["900000002", true],
    ["900000002", false],
    [null, true],
  ] as const)("leaves lobby and result unchanged when the stored identity is %s (enriched: %s)", async (id, enriched) => {
    const lab = fixture();
    lab.setStoredResult(id, enriched);
    expect(await lab.run()).toEqual({ success: false, error: "O resultado existente não corresponde à partida do lobby." });
    expect(await lab.closeOnly()).toEqual({ success: false, error: "O resultado existente não corresponde à partida do lobby." });
    expect(lab.calls).toEqual([]);
  });

  it("can still fill an unprocessed placeholder without a Dota match id", async () => {
    const lab = fixture();
    lab.setStoredResult(null, false);
    expect(await lab.run()).toMatchObject({ success: true });
    expect(lab.calls).toEqual(["details", "match", "close"]);
  });

  it("reports close failure, then retries only closure when the result is persisted", async () => {
    const lab = fixture();
    lab.fail("close");
    expect(await lab.run()).toMatchObject({ success: false, error: expect.stringContaining("close") });
    expect(lab.calls).toEqual(["details", "match", "close"]);

    lab.calls.length = 0;
    expect(await lab.run()).toMatchObject({ success: false, error: expect.stringContaining("close") });
    expect(lab.calls).toEqual(["close"]);

    lab.fail();
    lab.calls.length = 0;
    expect(await lab.closeOnly()).toMatchObject({ success: true, alreadyDone: true });
    expect(lab.calls).toEqual(["close"]);
  });
});
