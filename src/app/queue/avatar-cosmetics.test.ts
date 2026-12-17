import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, lookup, proposal, getUser, rpc } = vi.hoisted(() => ({
  createClient: vi.fn(),
  lookup: vi.fn(),
  proposal: vi.fn(),
  getUser: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/conduta/fila", () => ({ mensagemDeBloqueioNaFila: vi.fn() }));
vi.mock("@/lib/queries/cosmetics", () => ({ getPublicCompactCosmeticsByUserIds: lookup }));
import { getMyProposalAvatarCosmetics } from "./ready-check-actions";
import { getQueueSearchers } from "./actions";

const me = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
const other = "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb";
const testId = "cccccccc-cccc-4ccc-accc-cccccccccccc";
const id = "dddddddd-dddd-4ddd-addd-dddddddddddd";
const frame = { kind: "tracado" };
const badge = { icon: "ignored", color: "gold" };
const db = {
  auth: { getUser },
  from: vi.fn(() => query),
  rpc,
};
const query = { select: vi.fn(() => query), eq: vi.fn(() => query), maybeSingle: proposal };

beforeEach(() => {
  vi.resetAllMocks();
  createClient.mockResolvedValue(db);
  getUser.mockResolvedValue({ data: { user: { id: me } } });
  proposal.mockResolvedValue({
    data: { assignments: [{ user_id: me }, { user_id: other }, { user_id: testId, is_test: true }] },
  });
  lookup.mockResolvedValue(new Map([[me, { ring: null, frame, badge }]]));
  rpc.mockResolvedValue({ data: [{ user_id: me, name: "Player" }, { user_id: other, name: "Other" }] });
});

describe("cosméticos dos avatares do Find", () => {
  it("consulta em lote somente jogadores retornados pelo RPC e não expõe o selo", async () => {
    const rows = await getQueueSearchers();
    expect(rpc).toHaveBeenCalledWith("get_queue_searchers");
    expect(lookup).toHaveBeenCalledExactlyOnceWith(db, [me, other]);
    expect(rows[0]?.appearance).toEqual({ ring: null, frame });
    expect(rows[1]?.appearance).toBeUndefined();
  });

  it("preserva a lista de jogadores se o catálogo não responder", async () => {
    lookup.mockRejectedValue(new Error("network"));
    expect(await getQueueSearchers()).toHaveLength(2);
  });

  it("limita a consulta do Ready Check a participantes reais da proposta pendente", async () => {
    expect(await getMyProposalAvatarCosmetics(id)).toEqual({ [me]: { ring: null, frame } });
    expect(query.eq).toHaveBeenNthCalledWith(1, "id", id);
    expect(query.eq).toHaveBeenNthCalledWith(2, "status", "pending");
    expect(lookup).toHaveBeenCalledExactlyOnceWith(db, [me, other]);
  });

  it("não lê os cosméticos de uma proposta da qual o usuário não participa", async () => {
    getUser.mockResolvedValue({ data: { user: { id: testId } } });
    expect(await getMyProposalAvatarCosmetics(id)).toEqual({});
    expect(lookup).not.toHaveBeenCalled();
  });

  it("não consulta a proposta quando o ID é inválido ou não há sessão", async () => {
    expect(await getMyProposalAvatarCosmetics("invalid")).toEqual({});
    expect(createClient).not.toHaveBeenCalled();
    getUser.mockResolvedValue({ data: { user: null } });
    expect(await getMyProposalAvatarCosmetics(id)).toEqual({});
    expect(db.from).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
  });
});
