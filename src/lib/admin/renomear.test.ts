import { describe, expect, it, vi } from "vitest";
import { renomearJogador } from "./renomear";

vi.mock("server-only", () => ({}));

type Servico = Parameters<typeof renomearJogador>[0];

/** Banco de mentira com o perfil, a troca do nome e a auditoria, na corrente de consulta que o código usa. */
function banco(perfil: { id: string; username: string } | null, erroAoTrocar: string | null = null) {
  const trocas: Record<string, unknown>[] = [];
  const auditoria: Record<string, unknown>[] = [];
  const service = {
    from: (tabela: string) => {
      if (tabela === "admin_audit_log") {
        return { insert: async (linha: Record<string, unknown>) => { auditoria.push(linha); return { error: null }; } };
      }
      return {
        select: () => ({
          eq: (_coluna: string, id: string) => ({
            maybeSingle: async () => ({ data: perfil?.id === id ? { username: perfil.username } : null, error: null }),
          }),
        }),
        update: (dados: Record<string, unknown>) => ({
          eq: async (_coluna: string, id: string) => {
            if (erroAoTrocar) return { error: { message: erroAoTrocar } };
            if (perfil?.id === id) trocas.push(dados);
            return { error: null };
          },
        }),
      };
    },
  };
  return { service: service as unknown as Servico, trocas, auditoria };
}

describe("renomearJogador: o admin corrige o nick de alguém", () => {
  it("troca o nome sem os espaços das pontas, marca como definido e registra quem trocou", async () => {
    const { service, trocas, auditoria } = banco({ id: "alvo", username: "brunosttrj_89878" });
    expect(await renomearJogador(service, "admin", "alvo", "  Nasky ", "pela sala")).toEqual({ ok: true, nome: "Nasky" });
    expect(trocas).toEqual([{ username: "Nasky", official_nick_set: true }]);
    expect(auditoria).toHaveLength(1);
    expect(auditoria[0]).toMatchObject({
      admin_user_id: "admin", target_user_id: "alvo", action: "admin_edit_username", reason: "pela sala",
      payload_before: { username: "brunosttrj_89878" }, payload_after: { username: "Nasky" },
    });
  });

  it("nome com menos de 2 ou mais de 32 letras é recusado sem mexer no banco", async () => {
    const { service, trocas, auditoria } = banco({ id: "alvo", username: "velho" });
    expect((await renomearJogador(service, "admin", "alvo", " a ", "x")).ok).toBe(false);
    expect((await renomearJogador(service, "admin", "alvo", "x".repeat(33), "x")).ok).toBe(false);
    expect((await renomearJogador(service, "admin", "alvo", "x".repeat(32), "x")).ok).toBe(true);
    expect(trocas).toHaveLength(1);
    expect(auditoria).toHaveLength(1);
  });

  it("conta que não existe não é tocada", async () => {
    const { service, trocas } = banco({ id: "outro", username: "velho" });
    expect(await renomearJogador(service, "admin", "alvo", "Nasky", "x")).toEqual({ ok: false, erro: "Jogador não encontrado." });
    expect(trocas).toHaveLength(0);
  });

  it("o banco recusar a troca não grava auditoria", async () => {
    const { service, auditoria } = banco({ id: "alvo", username: "velho" }, "sem permissão");
    const r = await renomearJogador(service, "admin", "alvo", "Nasky", "x");
    expect(r.ok).toBe(false);
    expect(auditoria).toHaveLength(0);
  });
});
