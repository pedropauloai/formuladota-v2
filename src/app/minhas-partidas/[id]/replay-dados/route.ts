// Replay embutido no relatório privado. Não gera replay, não faz parse da Valve, não grava nada.
import { getCurrentUser, createClient } from "@/lib/supabase/server";
import { acessoDe } from "@/lib/analise/pagina-server";
import { podeVerRelatorio } from "@/lib/analise/acesso";
import { relatorioGuardado } from "@/lib/analise/relatorio-server";
import { partidaDoDono } from "@/lib/analise/fonte-server";
import { jogadoresOrdenados } from "@/lib/analise/resumo";
import { momentosDoRelatorio, type ReplayDoRelatorio } from "@/lib/analise/relatorio/replay";
import { buildTimeline, sourceFromMatch } from "@/lib/dota/timeline/build";
import { canWatchReplay3D } from "@/lib/dota/replay-3d/access";
import { replayUrlFor } from "@/lib/dota/stratz-replay-view-server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const indisponivel = (status = 404) => Response.json({ error: "indisponivel" }, { status, headers });

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[1-9]\d{5,14}$/.test(id)) return indisponivel();
  try {
    const user = await getCurrentUser();
    if (!user) return indisponivel();
    const { estado } = await acessoDe(user.id);
    if (estado.tipo !== "assinante" && estado.tipo !== "lista" && estado.tipo !== "sem_assinatura") return indisponivel();
    const guardado = await relatorioGuardado(user.id, Number(id));
    if (!podeVerRelatorio(estado, guardado) || !guardado?.relatorio.partida.analisada) return indisponivel();

    const fonte = await partidaDoDono(user.id, Number(id));
    if (!fonte || String(fonte.match.match_id) !== id) return indisponivel();
    const timeline = buildTimeline(sourceFromMatch(fonte.match, new Map()));
    if (!timeline || timeline.players[fonte.index]?.heroId !== guardado.relatorio.partida.heroiId) return indisponivel();

    // Apenas os heróis. Não envia perfil, conta Steam, nick ou o JSON bruto do relatório.
    timeline.players = timeline.players.map(p => ({ ...p, name: p.heroName }));
    const slots = jogadoresOrdenados(fonte.match).map(p => p.player_slot);
    const canonical = slots.length === 10 && slots.every((slot, i) => slot === (i < 5 ? i : 123 + i));
    const [url, ready3d] = await Promise.all([
      createClient().then(client => replayUrlFor(client, id)).catch(() => null),
      canonical ? canWatchReplay3D(id).catch(() => false) : false,
    ]);
    const result: ReplayDoRelatorio = {
      timeline, url, ready3d, focus: fonte.index,
      moments: momentosDoRelatorio(guardado.relatorio, timeline, fonte.index),
    };
    return Response.json(result, { headers });
  } catch {
    // Não expõe erro interno nem transforma o relatório em 500.
    return indisponivel(503);
  }
}
