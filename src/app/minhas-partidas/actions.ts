"use server";

// Ações de Minhas partidas: atualizar na hora (o assinante — ou quem vê a lista simples — abriu a página e a lista
// passou de 10 minutos, ou há ranked chegando) e o relatório grátis da última ranked (uma vez, para quem não assina e
// nunca teve relatório). Nenhuma recebe entrada do navegador: quem decide tudo é a sessão e o acesso.

import { getCurrentUser } from "@/lib/supabase/server";
import { acessoDe, lerRelatorioGratis } from "@/lib/analise/pagina-server";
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

async function montarRelatorioGratis(userId: string, accountId: number): Promise<ResultadoGratis> {
  const now = new Date();
  try {
    const lista = await importarLista(userId, accountId, now, { limite: 1, marcarLista: false });
    if (!lista.ok) return { ok: false, motivo: "falhou" };
    const id = lista.ids[0];
    if (!id) return { ok: false, motivo: "sem_ranked" };
    await irAOpenDota(id, "buscar", undefined, now);
    const relatorio = await gerarRelatorio(userId, id, { gratis: true });
    return relatorio ? { ok: true, id: String(id) } : { ok: false, motivo: "falhou" };
  } catch (err) {
    console.error("[minhas-partidas] relatório grátis:", err instanceof Error ? err.message : err);
    return { ok: false, motivo: "falhou" };
  }
}

export async function pedirRelatorioGratis(): Promise<ResultadoGratis> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, motivo: "sem_acesso" };
  const { estado, accountId } = await acessoDe(user.id);
  if (estado.tipo === "indisponivel") return { ok: false, motivo: "falhou" };
  if ((estado.tipo !== "sem_assinatura" && estado.tipo !== "lista") || !accountId || estado.gratis === "sem_steam") return { ok: false, motivo: "sem_acesso" };

  // Se a resposta anterior se perdeu, devolve só o ID já salvo. A leitura nova
  // também cobre uma gravação que terminou entre acessoDe e esta ação.
  const anterior = await lerRelatorioGratis(user.id);
  if (!anterior.ok) return { ok: false, motivo: "falhou" };
  if (anterior.id) return { ok: true, id: anterior.id };
  if (estado.gratis !== "disponivel") return { ok: false, motivo: "sem_acesso" };

  const resultado = await montarRelatorioGratis(user.id, accountId);
  if (resultado.ok) return resultado;
  // Outra execução pode ter salvo enquanto esta esperava. Só releia o banco;
  // ainda valem o dono e a trava de um grátis, sem repetir a OpenDota.
  const guardado = await lerRelatorioGratis(user.id);
  return guardado.ok && guardado.id ? { ok: true, id: guardado.id } : resultado;
}
