"use server";

// O pedido da análise na live (spec: docs/battlepass/analise.md, seção "Análise na live"). Ação de servidor é endpoint
// público: a pessoa vem da sessão, a chave e o Battlepass se conferem aqui, e o banco confere tudo de novo e guarda o
// limite de um por janela.

import { z } from "zod";
import { getCurrentUser } from "@/lib/supabase/server";
import { acessoDe } from "@/lib/analise/pagina-server";
import { ANALISE_LIVE, normalizarLinha } from "@/lib/analise/live";
import { pedirNaLive, type ResultadoPedido } from "@/lib/analise/live-server";

const entrada = z.object({
  id: z.string().regex(/^\d{6,15}$/),
  nota: z.string().max(1000).optional(),
});

export type RespostaPedido = { ok: true } | { ok: false; motivo: Exclude<ResultadoPedido, "ok"> | "falhou" | "sem_confirmacao" };

export async function pedirAnaliseNaLive(input: { id: string; nota?: string }): Promise<RespostaPedido> {
  const lido = entrada.safeParse(input);
  if (!lido.success) return { ok: false, motivo: "invalido" };
  const nota = normalizarLinha(lido.data.nota);
  if (nota && nota.length > ANALISE_LIVE.linhaMax) return { ok: false, motivo: "invalido" };
  const user = await getCurrentUser();
  if (!user) return { ok: false, motivo: "sem_battlepass" };
  const acesso = await acessoDe(user.id);
  if (acesso.estado.tipo === "indisponivel") return { ok: false, motivo: "falhou" };
  if (acesso.estado.tipo !== "assinante") return { ok: false, motivo: "sem_battlepass" };
  try {
    const { resultado } = await pedirNaLive(user.id, Number(lido.data.id), nota);
    return resultado === "ok" ? { ok: true } : { ok: false, motivo: resultado };
  } catch (err) {
    console.error("[analise-live] pedido:", err instanceof Error ? err.message : err);
    // A escrita pode ter ocorrido mesmo se a resposta não chegou.
    return { ok: false, motivo: "sem_confirmacao" };
  }
}
