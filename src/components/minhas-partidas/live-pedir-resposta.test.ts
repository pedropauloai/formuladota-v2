import { describe, expect, it, vi } from "vitest";
import type { RespostaPedido } from "@/app/minhas-partidas/live-actions";
import { confirmarPedidoNaLive } from "./live-pedir-resposta";

describe("confirmar pedido de análise na live", () => {
  it("mantém a confirmação explícita do servidor", async () => {
    const resposta = { ok: true } satisfies RespostaPedido;
    const enviar = vi.fn().mockResolvedValue(resposta);
    expect(await confirmarPedidoNaLive(enviar)).toEqual(resposta);
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it("mantém o motivo quando o servidor já encontrou um pedido aberto", async () => {
    const resposta = { ok: false, motivo: "pedido_aberto" } satisfies RespostaPedido;
    expect(await confirmarPedidoNaLive(() => Promise.resolve(resposta))).toEqual(resposta);
  });

  it("trata o resultado como desconhecido e não reenvia depois de perder a conexão", async () => {
    const enviar = vi.fn().mockRejectedValue(new Error("conexão indisponível"));
    expect(await confirmarPedidoNaLive(enviar)).toEqual({ ok: false, motivo: "sem_confirmacao" });
    expect(enviar).toHaveBeenCalledTimes(1);
  });
});
