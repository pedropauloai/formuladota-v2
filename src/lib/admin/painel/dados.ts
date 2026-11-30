// Lê os números do painel do admin no banco (três funções da migration 208, em paralelo). Quem chama
// confere antes que é admin: as funções só respondem à chave de serviço.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { ComunidadeSchema, OperacaoSchema, VendasSchema, type Painel } from "./tipos";
import type { Periodo } from "./periodo";

export async function lerPainel(periodo: Periodo, teste: boolean): Promise<Painel> {
  const db = createServiceClient();
  const args = { p_desde: periodo.desde.toISOString(), p_ate: periodo.ate.toISOString(), p_teste: teste };
  const [vendas, operacao, comunidade] = await Promise.all([
    db.rpc("admin_painel_vendas", args),
    db.rpc("admin_painel_operacao", args),
    db.rpc("admin_painel_comunidade", args),
  ]);
  const falha = vendas.error ?? operacao.error ?? comunidade.error;
  if (falha) throw new Error(`ler o painel falhou: ${falha.message}`);
  return {
    vendas: VendasSchema.parse(vendas.data),
    operacao: OperacaoSchema.parse(operacao.data),
    comunidade: ComunidadeSchema.parse(comunidade.data),
  };
}

/** Fila competitiva (busca de partida e salas): só lida com a flag fila_competitiva ligada. */
export async function lerFilaCompetitiva(periodo: Periodo): Promise<{ partidas: number; salas: number }> {
  const db = createServiceClient();
  const [partidas, salas] = await Promise.all([
    db
      .from("admin_matches_daily")
      .select("matches_done")
      .gte("day", periodo.desde.toISOString().slice(0, 10))
      .lte("day", periodo.ate.toISOString().slice(0, 10)),
    db.from("lobbies").select("*", { count: "exact", head: true }).gte("created_at", periodo.desde.toISOString()).lt("created_at", periodo.ate.toISOString()),
  ]);
  const falha = partidas.error ?? salas.error;
  if (falha) throw new Error(`ler a fila competitiva falhou: ${falha.message}`);
  return { partidas: (partidas.data ?? []).reduce((soma, d) => soma + Number(d.matches_done ?? 0), 0), salas: salas.count ?? 0 };
}
