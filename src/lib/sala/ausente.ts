// Ida ao Ausente (R25): o banco confere e grava numa consulta só, então só a própria pessoa vai, e só para o Ausente.

import "server-only";
import type { CallContext } from "./contexto";
import { IdaAoAusenteSchema } from "./contratos";
import { forgetRoomState } from "./estado";
import type { DenyCode } from "./tipos";

export type IdaAoAusente = { ok: true; ausente: string } | { ok: false; code: DenyCode | "so_canal_de_voz" | "sem_ausente" };

export async function goAfk(ctx: CallContext): Promise<IdaAoAusente> {
  const { room, userId, decision } = ctx;
  if (!decision.ok || !room || !userId) return { ok: false, code: decision.ok ? "sala_inexistente" : decision.code };
  // O id vem do login: não há alvo no pedido, então ninguém move outra pessoa por aqui.
  const { data, error } = await ctx.db.rpc("voice_room_go_afk", { p_room: room.id, p_user: userId });
  if (error) throw new Error(`ir para o Ausente: ${error.message}`);
  const ida = IdaAoAusenteSchema.parse(data);
  // O próximo estado da pessoa já leva o destino (o comum da sala fica 3 s na memória).
  if (ida.ok) forgetRoomState(room.id, userId);
  return ida;
}
