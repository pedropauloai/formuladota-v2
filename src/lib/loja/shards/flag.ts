// A chave da loja de Shards (autoritativa: desligada, a parte dos Shards some da /planos para todos, inclusive o
// admin, e as ações recusam). Página e ações leem por aqui; o servidor local do e2e lê a linha de teste.

import "server-only";
import { cache } from "react";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { createClient } from "@/lib/supabase/server";
import { SHARDS_FLAG, shardsFlagKey } from "./flag-chave";

export const lojaShardsOn = cache(async (): Promise<boolean> => {
  const key = shardsFlagKey({ NODE_ENV: process.env.NODE_ENV, SHARDS_FLAG_KEY: process.env.SHARDS_FLAG_KEY });
  if (key === SHARDS_FLAG) return (await getFeatureFlags()).loja_shards;
  const supabase = await createClient();
  const { data } = await supabase.from("feature_flags").select("enabled").eq("key", key).maybeSingle();
  return data?.enabled === true;
});
