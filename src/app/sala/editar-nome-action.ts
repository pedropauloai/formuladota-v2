"use server";

// "Editar nome" no botão direito da pessoa na sala de voz (pedido do PPA de 01/12/2026: "muitos usuários
// entram com os nicks errados"): o admin corrige o nick pela mesma regra do painel de usuários.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/app/admin/pros/admin-gate";
import { NICK_MAX, NICK_MIN, renomearJogador, type Renomeio } from "@/lib/admin/renomear";
import { createServiceClient } from "@/lib/supabase/service";

const Entrada = z.object({ userId: z.string().uuid(), nome: z.string().trim().min(NICK_MIN).max(NICK_MAX) });

export async function editarNomeNaSala(userId: string, nome: string): Promise<Renomeio> {
  const entrada = Entrada.safeParse({ userId, nome });
  if (!entrada.success) return { ok: false, erro: `O nome vai de ${NICK_MIN} a ${NICK_MAX} letras.` };
  const gate = await requireAdmin();
  if (!gate.ok) return { ok: false, erro: gate.error };
  const r = await renomearJogador(createServiceClient(), gate.adminId, entrada.data.userId, entrada.data.nome, "Edição do nome pela sala de voz");
  if (r.ok) revalidatePath(`/perfil/u/${entrada.data.userId}`);
  return r;
}
