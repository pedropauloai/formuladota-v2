// Leitura do próprio progresso (nível, XP, Shards e extrato) e a concessão pelo servidor. O saldo de Shards
// sai só pela meu_progresso, com a sessão de quem está logado (o saldo de outra pessoa não sai); o extrato, pela
// regra do banco que mostra a cada um as próprias linhas. Conceder XP e Shards é só do servidor: a
// conceder_progresso (migration 218) roda com a chave de serviço, uma vez por (origem, chave).

import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { EXTRATO_LIMITE, linhasVisiveis, paraLinhaExtrato, type LinhaExtrato } from "./extrato";

export interface MeuProgresso {
  nivel: number;
  xpTotal: number;
  shards: number;
}

/** Nível, XP e Shards de quem está logado; null para visitante ou se o banco falhar. */
export async function lerMeuProgresso(): Promise<MeuProgresso | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("meu_progresso");
  if (error) {
    console.error("[progresso] meu_progresso:", error.message);
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as { nivel: number; xp_total: number; shards: number } | undefined;
  if (!row) return null;
  return { nivel: row.nivel, xpTotal: row.xp_total, shards: row.shards };
}

/** As linhas mais novas do extrato de quem está logado (sem as que não mexem em nada). */
export async function lerMeuExtrato(limite = EXTRATO_LIMITE): Promise<LinhaExtrato[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("progresso_extrato")
    .select("id, xp, shards, origem, descricao, nivel, criado_em")
    .or("xp.neq.0,shards.neq.0")
    .order("criado_em", { ascending: false })
    .order("id", { ascending: false })
    .limit(limite);
  if (error) {
    console.error("[progresso] extrato:", error.message);
    return [];
  }
  return linhasVisiveis((data ?? []).map(paraLinhaExtrato));
}

/** Recompensa em Shards de cada nível (2 a 30), para mostrar o que o próximo nível dá. */
export async function lerRecompensasDeNivel(): Promise<Map<number, number>> {
  const supabase = await createClient();
  const { data } = await supabase.from("level_thresholds").select("level, shards_reward").gte("level", 2);
  return new Map((data ?? []).map((r: { level: number; shards_reward: number }) => [r.level, r.shards_reward]));
}

export interface Concessao {
  userId: string;
  xp: number;
  shards: number;
  origem: "quiz";
  chave: string;
  descricao: string;
}

export interface ResultadoConcessao {
  concedido: boolean;
  nivel: number;
  subiu: boolean;
}

/** Concede XP e Shards pelo servidor, uma vez por (origem, chave). Quem chama já conferiu a pessoa e o motivo. */
export async function concederProgresso(c: Concessao): Promise<ResultadoConcessao> {
  const { data, error } = await createServiceClient().rpc("conceder_progresso", {
    p_user_id: c.userId,
    p_xp: c.xp,
    p_shards: c.shards,
    p_origem: c.origem,
    p_chave: c.chave,
    p_descricao: c.descricao,
  });
  if (error) throw new Error(`conceder progresso falhou: ${error.message}`);
  const r = (data ?? {}) as { concedido?: boolean; nivel?: number; subiu?: boolean };
  return { concedido: r.concedido === true, nivel: r.nivel ?? 1, subiu: r.subiu === true };
}
