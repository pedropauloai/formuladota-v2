// Feature flags — interruptores de funcionalidade lidos do banco (tabela
// feature_flags, migration 102). Leitura pública. O admin liga/desliga pelo painel.
//
// Flag é autoritativa: desligada, a feature some para todos, inclusive o admin (nada de
// `flag || isAdmin`). Para testar, o admin religa a flag no painel.

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type FeatureFlagKey =
  | "ranked_com_pro"
  | "doctrine_quiz"
  | "match_dodge_penalty"
  | "matchmaking_mmr_range"
  | "loja"
  | "fila_competitiva"
  | "times_torneios_nav"
  | "salas_manuais"
  | "battlepass_venda"
  | "enquete_liga"
  | "sala_voz"
  | "loja_shards"
  | "minhas_partidas"
  | "conduta_liga"
  | "chat_global";

export interface FeatureFlags {
  ranked_com_pro: boolean;
  /** Quiz de doutrina como gate do matchmaking. OFF = fila aberta + /doutrina some. */
  doctrine_quiz: boolean;
  /** Cooldown de 5 min ao recusar/não aceitar partida. OFF = sem penalidade (gate no
   *  ponto de escrita em SQL, migration 141). */
  match_dodge_penalty: boolean;
  /** Faixa de MMR no matchmaking. ON = janela adaptativa + trava de spread de grupo.
   *  OFF = modo liquidez (qualquer 10 da região, ainda balanceado por MMR). Gate em SQL,
   *  migration 154. Default ON = comportamento atual. */
  matchmaking_mmr_range: boolean;
  /** Loja do site (migration 158). OFF = /loja some para todos, inclusive admin. */
  loja: boolean;
  /** Fila competitiva (migration 166). OFF = busca pausada para todos: sem o bot da Steam
   *  no ar a partida formada nunca vira sala. Religar quando o bot voltar. */
  fila_competitiva: boolean;
  /** Mostra Times e Torneios na navegação da Liga. Não muda o acesso às rotas. */
  times_torneios_nav: boolean;
  /** Salas criadas pelo jogador (migration 223). OFF = criar e entrar em sala manual pausados, mesmo com a busca de
   *  volta: o bot ainda não cria sala manual. */
  salas_manuais: boolean;
  /** Venda do Battlepass (migration 226). OFF = cobrança nova fora de venda; liga quando a análise das partidas, que é o
   *  conteúdo dele, estiver pronta. Quem já assina segue com o painel. */
  battlepass_venda: boolean;
  /** Enquete da Liga do FORMULADOTA (migration 180). ON = a coluna direita mostra a enquete no
   *  lugar do Top do ranking; OFF = o ranking volta. Critério em docs/enquete-liga.md. */
  enquete_liga: boolean;
  /** Sala de voz com tela (spec em docs/comunicacao/spec.md). OFF = /sala some para todos,
   *  inclusive o admin, e a aba dela sai da barra de cima. */
  sala_voz: boolean;
  /** Loja de Shards na /planos (migration 224, spec em docs/loja/shards.md). OFF = a parte dos Shards some da
   *  /planos para todos, inclusive o admin, e comprar, trocar e devolver recusam. Ligar é decisão do PPA. */
  loja_shards: boolean;
  /** Minhas partidas e o Relatório FORMULADOTA, o conteúdo do Battlepass (migration 227, spec em docs/battlepass/analise.md).
   *  OFF = a página e o placar das ranked importadas somem para todos, inclusive o admin, e a importação para. */
  minhas_partidas: boolean;
  /** Conduta da liga (migrations 240 a 242, spec em docs/conduta/spec.md): denúncia, punição, chance de vitória e aviso da
   *  fila. OFF = nada disso aparece para ninguém, inclusive o admin, e o cron não avalia partida. */
  conduta_liga: boolean;
  /** Chat global (migration 300, spec em docs/comunicacao/chat-global.md): a aba Global no chat de baixo, que o visitante
   *  lê. OFF = a aba, a /admin/chat e as ações somem para todos, inclusive o admin. */
  chat_global: boolean;
}

// Defaults quando a linha não existe / erro de leitura (falha fechada: feature off).
// matchmaking_mmr_range é a exceção: default ON = mantém a faixa (comportamento atual).
const DEFAULTS: FeatureFlags = {
  ranked_com_pro: false,
  doctrine_quiz: false,
  match_dodge_penalty: false,
  matchmaking_mmr_range: true,
  loja: false,
  fila_competitiva: false,
  times_torneios_nav: false,
  salas_manuais: false,
  battlepass_venda: false,
  enquete_liga: false,
  sala_voz: false,
  loja_shards: false,
  minhas_partidas: false,
  conduta_liga: false,
  chat_global: false,
};

// React.cache: page e ClientShell chamam no mesmo request — 1 query só.
export const getFeatureFlags = cache(async (): Promise<FeatureFlags> => {
  const supabase = await createClient();
  // Tabela nova (migration 102) fora dos tipos gerados → cast cirúrgico.
  const ff = supabase.from("feature_flags" as never) as unknown as {
    select: (q: string) => PromiseLike<{ data: { key: string; enabled: boolean }[] | null }>;
  };
  const { data } = await ff.select("key, enabled");
  const flags = { ...DEFAULTS };
  for (const row of data ?? []) {
    if (row.key in flags) {
      (flags as Record<string, boolean>)[row.key] = Boolean(row.enabled);
    }
  }
  return flags;
});
