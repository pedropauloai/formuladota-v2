"use server";

// Ações de Minhas partidas: atualizar na hora (o assinante — ou quem vê a lista simples — abriu a página e a lista
// passou de 10 minutos, ou há ranked chegando) e o relatório grátis da última ranked (uma vez, para quem não assina e
// nunca teve relatório). Nenhuma recebe entrada do navegador: quem decide tudo é a sessão e o acesso.

import { getCurrentUser } from "@/lib/supabase/server";
import { acessoDe } from "@/lib/analise/pagina-server";
import { atualizarAgora } from "@/lib/analise/rodada-server";
import { importarLista, irAOpenDota } from "@/lib/analise/importar-server";
import { gerarRelatorio } from "@/lib/analise/relatorio-server";

export interface ResultadoAtualizar {
  ok: boolean;
  novas: number;
  idas: number;
}

export async function atualizarMinhasPartidas(): Promise<ResultadoAtualizar> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, novas: 0, idas: 0 };
  const acesso = await acessoDe(user.id);
  if ((acesso.estado.tipo !== "assinante" && acesso.estado.tipo !== "lista") || !acesso.accountId) return { ok: false, novas: 0, idas: 0 };
  try {
    const r = await atualizarAgora(user.id, acesso.accountId);
    return { ok: r.erro === null, novas: r.novas, idas: r.idas };
  } catch (err) {
    console.error("[minhas-partidas] atualizar:", err instanceof Error ? err.message : err);
    return { ok: false, novas: 0, idas: 0 };
  }
}

export type ResultadoGratis = { ok: true; id: string } | { ok: false; motivo: "sem_acesso" | "sem_ranked" | "falhou" };

export async function pedirRelatorioGratis(): Promise<ResultadoGratis> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, motivo: "sem_acesso" };
  const acesso = await acessoDe(user.id);
  if (acesso.estado.tipo === "indisponivel") return { ok: false, motivo: "falhou" };
  if ((acesso.estado.tipo !== "sem_assinatura" && acesso.estado.tipo !== "lista") || acesso.estado.gratis !== "disponivel" || !acesso.accountId) return { ok: false, motivo: "sem_acesso" };
  const now = new Date();
  try {
    const lista = await importarLista(user.id, acesso.accountId, now, { limite: 1, marcarLista: false });
    if (!lista.ok) return { ok: false, motivo: "falhou" };
    const id = lista.ids[0];
    if (!id) return { ok: false, motivo: "sem_ranked" };
    await irAOpenDota(id, "buscar", undefined, now);
    const relatorio = await gerarRelatorio(user.id, id, { gratis: true });
    return relatorio ? { ok: true, id: String(id) } : { ok: false, motivo: "falhou" };
  } catch (err) {
    console.error("[minhas-partidas] relatório grátis:", err instanceof Error ? err.message : err);
    return { ok: false, motivo: "falhou" };
  }
}
