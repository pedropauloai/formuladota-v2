// Tarefa "battlepass-bonus" do cron do site: credita o bônus de Shards vencido de quem assina, pela
// battlepass_bonus_rodada (migration 250), com o valor da configuração (a mesma que a /planos mostra). Pequena por
// rodada e idempotente: cada crédito tem a chave <pagamento>:<parcela> no extrato e entra uma vez só.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { isTestMode } from "@/lib/mercadopago";
import { BATTLEPASS } from "./config";

const POR_RODADA = 20;

export interface RodadaDoBonus {
  pagamentos: number;
  creditos: number;
}

export async function creditBattlepassBonus(): Promise<RodadaDoBonus> {
  const { data, error } = await createServiceClient().rpc("battlepass_bonus_rodada", {
    p_is_test: isTestMode(),
    p_shards: BATTLEPASS.bonusShards,
    p_limite: POR_RODADA,
  });
  if (error) throw new Error(`creditar o bônus do Battlepass falhou: ${error.message}`);
  const rodada = (data ?? {}) as Partial<RodadaDoBonus>;
  return { pagamentos: rodada.pagamentos ?? 0, creditos: rodada.creditos ?? 0 };
}
