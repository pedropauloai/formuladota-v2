// A chave de Minhas partidas (autoritativa: desligada, a página e o placar das ranked importadas somem para todos,
// inclusive o admin, e a importação para). Página, ações e placar leem por aqui; o servidor local do e2e lê a linha de
// teste. O cron lê sempre a de produção, com a chave de serviço (não tem sessão).

import "server-only";
import { cache } from "react";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { MINHAS_PARTIDAS_FLAG, minhasPartidasFlagKey } from "./flag-chave";

export const minhasPartidasOn = cache(async (): Promise<boolean> => {
  const key = minhasPartidasFlagKey({ NODE_ENV: process.env.NODE_ENV, MINHAS_PARTIDAS_FLAG_KEY: process.env.MINHAS_PARTIDAS_FLAG_KEY });
  if (key === MINHAS_PARTIDAS_FLAG) return (await getFeatureFlags()).minhas_partidas;
  const supabase = await createClient();
  const { data } = await supabase.from("feature_flags").select("enabled").eq("key", key).maybeSingle();
  return data?.enabled === true;
});

/** A chave de produção, lida pelo cron (sem sessão nem cookie). */
export async function minhasPartidasOnNoCron(): Promise<boolean> {
  const { data, error } = await createServiceClient().from("feature_flags").select("enabled").eq("key", MINHAS_PARTIDAS_FLAG).maybeSingle();
  if (error) throw new Error(`ler a chave minhas_partidas falhou: ${error.message}`);
  return data?.enabled === true;
}
