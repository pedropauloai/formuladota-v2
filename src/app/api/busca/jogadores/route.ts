// GET /api/busca/jogadores?q=<nick>: os jogadores do site para a busca (Ctrl+K), até 8, com nick, foto e o endereço do
// perfil. Só identidade pública (a mesma do ranking): aberta também ao visitante. Regras em src/lib/busca/jogadores.ts.

import { NextResponse } from "next/server";
import { z } from "zod";
import { buscarJogadores } from "@/lib/busca/jogadores";
import { allowRequest, clientIp } from "@/lib/loja/rate-limit";

export const dynamic = "force-dynamic";

const Consulta = z.string().max(64);

export async function GET(request: Request) {
  // Freio de abuso por IP: a busca espera uma pausa entre as teclas, então 120 por minuto sobra para uma pessoa.
  if (!allowRequest("busca", clientIp(request.headers), 120, 60_000)) {
    return NextResponse.json({ error: "muitas" }, { status: 429 });
  }
  const consulta = Consulta.safeParse(new URL(request.url).searchParams.get("q") ?? "");
  if (!consulta.success) return NextResponse.json({ jogadores: [] });
  try {
    const jogadores = await buscarJogadores(consulta.data);
    return NextResponse.json({ jogadores }, { headers: { "Cache-Control": "private, max-age=30" } });
  } catch (err) {
    console.error("[busca] jogadores:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "indisponivel" }, { status: 503 });
  }
}
