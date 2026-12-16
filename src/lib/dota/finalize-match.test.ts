import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { finalizePendingMmr } from "./finalize-match";
import type { OpenDotaMatch } from "./opendota";

const mocks = vi.hoisted(() => ({ apply: vi.fn(), parse: vi.fn() }));

vi.mock("@/lib/queries/apply-match-mmr", () => ({ applyMatchMmr: mocks.apply }));
vi.mock("./opendota", () => ({
  fetchOpenDotaMatch: vi.fn(),
  isMatchParsed: () => false,
  normalizePlayers: vi.fn(),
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
