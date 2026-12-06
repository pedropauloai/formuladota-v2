// POST /api/admin/stratz-refetch: busca a reprodução de uma partida qualquer no STRATZ e guarda
// (arquivo em gzip no bucket stratz-reproducao + linha em party_match_stratz), para a curva de
// chance de vitória aparecer no replay e na aba Gráficos. Só o admin logado chama (sessão +
// profiles.is_admin, o mesmo critério da página do admin); sem ele, o cron só busca partidas da
// party e o roteiro só refaz as já guardadas — e a partida piloto 9117037027 não está em nenhuma
// das duas listas, por isso precisa deste gatilho manual.
//
// Chamar (logado como admin no site):
//   fetch("/api/admin/stratz-refetch", {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify({ matchId: 9117037027 }),
//   }).then((r) => r.json())
//
// Resposta: { matchId, outcome: "guardada", file } (200) quando guardou; { matchId, outcome:
// "vazia", reason } (200) quando o STRATZ respondeu sem a reprodução (a partida pode já ter
// sido apagada); { matchId, outcome: "falhou", error } (502) quando a ida ao STRATZ falhou.
// Guardada, a curva aparece sem redeploy: a página do replay lê party_match_stratz pelo id da
// partida. A ida ao STRATZ leva de 7 a 17 s numa partida recente; partida velha pode passar dos
// 20 s e é trabalho do roteiro local (pnpm stratz:atualizar), não desta rota. Freio: 5 chamadas
// por admin a cada 10 minutos.

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/auth/admin-api";
import { refetchStoredReplay } from "@/lib/dota/stratz-replay-server";
import { allowRequest } from "@/lib/loja/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({ matchId: z.number().int().positive() });

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!allowRequest("stratz-refetch", auth.userId, 5, 10 * 60_000)) {
    return NextResponse.json({ error: "muitas" }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "corpo invalido" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "matchId invalido" }, { status: 400 });
  const matchId = parsed.data.matchId;
  try {
    const outcome = await refetchStoredReplay(matchId);
    if (outcome.kind === "guardada") {
      return NextResponse.json({ matchId, outcome: "guardada", file: outcome.file });
    }
    if (outcome.kind === "vazia") {
      return NextResponse.json({ matchId, outcome: "vazia", reason: outcome.reason });
    }
    console.error("[stratz-refetch]", matchId, outcome.error);
    return NextResponse.json({ matchId, outcome: "falhou", error: outcome.error }, { status: 502 });
  } catch (err) {
    console.error("[stratz-refetch]", matchId, err instanceof Error ? err.message : err);
    return NextResponse.json({ matchId, outcome: "falhou", error: "indisponivel" }, { status: 503 });
  }
}
