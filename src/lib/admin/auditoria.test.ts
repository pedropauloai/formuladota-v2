import { afterEach, describe, expect, it, vi } from "vitest";
import { gravarAuditoria } from "./auditoria";

vi.mock("server-only", () => ({}));

type Servico = Parameters<typeof gravarAuditoria>[0];

/** Banco de mentira: guarda cada linha gravada e devolve o erro pedido, como o cliente do Supabase (sem lançar). */
function banco(erro: { message: string } | null = null) {
  const gravadas: { tabela: string; linha: Record<string, unknown> }[] = [];
  const service = {
    from: (tabela: string) => ({
      insert: async (linha: Record<string, unknown>) => {
        gravadas.push({ tabela, linha });
        return { error: erro };
      },
    }),
  };
  return { service: service as unknown as Servico, gravadas };
}

describe("gravarAuditoria: o registro do que o admin mudou", () => {
  afterEach(() => vi.restoreAllMocks());

  it("grava quem fez na coluna que a tabela tem (admin_user_id)", async () => {
    const { service, gravadas } = banco();
    await gravarAuditoria(service, {
      actorId: "admin", targetUserId: "alvo", action: "admin_edit_username", reason: "teste",
      payloadBefore: { username: "velho" }, payloadAfter: { username: "novo" },
    });
    expect(gravadas).toHaveLength(1);
    expect(gravadas[0]?.tabela).toBe("admin_audit_log");
    expect(gravadas[0]?.linha).toMatchObject({
      admin_user_id: "admin", target_user_id: "alvo", action: "admin_edit_username", reason: "teste",
      payload_before: { username: "velho" }, payload_after: { username: "novo" },
    });
    expect(gravadas[0]?.linha).not.toHaveProperty("actor_user_id");
  });

  it("aceita ação sem pessoa alvo", async () => {
    const { service, gravadas } = banco();
    await gravarAuditoria(service, { actorId: "admin", targetUserId: null, action: "pro_fila", reason: "teste" });
    expect(gravadas[0]?.linha).toMatchObject({ admin_user_id: "admin", target_user_id: null, payload_before: null, payload_after: null });
  });

  it("o banco recusar não derruba a ação, e a recusa fica no log do servidor", async () => {
    const { service } = banco({ message: "column does not exist" });
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(gravarAuditoria(service, { actorId: "admin", targetUserId: "alvo", action: "x", reason: "y" })).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith(expect.stringContaining("auditoria"), "x", "column does not exist");
  });
});
