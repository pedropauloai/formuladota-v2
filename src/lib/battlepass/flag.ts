// A chave da venda do Battlepass (autoritativa: desligada, cobrança nova fica fora de venda para todos, inclusive o
// admin). Página e ações leem por aqui; o servidor local do e2e lê a linha de teste (flag-chave.ts).

import "server-only";
import { cache } from "react";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { createClient } from "@/lib/supabase/server";
import { BATTLEPASS_FLAG, battlepassFlagKey } from "./flag-chave";

export const battlepassVendaOn = cache(async (): Promise<boolean> => {
  const key = battlepassFlagKey({ NODE_ENV: process.env.NODE_ENV, BATTLEPASS_FLAG_KEY: process.env.BATTLEPASS_FLAG_KEY });
  if (key === BATTLEPASS_FLAG) return (await getFeatureFlags()).battlepass_venda;
  const supabase = await createClient();
  const { data } = await supabase.from("feature_flags").select("enabled").eq("key", key).maybeSingle();
  return data?.enabled === true;
});
