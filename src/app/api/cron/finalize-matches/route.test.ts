import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  fetch: vi.fn(),
  finalize: vi.fn(),
  mmr: vi.fn(),
  alert: vi.fn(),
  posts: vi.fn(),
  rooms: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ requireServerEnv: () => "liga-cron-fixture-only" }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: mocks.from }) }));
vi.mock("@/lib/dota/opendota", () => ({ fetchOpenDotaMatch: mocks.fetch, isOpenDotaPending: (e: unknown) => e instanceof Error && e.message === "indexando" }));
vi.mock("@/lib/dota/finalize-match", () => ({ finalizeMatchmakingLobby: mocks.finalize, finalizePendingMmr: mocks.mmr }));
vi.mock("@/lib/cron/alert", () => ({ sendOpsAlert: mocks.alert }));
vi.mock("@/lib/dota/results-discord", () => ({
  syncMatchResultsToDiscord: mocks.posts, syncFormedMatchesToDiscord: mocks.posts,
}));
vi.mock("@/lib/dota/team-voice", () => ({ ensureTeamVoiceRooms: mocks.rooms, teardownTeamVoiceRooms: mocks.rooms }));
vi.mock("@/lib/conduta/avaliar", () => ({ avaliarPartidasDaLiga: async () => ({ avaliadas: 0, conflitos: 0, erros: [] }) }));
vi.mock("@/lib/conduta/aviso-fila-server", () => ({ postarAvisosDaFila: async () => ({ postados: 0, erros: [] }) }));
vi.mock("@/lib/conduta/flag", () => ({ condutaEmTeste: () => false }));

const auth = "liga-cron-fixture-only";
const lobby = { id:"lab-lobby-1", dota_match_id:"900000001" };
const request = (token?: string) => new Request("https://example.test/api/cron/finalize-matches", {
  method: "POST",
  headers: token ? { authorization: `Bearer ${token}` } : {},
});

function setup(persisted: Array<{ lobby_id: string; dota_match_id: string }>, error?: string) {
  const writes = vi.fn().mockResolvedValue({ error:null });
  mocks.from.mockImplementation((table: string) => {
    if (table === "lobbies") return { select: () => ({ eq: () => ({ not: () => ({
      order: () => ({ limit: async () => ({ data:[lobby], error:null }) }),
    }) }) }) };
    if (table === "matches") return { select: () => ({ in: () => ({ not: async () => ({
      data: persisted, error: error ? { message: error } : null,
    }) }) }) };
    if (table === "cron_task_status") return { select: () => ({ in: async () => ({ data:[], error:null }) }), upsert:writes };
    throw Error("unexpected table: " + table);
  });
  return writes;
}

describe("POST /api/cron/finalize-matches: only a confirmed result can release the lobby", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.finalize.mockResolvedValue({ success:true });
    mocks.mmr.mockResolvedValue({ applied:0 });
    mocks.posts.mockResolvedValue({ posted:0 });
    mocks.rooms.mockResolvedValue({ created:0, removed:0 });
  });

  it("rejects an unauthenticated request without starting any job", async () => {
    expect((await POST(request())).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("retries only closure when the exact result has already been saved", async () => {
    setup([{ lobby_id:lobby.id, dota_match_id:lobby.dota_match_id }]);
    const r = await POST(request(auth));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ tasks:{ partidas:{ checked:1, finalized:1 } } });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.finalize).toHaveBeenCalledWith(expect.anything(), lobby.id, undefined, { closePersistedOnly:true });
    expect(mocks.mmr).toHaveBeenCalledWith(expect.anything(), { prefetched:new Map() });
  });

  it("reports a failed closure, without falling back to an external fetch", async () => {
    setup([{ lobby_id:lobby.id, dota_match_id:lobby.dota_match_id }]);
    mocks.finalize.mockResolvedValue({ success:false, error:"fechamento indisponível" });
    const r = await POST(request(auth));
    expect(r.status).toBe(500);
    expect(await r.json()).toMatchObject({ failed:["partidas"], tasks:{ partidas:{ resultado:{ finalized:0 } } } });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("ignores a result for a different match id; a still-indexing game cannot close the lobby", async () => {
    setup([{ lobby_id:lobby.id, dota_match_id:"900000002" }]);
    mocks.fetch.mockRejectedValue(new Error("indexando"));
    const r = await POST(request(auth));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ tasks:{ partidas:{ finalized:0, results:[{ status:"aguardando" }] } } });
    expect(mocks.fetch).toHaveBeenCalledOnce();
    expect(mocks.finalize).not.toHaveBeenCalled();
  });

  it("fails explicitly if saved results cannot be read, without touching lobby or source", async () => {
    setup([], "banco de teste indisponível");
    const r = await POST(request(auth));
    expect(r.status).toBe(500);
    expect(await r.json()).toMatchObject({ failed:["partidas"] });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.finalize).not.toHaveBeenCalled();
    expect(mocks.alert).not.toHaveBeenCalled();
  });
});
