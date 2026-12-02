// A pessoa vai para o canal Ausente (R25), depois de 30 minutos sem a própria voz: só ela e só para o Ausente.
import { goAfk } from "@/lib/sala/ausente";
import { loadCallContext } from "@/lib/sala/contexto";
import { deniedResponse, noStore, notFound, roomIdOf, type RoomParams } from "@/lib/sala/rota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request, ctx: RoomParams) {
  const roomId = await roomIdOf(ctx);
  if (!roomId) return notFound();
  const ida = await goAfk(await loadCallContext(roomId));
  return ida.ok ? Response.json(ida, noStore) : deniedResponse(ida.code);
}
