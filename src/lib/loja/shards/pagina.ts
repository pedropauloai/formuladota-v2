// O que a /planos mostra da loja de Shards, lido de uma vez no servidor: os pacotes, o saldo, o pedido que espera
// pagamento, as trocas e os pacotes que ainda se devolvem. Quem chama já conferiu a chave loja_shards.

import "server-only";
import { isTestMode } from "@/lib/mercadopago";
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
  const [progresso, steam, pendente, devolucoes, cosmeticos] = await Promise.all([
    userId ? lerMeuProgresso() : Promise.resolve(null),
    userId ? getViewerSteam(userId).catch(() => null) : Promise.resolve(null),
    userId ? lerPedidoPendente(userId, isTestMode()) : Promise.resolve(null),
    userId ? devolucoesDe(userId, new Date()) : Promise.resolve([]),
    lerCosmeticosATroca(userId),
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
  };
}
