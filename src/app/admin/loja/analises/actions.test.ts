import { beforeEach, describe, expect, it, vi } from "vitest";
import { decidirAnalise } from "./actions";

const mocks = vi.hoisted(() => ({ adminUserId: vi.fn(), minhasPartidasOn: vi.fn(), decidirPedido: vi.fn() }));
vi.mock("@/lib/loja/fila/admin", () => ({ adminUserId: mocks.adminUserId }));
vi.mock("@/lib/analise/flag", () => ({ minhasPartidasOn: mocks.minhasPartidasOn }));
vi.mock("@/lib/analise/live-server", () => ({ decidirPedido: mocks.decidirPedido }));

describe("decisão sobre a análise ao vivo", () => {
  const id = "00000000-0000-4000-8000-000000000010";
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.adminUserId.mockResolvedValue("admin-ficticio");
    mocks.minhasPartidasOn.mockResolvedValue(true);
    mocks.decidirPedido.mockResolvedValue("ok");
  });

  it("permite marcar a análise e adicionar o link do momento depois", async () => {
    const vodUrl = "https://example.com/video?t=600";
    await expect(decidirAnalise({ id, status: "analisada" })).resolves.toEqual({ ok: true });
    await expect(decidirAnalise({ id, status: "analisada", vodUrl })).resolves.toEqual({ ok: true });
    expect(mocks.decidirPedido).toHaveBeenNthCalledWith(1, id, { status: "analisada", vodUrl: null }, "admin-ficticio");
    expect(mocks.decidirPedido).toHaveBeenNthCalledWith(2, id, { status: "analisada", vodUrl }, "admin-ficticio");
  });

  it("exige o motivo da recusa e o grava em uma única linha", async () => {
    await expect(decidirAnalise({ id, status: "recusada", motivo: " " })).resolves.toEqual({ ok: false, error: "Escreva o motivo em uma linha." });
    expect(mocks.decidirPedido).not.toHaveBeenCalled();
    await expect(decidirAnalise({ id, status: "recusada", motivo: "Replay\nindisponível." })).resolves.toEqual({ ok: true });
    expect(mocks.decidirPedido).toHaveBeenCalledExactlyOnceWith(id, { status: "recusada", motivo: "Replay indisponível." }, "admin-ficticio");
  });

  it("mantém o estado informado pelo banco se o pedido já foi decidido", async () => {
    mocks.decidirPedido.mockResolvedValue("estado");
    await expect(decidirAnalise({ id, status: "recusada", motivo: "Replay indisponível." })).resolves.toEqual({ ok: false, error: "Esse pedido já foi decidido." });
  });
});
