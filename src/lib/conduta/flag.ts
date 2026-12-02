// A chave da conduta da liga (autoritativa: desligada, nada disto aparece para ninguém, inclusive o admin). Página e
// ações leem por aqui; o servidor local do e2e lê a linha de teste; o cron, sem sessão, lê pela chave de serviço.

import "server-only";
import { cache } from "react";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { CONDUTA_FLAG, condutaFlagKey, condutaModoTeste } from "./flag-chave";

const ambiente = () => ({ NODE_ENV: process.env.NODE_ENV, CONDUTA_FLAG_KEY: process.env.CONDUTA_FLAG_KEY });

export const condutaLigaOn = cache(async (): Promise<boolean> => {
  const key = condutaFlagKey(ambiente());
  if (key === CONDUTA_FLAG) return (await getFeatureFlags()).conduta_liga;
  const supabase = await createClient();
  const { data } = await supabase.from("feature_flags").select("enabled").eq("key", key).maybeSingle();
  return data?.enabled === true;
});

/** Para o cron, que roda sem sessão. */
export async function condutaLigaOnServico(): Promise<boolean> {
  const { data } = await createServiceClient().from("feature_flags").select("enabled").eq("key", condutaFlagKey(ambiente())).maybeSingle();
  return data?.enabled === true;
}

/** No modo de teste o site só enxerga partidas e avisos de teste; em produção, só os reais. */
export function condutaEmTeste(): boolean {
  return condutaModoTeste(ambiente());
}
