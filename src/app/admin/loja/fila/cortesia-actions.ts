"use server";

// Ações da cortesia e do saldo no painel da fila: o PPA põe alguém na fila sem pagamento, registra o Pix que
// chegou fora da loja, muda de uma vez o saldo de quem já está nela e lê o extrato da pessoa. Cada ação
// confere se é admin (ação de servidor é endpoint público).

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminUserId, isAdminUser, queueOps } from "@/lib/loja/fila/admin";
import { searchPlayers, type PlayerHit } from "@/lib/loja/fila/admin-search";
import { MAX_BALANCE } from "@/lib/loja/fila/mesa";
import { readStatementForBooking } from "@/lib/loja/fila/statement-server";
import type { StatementEvent } from "@/lib/loja/fila/statement";
import { syncFilaPartySafely } from "@/lib/loja/fila/social-party";
import { PIX_FORA_MAX_CENTS, PIX_FORA_MAX_MATCHES, PIX_FORA_ORIGENS, paidAtProblem } from "@/lib/loja/pix-fora";
import { isTestMode } from "@/lib/mercadopago";
import type { FilaAdminResult } from "./actions";

const uuid = z.string().uuid();

async function guarded(what: string, action: (adminId: string) => Promise<string | null>): Promise<FilaAdminResult> {
  const adminId = await adminUserId();
  if (!adminId) return { ok: false, error: "Só o admin opera a fila." };
  try {
    const problem = await action(adminId);
    revalidatePath("/admin/loja/fila");
    return problem ? { ok: false, error: problem } : { ok: true };
  } catch (err) {
    console.error(`[admin/fila] ${what} falhou:`, err instanceof Error ? err.message : err);
    return { ok: false, error: `Não deu para ${what}. Tente de novo.` };
  }
}

/** Com `semSteam`, acha também quem não vinculou a Steam (o Pix fora da loja; a cortesia precisa dela). */
export async function buscarJogadores(query: string, semSteam = false): Promise<PlayerHit[]> {
  if (!(await isAdminUser()) || typeof query !== "string") return [];
  try {
    return await searchPlayers(query, { withoutSteam: semSteam === true });
  } catch (err) {
    console.error("[admin/fila] buscar jogador falhou:", err instanceof Error ? err.message : err);
    return [];
  }
}

export async function darCortesia(userId: string, matches: number): Promise<FilaAdminResult> {
  const parsed = z.object({ userId: uuid, matches: z.number().int().min(1).max(20) }).safeParse({ userId, matches });
  if (!parsed.success) return { ok: false, error: "Escolha um jogador e de 1 a 20 partidas." };
  return guarded("pôr na fila", async (adminId) =>
    (await queueOps.addCourtesy(userId, matches, adminId)) ? null : "Não entrou: a pessoa precisa da Steam vinculada, e a cortesia vai até 20 partidas."
  );
}

const PixFora = z.object({
  userId: uuid,
  amountCents: z.number().int().min(1).max(PIX_FORA_MAX_CENTS),
  matches: z.number().int().min(1).max(PIX_FORA_MAX_MATCHES),
  origem: z.enum(PIX_FORA_ORIGENS),
  /** null = agora, pela hora do servidor. */
  paidAt: z.string().max(40).nullable(),
  observacao: z.string().max(300),
});

export type PixForaInput = z.infer<typeof PixFora>;

/**
 * Registra o Pix que chegou fora da loja (decisão 31): vira um pedido pago, que entra na receita, e o saldo
 * de partidas da pessoa na fila, com quem registrou. Não sai aviso de venda.
 */
export async function registrarPixFora(input: PixForaInput): Promise<FilaAdminResult> {
  const parsed = PixFora.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Escolha a pessoa, um valor até R$ 5.000 e de 1 a 20 partidas." };
  const { paidAt, observacao, ...pix } = parsed.data;
  const at = paidAt ?? new Date().toISOString();
  const problem = paidAtProblem(at, Date.now());
  if (problem) return { ok: false, error: problem };
  return guarded("registrar o Pix", async (adminId) => {
    const orderId = await queueOps.registerOutsidePix({ ...pix, paidAt: at, observacao: observacao.trim() || undefined }, adminId);
    return orderId ? null : "Não registrou o Pix. Confira a pessoa e tente de novo.";
  });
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

export type ExtratoResult = { ok: true; events: StatementEvent[] } | { ok: false; error: string };

/** O extrato da pessoa dona da compra, para os detalhes da linha da mesa. */
export async function extratoDaPessoa(bookingId: string): Promise<ExtratoResult> {
  if (!uuid.safeParse(bookingId).success) return { ok: false, error: "Pedido inválido." };
  if (!(await isAdminUser())) return { ok: false, error: "Só o admin opera a fila." };
  try {
    const events = await readStatementForBooking(bookingId);
    return events ? { ok: true, events } : { ok: false, error: "Essa compra não tem dono no site." };
  } catch (err) {
    console.error("[admin/fila] ler o extrato falhou:", err instanceof Error ? err.message : err);
    return { ok: false, error: "Não deu para ler o extrato. Tente de novo." };
  }
}
