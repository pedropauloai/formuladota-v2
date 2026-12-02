// O que a /planos mostra da loja de Shards, lido de uma vez no servidor: os pacotes, o saldo, o pedido que espera
// pagamento, as trocas, os pacotes que ainda se devolvem e como ganhar Shards. Quem chama já conferiu a chave
// loja_shards.

import "server-only";
import { isTestMode } from "@/lib/mercadopago";
import { createServiceClient } from "@/lib/supabase/service";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { XP_POR_PERGUNTA_DO_QUIZ } from "@/lib/progresso/extrato";
import { montarComoGanhar, type ComoGanhar } from "@/lib/progresso/regras";
import { lerMeuProgresso } from "@/lib/progresso/server";
import { getViewerSteam } from "@/lib/loja/fila/server";
import type { Pacote } from "./pacotes";
import { avaliarDevolucao } from "./devolucao";
import { lerCatalogoDeShards, lerComprasDeShards, lerPedidoPendente, type PedidoDeShardsPendente } from "./server";
import { lerCosmeticosATroca, type VitrineDeCosmeticos } from "./cosmeticos";

export interface PacoteADevolver {
  id: string;
  shards: number;
  valorCents: number;
  pagoEm: string;
  /** Até quando vale o arrependimento; null quando a devolução já começou e só falta o estorno. */
  ate: string | null;
}

export interface LojaDeShards {
  pacotes: Pacote[];
  logado: boolean;
  /** Saldo de quem está logado; null para visitante ou se a leitura falhou. */
  saldo: number | null;
  temSteam: boolean;
  pendente: PedidoDeShardsPendente | null;
  devolucoes: PacoteADevolver[];
  cosmeticos: VitrineDeCosmeticos;
  mpPublicKey: string | null;
  /** Como ganhar Shards; null se o banco não responder (o bloco some, a loja segue). */
  comoGanhar: ComoGanhar | null;
}

/** As regras de ganho, cada número de onde é creditado (src/lib/progresso/regras.ts). */
async function lerComoGanhar(pacotes: Pacote[]): Promise<ComoGanhar | null> {
  const [{ data, error }, flags] = await Promise.all([createServiceClient().rpc("progresso_regras"), getFeatureFlags()]);
  if (error) {
    console.error("[shards] ler as regras de ganho falhou:", error.message);
    return null;
  }
  return montarComoGanhar(data, {
    battlepassShards: BATTLEPASS.bonusShards,
    quizXp: flags.doctrine_quiz ? XP_POR_PERGUNTA_DO_QUIZ : null,
    pacotes: pacotes.map((p) => ({ precoCents: p.precoCents, shards: p.shards })),
  });
}

async function devolucoesDe(userId: string, agora: Date): Promise<PacoteADevolver[]> {
  const compras = await lerComprasDeShards(userId, isTestMode());
  return compras.flatMap((c): PacoteADevolver[] => {
    const avaliacao = avaliarDevolucao(c, agora);
    if (!c.pagoEm) return [];
    if (avaliacao.pode) return [{ id: c.id, shards: c.shards, valorCents: c.valorCents, pagoEm: c.pagoEm, ate: avaliacao.ate.toISOString() }];
    if (avaliacao.motivo === "andamento") return [{ id: c.id, shards: c.shards, valorCents: c.valorCents, pagoEm: c.pagoEm, ate: null }];
    return [];
  });
}

/** null quando o catálogo não tem pacote à venda (a parte dos Shards não aparece). */
export async function lerLojaDeShards(userId: string | null): Promise<LojaDeShards | null> {
  const catalogo = await lerCatalogoDeShards();
  if (!catalogo) return null;
  const [progresso, steam, pendente, devolucoes, cosmeticos, comoGanhar] = await Promise.all([
    userId ? lerMeuProgresso() : Promise.resolve(null),
    userId ? getViewerSteam(userId).catch(() => null) : Promise.resolve(null),
    userId ? lerPedidoPendente(userId, isTestMode()) : Promise.resolve(null),
    userId ? devolucoesDe(userId, new Date()) : Promise.resolve([]),
    lerCosmeticosATroca(userId),
    lerComoGanhar(catalogo.pacotes).catch(() => null),
  ]);
  return {
    pacotes: catalogo.pacotes,
    logado: userId !== null,
    saldo: userId ? (progresso?.shards ?? 0) : null,
    temSteam: !!steam,
    pendente,
    devolucoes,
    cosmeticos,
    mpPublicKey: process.env.MP_PUBLIC_KEY ?? null,
    comoGanhar,
  };
}
