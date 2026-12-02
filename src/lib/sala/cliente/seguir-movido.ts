"use client";

// Movido pelo dono para outro canal (R20), ou pela ida ao Ausente depois de 30 minutos sem voz (R25): quem está na
// página do canal de origem vai junto para a do destino, que entra sozinha (como o clique na árvore); em qualquer
// outra página, só a voz troca de canal e a pessoa continua onde estava, como no Discord.

import { useEffect } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { naPaginaDaSala, type Ativa, type SalaMeta } from "./registro";
import { salaAtiva } from "./sala-ativa";
import type { SessaoSala, SessaoSnapshot } from "./sessao-sala";

// Uma vez por sessão: o painel de voz aparece em mais de um lugar da página, e a origem é deixada ao seguir.
const seguiram = new WeakSet<SessaoSala>();

async function canalDestino(id: string): Promise<{ titulo: string; endereco: string } | null> {
  try {
    const res = await fetch("/api/sala/canais", { cache: "no-store" });
    if (!res.ok) return null;
    const lista = (await res.json()) as { voz?: Array<{ id: string; titulo: string; endereco: string }> };
    const canal = lista.voz?.find((c) => c.id === id);
    return canal ? { titulo: canal.titulo, endereco: canal.endereco } : null;
  } catch {
    return null;
  }
}

/** Troca a voz para o canal: na página do canal de origem, abre a do destino (que entra sozinha); fora dela, só a voz troca. */
export async function trocarDeCanal(destino: SalaMeta, naOrigem: boolean, abrir: (href: string) => void): Promise<void> {
  if (naOrigem) return abrir(`/sala/${destino.endereco ?? destino.roomId}?entrar=1`);
  await salaAtiva.entrar(salaAtiva.daPagina(destino.roomId), destino);
}

async function seguir(destino: string, naOrigem: boolean, abrir: (href: string) => void): Promise<void> {
  const canal = await canalDestino(destino);
  if (!canal) return abrir(`/sala/${destino}?entrar=1`);
  await trocarDeCanal({ roomId: destino, titulo: canal.titulo, tipo: "palco", endereco: canal.endereco }, naOrigem, abrir);
}

export function useSeguirMovido(ativa: Ativa<SessaoSala> | null, snap: SessaoSnapshot): void {
  const router = useRouter();
  const pathname = usePathname();
  const destino = snap.fase === "na_sala" ? (snap.estado?.eu?.movidoPara ?? null) : null;
  useEffect(() => {
    if (!ativa || !destino || seguiram.has(ativa.sessao)) return;
    seguiram.add(ativa.sessao);
    void seguir(destino, naPaginaDaSala(pathname, ativa.meta), (href) => router.push(href));
  }, [ativa, destino, pathname, router]);
}
