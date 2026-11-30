"use server";

// O extrato da party de uma pessoa na auditoria de compras, lido quando o PPA abre a linha dela. Ação de
// servidor é endpoint público: confere que é admin antes de ler.

import { z } from "zod";
import { isAdminUser } from "@/lib/loja/fila/admin";
import { readStatement } from "@/lib/loja/fila/statement-server";
import type { StatementEvent } from "@/lib/loja/fila/statement";

const Pedido = z.object({ userId: z.string().uuid(), teste: z.boolean() });

export type ExtratoResultado = { ok: true; events: StatementEvent[] } | { ok: false; error: string };

export async function extratoDoComprador(userId: string, teste: boolean): Promise<ExtratoResultado> {
  const pedido = Pedido.safeParse({ userId, teste });
  if (!pedido.success) return { ok: false, error: "Conta inválida." };
  if (!(await isAdminUser())) return { ok: false, error: "Só o admin lê as compras." };
  try {
    return { ok: true, events: await readStatement(pedido.data.userId, pedido.data.teste) };
  } catch (err) {
    console.error("[admin/compras] ler o extrato falhou:", err instanceof Error ? err.message : err);
    return { ok: false, error: "Não deu para ler o extrato. Tente de novo." };
  }
}
