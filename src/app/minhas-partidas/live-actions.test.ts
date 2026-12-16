import { beforeEach, describe, expect, it, vi } from "vitest";
import { pedirAnaliseNaLive } from "./live-actions";

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn(), acessoDe: vi.fn(), pedirNaLive: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/analise/pagina-server", () => ({ acessoDe: mocks.acessoDe }));
vi.mock("@/lib/analise/live-server", () => ({ pedirNaLive: mocks.pedirNaLive }));

describe("pedido de análise ao vivo", () => {
  const partida = "1000000001";
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getCurrentUser.mockResolvedValue({ id: "assinante-ficticio" });
    mocks.acessoDe.mockResolvedValue({ estado: { tipo: "assinante" } });
  });

  it("envia à fila a partida e a pergunta, sem mudar a redação do jogador", async () => {
    mocks.pedirNaLive.mockResolvedValue({ resultado: "ok" });
    await expect(pedirAnaliseNaLive({ id: partida, nota: "  O que eu podia\nfazer no minuto 10? " })).resolves.toEqual({ ok: true });
    expect(mocks.pedirNaLive).toHaveBeenCalledExactlyOnceWith("assinante-ficticio", 1_000_000_001, "O que eu podia fazer no minuto 10?");
  });

  it.each(["carencia", "pedido_aberto", "periodo_usado"])("mostra o estado %s sem prometer uma vaga na fila", async (resultado) => {
    mocks.pedirNaLive.mockResolvedValue({ resultado });
    await expect(pedirAnaliseNaLive({ id: partida })).resolves.toEqual({ ok: false, motivo: resultado });
  });

  it("orienta a conferir a fila após uma falha sem confirmação de escrita", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      mocks.pedirNaLive.mockRejectedValue(new Error("resposta perdida"));
      await expect(pedirAnaliseNaLive({ id: partida })).resolves.toEqual({ ok: false, motivo: "sem_confirmacao" });
      expect(mocks.pedirNaLive).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });

  it("não confunde indisponibilidade de dados com ausência de assinatura", async () => {
    mocks.acessoDe.mockResolvedValue({ estado: { tipo: "indisponivel" } });
    await expect(pedirAnaliseNaLive({ id: partida })).resolves.toEqual({ ok: false, motivo: "falhou" });
    expect(mocks.pedirNaLive).not.toHaveBeenCalled();
  });
});
