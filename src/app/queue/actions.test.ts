import { beforeEach, describe, expect, it, vi } from "vitest";
const s = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), readFlags: vi.fn(), getUser: vi.fn(), revalidate: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: s.revalidate }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: s.getUser }, from: s.from, rpc: s.rpc }) }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/queries/feature-flags", () => ({ getFeatureFlags: s.readFlags }));
vi.mock("@/lib/conduta/fila", () => ({ mensagemDeBloqueioNaFila: vi.fn() }));
import { updateQueueRoles } from "./actions";
function query(data: { id: string } | null) {
  const q = { update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data, error: null }) };
  s.from.mockReturnValue(q);
  return q;
}
beforeEach(() => {
  vi.resetAllMocks();
  s.getUser.mockResolvedValue({ data: { user: { id: "jogador" } } });
  s.readFlags.mockResolvedValue({ fila_competitiva: true });
  s.rpc.mockResolvedValue({ data: null });
});
describe("troca sem sair da fila", () => {
  it("não grava com a fila pausada", async () => {
    s.readFlags.mockResolvedValue({ fila_competitiva: false });
    await expect(updateQueueRoles(["offlane"])).resolves.toMatchObject({ success: false, code: "queue_paused" });
    expect(s.from).not.toHaveBeenCalled();
    expect(s.rpc).not.toHaveBeenCalled();
  });
  it("muda só as funções da busca do próprio jogador, ainda não reservada", async () => {
    const q = query({ id: "mesma-linha" });
    await expect(updateQueueRoles(["offlane"])).resolves.toMatchObject({ success: true, queueId: "mesma-linha" });
    expect(s.from).toHaveBeenCalledExactlyOnceWith("match_queue");
    expect(q.update).toHaveBeenCalledExactlyOnceWith({ roles: ["offlane"] });
    expect(q.eq.mock.calls).toEqual([["user_id", "jogador"], ["status", "waiting"]]);
    expect(q.is).toHaveBeenCalledExactlyOnceWith("proposal_id", null);
    expect(s.rpc).toHaveBeenCalledExactlyOnceWith("try_form_match", expect.objectContaining({ p_match_size: expect.any(Number) }));
  });
  it("não confirma sucesso nem tenta outra partida se a busca já foi reservada ou encerrou", async () => {
    query(null);
    await expect(updateQueueRoles(["offlane"])).resolves.toMatchObject({ success: false, code: "queue_changed" });
    expect(s.rpc).not.toHaveBeenCalled();
    expect(s.revalidate).not.toHaveBeenCalled();
  });
});
