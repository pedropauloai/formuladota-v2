// A chave do chat global (autoritativa: desligada, a conversa global some para todos, inclusive o admin). O shell, as
// ações e a página do admin leem por aqui; o servidor local do e2e lê a linha de teste e só enxerga mensagem de teste.

import "server-only";
import { cache } from "react";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { createClient } from "@/lib/supabase/server";
import { CHAT_GLOBAL_FLAG, chatGlobalFlagKey, chatGlobalModoTeste } from "./flag-chave";

const ambiente = () => ({ NODE_ENV: process.env.NODE_ENV, CHAT_GLOBAL_FLAG_KEY: process.env.CHAT_GLOBAL_FLAG_KEY });

export const chatGlobalOn = cache(async (): Promise<boolean> => {
  const key = chatGlobalFlagKey(ambiente());
  if (key === CHAT_GLOBAL_FLAG) return (await getFeatureFlags()).chat_global;
  const supabase = await createClient();
  const { data } = await supabase.from("feature_flags").select("enabled").eq("key", key).maybeSingle();
  return data?.enabled === true;
});

/** No modo de teste o chat só lê e grava mensagens de teste; em produção, só as reais. */
export function chatGlobalEmTeste(): boolean {
  return chatGlobalModoTeste(ambiente());
}
