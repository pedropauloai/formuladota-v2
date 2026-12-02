// A regra da entrada para quem pede, sem entrar: no Ausente, o painel só mostra "Voltar para" quando ela deixa (R25).
import { loadCallContext } from "@/lib/sala/contexto";
import { deniedResponse, noStore, notFound, roomIdOf, type RoomParams } from "@/lib/sala/rota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: RoomParams) {
  const roomId = await roomIdOf(ctx);
  if (!roomId) return notFound();
  const { decision } = await loadCallContext(roomId);
  return decision.ok ? Response.json({ ok: true }, noStore) : deniedResponse(decision.code);
}
