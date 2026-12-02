// A faixa padrão de quem abre o /meta: logado com a medalha da Valve conhecida, a faixa da medalha; visitante (ou
// sem medalha pública), o Imortal. Lê só a carreira já guardada (user_stats_extended.career), sem ir à STRATZ na
// hora da página. É decisão de produto do PPA: a regra fica aqui, num lugar só, fácil de voltar.

import "server-only";
import { cache } from "react";
import { getCurrentUser } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { parseCareerStats } from "../career";
import { DEFAULT_FAIXA, faixaFromRankTier, type Faixa } from "./faixas";

export const viewerFaixa = cache(async (): Promise<Faixa> => {
  try {
    const user = await getCurrentUser();
    if (!user) return DEFAULT_FAIXA;
    const { data } = await createServiceClient().from("user_stats_extended").select("career").eq("user_id", user.id).maybeSingle();
    return faixaFromRankTier(parseCareerStats(data?.career)?.rankTier) ?? DEFAULT_FAIXA;
  } catch (err) {
    console.error("[meta] faixa de quem vê:", err instanceof Error ? err.message : err);
    return DEFAULT_FAIXA;
  }
});
