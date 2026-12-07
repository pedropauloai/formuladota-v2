// GET /api/overlay/download: o assinante baixa o FORMULADOTA Overlay (Windows).
//
// O instalador mora no bucket privado overlay-downloads do Cloudflare R2 e NUNCA
// aparece no cliente: a rota confere quem chama e serve o arquivo direto do
// R2 pelo binding do Worker (Content-Disposition: attachment, o navegador
// baixa sem sair da página). Sem o binding ou sem o objeto, 502 — o download
// depende do upload do instalador, que é outra tarefa.
//
// Freio: 10 downloads por assinante a cada hora (abuso, não contrato — cada isolate tem o
// próprio balde, como no resto do site).

import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getCurrentUser } from "@/lib/supabase/server";
import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { allowRequest } from "@/lib/loja/rate-limit";
import { OVERLAY_FILENAME, OVERLAY_STORAGE_PATH } from "@/lib/overlay/constants";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "login" }, { status: 401 });
  let assinante: boolean;
  try {
    assinante = await hasActiveBattlepass(user.id);
  } catch (err) {
    console.error("[overlay-download] conferir o Battlepass falhou:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "indisponivel" }, { status: 503 });
  }
  if (!assinante) return NextResponse.json({ error: "sem_assinatura" }, { status: 403 });
  if (!allowRequest("overlay-download", user.id, 10, 60 * 60_000)) {
    return NextResponse.json({ error: "muitas" }, { status: 429 });
  }
  const bucket = getCloudflareContext().env.OVERLAY_R2;
  if (!bucket) {
    console.error("[overlay-download] binding R2 OVERLAY_R2 ausente");
    return NextResponse.json({ error: "indisponivel" }, { status: 502 });
  }
  let objeto: Awaited<ReturnType<typeof bucket.get>>;
  try {
    objeto = await bucket.get(OVERLAY_STORAGE_PATH);
  } catch (err) {
    console.error("[overlay-download] ler o R2 falhou:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "indisponivel" }, { status: 502 });
  }
  if (!objeto) {
    console.error("[overlay-download] objeto ausente no R2:", OVERLAY_STORAGE_PATH);
    return NextResponse.json({ error: "indisponivel" }, { status: 502 });
  }
  return new NextResponse(objeto.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${OVERLAY_FILENAME}"`,
      "Content-Length": String(objeto.size),
    },
  });
}
