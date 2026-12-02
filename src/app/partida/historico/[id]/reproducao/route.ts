// A reprodução compacta da partida com a galera (posições dos heróis, níveis e chance de vitória do STRATZ), que a
// aba Gráficos busca quando abre. O endereço com a marca da busca atual não muda nunca: o navegador guarda por um
// ano. Sem o arquivo, com outra versão do formato ou com o arquivo ainda velho no cache do Storage, guarda pouco.

import { z } from "zod";
import { loadReplayView } from "@/lib/dota/stratz-replay-view-server";
import { REPLAY_VIEW_VERSION } from "@/lib/dota/timeline/replay";

export const dynamic = "force-dynamic";

const MatchId = z.string().regex(/^\d{6,15}$/);
const Query = z.object({ v: z.literal(String(REPLAY_VIEW_VERSION)), f: z.string().regex(/^[0-9a-z]{1,16}$/) });

const FOREVER = "public, max-age=31536000, immutable";
const SHORT = "public, max-age=300";

const json = (body: unknown, status: number, cache: string) => Response.json(body, { status, headers: { "Cache-Control": cache } });

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const query = Query.safeParse({ v: url.searchParams.get("v"), f: url.searchParams.get("f") });
  if (!MatchId.safeParse(id).success || !query.success) return json({ error: "endereço inválido" }, 404, "no-store");
  try {
    const result = await loadReplayView(Number(id), query.data.f);
    if (result.kind === "ausente") return json({ error: "sem reprodução" }, 404, SHORT);
    return json(result.view, 200, result.current ? FOREVER : SHORT);
  } catch (err) {
    console.error("[reproducao]", id, err instanceof Error ? err.message : err);
    return json({ error: "reprodução indisponível" }, 503, "no-store");
  }
}
