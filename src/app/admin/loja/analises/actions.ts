"use server";

// A decisão do PPA sobre um pedido da análise na live: analisada (com o link do momento no VOD, opcional, que também
// pode chegar depois) ou recusada (com o motivo, numa linha; a recusa devolve o direito do mês à pessoa). Ação de
// servidor é endpoint público: confere o admin e a chave; o banco confere a mudança de estado.

import { z } from "zod";
import { adminUserId } from "@/lib/loja/fila/admin";
import { minhasPartidasOn } from "@/lib/analise/flag";
import { ANALISE_LIVE, normalizarLinha, vodValido } from "@/lib/analise/live";
import { decidirPedido } from "@/lib/analise/live-server";

const entrada = z.object({
  id: z.string().uuid(),
  status: z.enum(["analisada", "recusada"]),
  vodUrl: z.string().max(2000).optional(),
  motivo: z.string().max(1000).optional(),
});

export interface Decisao {
  ok: boolean;
  error?: string;
}

const ERROS = {
  nao_achado: "Esse pedido não existe mais.",
  estado: "Esse pedido já foi decidido.",
  invalido: "Não deu para gravar. Confira o link ou o motivo.",
} as const;

export async function decidirAnalise(input: z.input<typeof entrada>): Promise<Decisao> {
  const lido = entrada.safeParse(input);
  if (!lido.success) return { ok: false, error: ERROS.invalido };
  const admin = await adminUserId();
  if (!admin) return { ok: false, error: "Só o admin decide." };
  if (!(await minhasPartidasOn())) return { ok: false, error: "Minhas partidas está desligada." };
  const { id, status } = lido.data;
  const vodUrl = (lido.data.vodUrl ?? "").trim();
  if (status === "analisada" && vodUrl !== "" && !vodValido(vodUrl)) return { ok: false, error: "O link do VOD precisa começar com https://." };
  const motivo = normalizarLinha(lido.data.motivo);
  if (status === "recusada" && !motivo) return { ok: false, error: "Escreva o motivo em uma linha." };
  if (motivo && motivo.length > ANALISE_LIVE.linhaMax) return { ok: false, error: `O motivo cabe em ${ANALISE_LIVE.linhaMax} letras.` };
  try {
    const r = await decidirPedido(id, status === "analisada" ? { status, vodUrl: vodUrl || null } : { status, motivo: motivo ?? "" }, admin);
    return r === "ok" ? { ok: true } : { ok: false, error: ERROS[r] };
  } catch (err) {
    console.error("[analise-live] decisão:", err instanceof Error ? err.message : err);
    return { ok: false, error: "O banco não respondeu. Tente de novo." };
  }
}
