"use server";

// Ações da cortesia e do saldo no painel da fila: o PPA põe alguém na fila sem pagamento e muda de uma
// vez o saldo de quem já está nela. Cada ação confere se é admin (ação de servidor é endpoint público).

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminUserId, isAdminUser, queueOps } from "@/lib/loja/fila/admin";
import { searchPlayers, type PlayerHit } from "@/lib/loja/fila/admin-search";
import { MAX_BALANCE } from "@/lib/loja/fila/mesa";
import { syncFilaPartySafely } from "@/lib/loja/fila/social-party";
import { isTestMode } from "@/lib/mercadopago";
import type { FilaAdminResult } from "./actions";

const uuid = z.string().uuid();

async function guarded(what: string, action: () => Promise<string | null>): Promise<FilaAdminResult> {
  if (!(await isAdminUser())) return { ok: false, error: "Só o admin opera a fila." };
  try {
    const problem = await action();
    revalidatePath("/admin/loja/fila");
    return problem ? { ok: false, error: problem } : { ok: true };
  } catch (err) {
    console.error(`[admin/fila] ${what} falhou:`, err instanceof Error ? err.message : err);
    return { ok: false, error: `Não deu para ${what}. Tente de novo.` };
  }
}

export async function buscarJogadores(query: string): Promise<PlayerHit[]> {
  if (!(await isAdminUser()) || typeof query !== "string") return [];
  try {
    return await searchPlayers(query);
  } catch (err) {
    console.error("[admin/fila] buscar jogador falhou:", err instanceof Error ? err.message : err);
    return [];
  }
}

export async function darCortesia(userId: string, matches: number): Promise<FilaAdminResult> {
  const parsed = z.object({ userId: uuid, matches: z.number().int().min(1).max(20) }).safeParse({ userId, matches });
  if (!parsed.success) return { ok: false, error: "Escolha um jogador e de 1 a 20 partidas." };
  return guarded("pôr na fila", async () =>
    (await queueOps.addCourtesy(userId, matches)) ? null : "Não entrou: a pessoa precisa da Steam vinculada, e a cortesia vai até 20 partidas."
  );
}

/** Muda o saldo da pessoa para `saldo` (0 tira da fila e da party) e grava no histórico quem mudou. */
export async function mudarSaldo(bookingId: string, saldo: number): Promise<FilaAdminResult> {
  const parsed = z.object({ bookingId: uuid, saldo: z.number().int().min(0).max(MAX_BALANCE) }).safeParse({ bookingId, saldo });
  if (!parsed.success) return { ok: false, error: `O saldo vai de 0 a ${MAX_BALANCE} partidas.` };
  const adminId = await adminUserId();
  if (!adminId) return { ok: false, error: "Só o admin opera a fila." };
  try {
    const changed = await queueOps.setBalance(bookingId, saldo, adminId);
    // Saldo zero tira da party: o grupo do PPA no site acompanha.
    if (saldo === 0) await syncFilaPartySafely(adminId, isTestMode());
    revalidatePath("/admin/loja/fila");
    return changed === null ? { ok: false, error: "Não mudou: essa pessoa já não está na fila." } : { ok: true };
  } catch (err) {
    console.error("[admin/fila] mudar o saldo falhou:", err instanceof Error ? err.message : err);
    return { ok: false, error: "Não deu para mudar o saldo. Tente de novo." };
  }
}
