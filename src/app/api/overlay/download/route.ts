// GET /api/overlay/download: o assinante baixa o FORMULADOTA Overlay (Windows).
//
// O zip mora no bucket privado overlay-downloads e NUNCA aparece no cliente: a rota confere
// quem chama, pede um link assinado de 60 segundos ao Storage com a chave de serviço e
// redireciona o navegador para ele (Content-Disposition: attachment, o navegador baixa sem
// sair da página). Sem o bucket ou sem o objeto, 502 — o download depende do upload do zip,
// que é outra tarefa.
//
// Freio: 10 downloads por assinante a cada hora (abuso, não contrato — cada isolate tem o
// próprio balde, como no resto do site).

import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { allowRequest } from "@/lib/loja/rate-limit";
import { OVERLAY_BUCKET, OVERLAY_FILENAME, OVERLAY_STORAGE_PATH } from "@/lib/overlay/constants";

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
  const { data, error } = await createServiceClient()
    .storage.from(OVERLAY_BUCKET)
    .createSignedUrl(OVERLAY_STORAGE_PATH, 60, { download: OVERLAY_FILENAME });
  if (error || !data?.signedUrl) {
    console.error("[overlay-download] link assinado falhou:", error?.message ?? "sem url");
    return NextResponse.json({ error: "indisponivel" }, { status: 502 });
  }
  redirect(data.signedUrl);
}
