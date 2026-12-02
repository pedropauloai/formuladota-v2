// A análise na live no servidor (spec: docs/battlepass/analise.md, seção "Análise na live"): a situação de quem assina
// (a janela do período pago e os pedidos dela), o pedido (o banco confere tudo de novo e guarda o limite) e a fila do
// PPA. Service role, sempre com a pessoa da sessão; o navegador só lê os próprios pedidos pela RLS.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { isTestMode } from "@/lib/mercadopago";
import { getIdentityMap } from "@/lib/queries/identities";
import { partidaDoDono } from "./fonte-server";
import { avisarPedidoNaLive } from "./live-aviso";
import { benefitsStartAt } from "@/lib/battlepass/contract";
import { janelaDoPeriodo, periodoPago, situacaoDoPedido, type Situacao, type StatusPedido } from "./live";
import type { Database } from "@/types/database";

type Linha = Database["public"]["Tables"]["analise_live_pedidos"]["Row"];

const COLUNAS =
  "id, user_id, dota_match_id, fonte, heroi_id, vitoria, rank_tier, nota, status, periodo_inicio, periodo_fim, vod_url, motivo, decidido_em, created_at";

export interface PedidoLive {
  id: string;
  userId: string;
  dotaMatchId: number;
  fonte: "ranked" | "liga";
  heroiId: number | null;
  vitoria: boolean | null;
  rankTier: number | null;
  nota: string | null;
  status: StatusPedido;
  periodoInicio: string;
  periodoFim: string;
  vodUrl: string | null;
  motivo: string | null;
  decididoEm: string | null;
  criadoEm: string;
}

function paraPedido(l: Pick<Linha, "id" | "user_id" | "dota_match_id" | "fonte" | "heroi_id" | "vitoria" | "rank_tier" | "nota" | "status" | "periodo_inicio" | "periodo_fim" | "vod_url" | "motivo" | "decidido_em" | "created_at">): PedidoLive {
  return {
    id: l.id,
    userId: l.user_id,
    dotaMatchId: Number(l.dota_match_id),
    fonte: l.fonte === "liga" ? "liga" : "ranked",
    heroiId: l.heroi_id,
    vitoria: l.vitoria,
    rankTier: l.rank_tier,
    nota: l.nota,
    status: l.status === "analisada" || l.status === "recusada" ? l.status : "na_fila",
    periodoInicio: l.periodo_inicio,
    periodoFim: l.periodo_fim,
    vodUrl: l.vod_url,
    motivo: l.motivo,
    decididoEm: l.decidido_em,
    criadoEm: l.created_at,
  };
}

export interface LiveDaPessoa extends Situacao {
  /** Os pedidos mais recentes, do mais novo para o mais antigo. */
  pedidos: PedidoLive[];
  /** A janela ainda não acabou (na folga do cartão já acabou, e a tela não mostra data no passado). */
  janelaAberta: boolean;
}

/**
 * A situação de quem assina: a janela do período pago agora, a carência da assinatura nova, os pedidos e se pode
 * pedir (a regra de live.ts). Os pagamentos devolvidos entram para achar onde a assinatura atual começou (contract.ts).
 */
export async function liveDaPessoa(userId: string, ativo: boolean, now = new Date()): Promise<LiveDaPessoa> {
  const db = createServiceClient();
  const isTest = isTestMode();
  const [pagamentos, assinaturas, pedidos] = await Promise.all([
    db
      .from("subscription_payments")
      .select("id, subscription_id, method, status, paid_at, period_start, period_end, refund_requested_at")
      .eq("user_id", userId)
      .eq("is_test", isTest)
      .in("status", ["pago", "reembolso_pedido", "reembolsado"]),
    db.from("subscriptions").select("status, started_at, next_payment_date").eq("user_id", userId).eq("tier", "battlepass").eq("is_test", isTest),
    db.from("analise_live_pedidos").select(COLUNAS).eq("user_id", userId).eq("is_test", isTest).order("created_at", { ascending: false }).limit(20),
  ]);
  const erro = pagamentos.error ?? assinaturas.error ?? pedidos.error;
  if (erro) throw new Error(`ler a análise na live falhou: ${erro.message}`);
  const periodo = periodoPago(
    (pagamentos.data ?? []).map((p) => ({ status: p.status, periodStart: p.period_start, periodEnd: p.period_end })),
    (assinaturas.data ?? []).map((s) => ({ status: s.status, startedAt: s.started_at, nextPaymentDate: s.next_payment_date })),
    now
  );
  const liberaEm = benefitsStartAt(
    (pagamentos.data ?? []).map((p) => ({
      id: p.id,
      subscriptionId: p.subscription_id,
      method: p.method,
      status: p.status,
      paidAt: p.paid_at,
      periodEnd: p.period_end,
      refundRequestedAt: p.refund_requested_at,
    })),
    now
  );
  const lista = (pedidos.data ?? []).map(paraPedido);
  const janela = periodo ? janelaDoPeriodo(periodo, now) : null;
  const janelaAberta = !!janela && Date.parse(janela.fim) > now.getTime();
  return { ...situacaoDoPedido({ ativo, janela, pedidos: lista, liberaEm }), pedidos: lista, janelaAberta };
}

/** A situação para a página; sem ela (banco fora), a página abre sem o pedido. */
export async function liveDaPessoaOuNada(userId: string, ativo: boolean): Promise<LiveDaPessoa | null> {
  try {
    return await liveDaPessoa(userId, ativo);
  } catch (err) {
    console.error("[analise-live] situação:", err instanceof Error ? err.message : err);
    return null;
  }
}

export type ResultadoPedido = "ok" | "sem_battlepass" | "carencia" | "partida_alheia" | "pedido_aberto" | "periodo_usado" | "invalido";
const RESULTADOS: readonly ResultadoPedido[] = ["ok", "sem_battlepass", "carencia", "partida_alheia", "pedido_aberto", "periodo_usado", "invalido"];

/** A medalha da pessoa na partida; sem ela, a do cache de carreira (a mesma do mini-perfil). */
async function medalhaDe(userId: string, jogador: unknown): Promise<number | null> {
  const naPartida = jogador && typeof jogador === "object" ? (jogador as { rank_tier?: unknown }).rank_tier : null;
  if (typeof naPartida === "number" && naPartida >= 10 && naPartida <= 89) return naPartida;
  const { data } = await createServiceClient().from("user_stats_extended").select("career").eq("user_id", userId).maybeSingle();
  const carreira = data?.career as { rankTier?: unknown } | null;
  return typeof carreira?.rankTier === "number" && carreira.rankTier >= 10 && carreira.rankTier <= 89 ? carreira.rankTier : null;
}

/**
 * O pedido de quem está logado. A partida precisa estar guardada (o placar abre para o PPA); o banco confere o
 * Battlepass, o dono, o pedido na fila e a janela, e grava. Pedido aceito avisa o PPA no Discord.
 */
export async function pedirNaLive(userId: string, dotaMatchId: number, nota: string | null): Promise<{ resultado: ResultadoPedido; janelaFim: string | null }> {
  const fonte = await partidaDoDono(userId, dotaMatchId);
  if (!fonte) return { resultado: "partida_alheia", janelaFim: null };
  const players = Array.isArray(fonte.match.players) ? fonte.match.players : [];
  const rankTier = await medalhaDe(userId, players[fonte.index]);
  const { data, error } = await createServiceClient().rpc("analise_live_pedir", {
    p_user_id: userId,
    p_dota_match_id: dotaMatchId,
    p_nota: nota,
    p_rank_tier: rankTier,
    p_is_test: isTestMode(),
  });
  if (error) throw new Error(`pedir a análise na live falhou: ${error.message}`);
  const res = (data ?? {}) as { resultado?: string; id?: string; janela_fim?: string };
  const resultado = RESULTADOS.find((r) => r === res.resultado) ?? "invalido";
  if (resultado === "ok" && res.id) await avisarPedidoNaLive(res.id);
  return { resultado, janelaFim: res.janela_fim ?? null };
}

export interface PedidoNaFila extends PedidoLive {
  nome: string;
  avatarUrl: string | null;
}

export interface FilaDaLive {
  naFila: PedidoNaFila[];
  /** As decididas dos últimos 30 dias, da mais nova para a mais antiga. */
  decididas: PedidoNaFila[];
}

/** A fila do PPA: os pedidos na fila (o mais antigo primeiro) e as decisões recentes, com o nick de cada um. */
export async function filaDaLive(now = new Date()): Promise<FilaDaLive> {
  const db = createServiceClient();
  const isTest = isTestMode();
  const desde = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const [abertos, feitos] = await Promise.all([
    db.from("analise_live_pedidos").select(COLUNAS).eq("is_test", isTest).eq("status", "na_fila").order("created_at", { ascending: true }).limit(100),
    db.from("analise_live_pedidos").select(COLUNAS).eq("is_test", isTest).neq("status", "na_fila").gte("decidido_em", desde).order("decidido_em", { ascending: false }).limit(30),
  ]);
  const erro = abertos.error ?? feitos.error;
  if (erro) throw new Error(`ler a fila da análise na live falhou: ${erro.message}`);
  const pedidos = [...(abertos.data ?? []), ...(feitos.data ?? [])].map(paraPedido);
  const nomes = await getIdentityMap(db, pedidos.map((p) => p.userId));
  const comNome = (p: PedidoLive): PedidoNaFila => ({ ...p, nome: nomes.get(p.userId)?.name || "Jogador", avatarUrl: nomes.get(p.userId)?.avatarUrl ?? null });
  return {
    naFila: pedidos.filter((p) => p.status === "na_fila").map(comNome),
    decididas: pedidos.filter((p) => p.status !== "na_fila").map(comNome),
  };
}

/** Quantos pedidos esperam na fila (o número no link da mesa da live). */
export async function quantosNaFila(): Promise<number> {
  const { count, error } = await createServiceClient()
    .from("analise_live_pedidos")
    .select("id", { count: "exact", head: true })
    .eq("is_test", isTestMode())
    .eq("status", "na_fila");
  if (error) throw new Error(`contar a fila da análise na live falhou: ${error.message}`);
  return count ?? 0;
}

export type ResultadoDecisao = "ok" | "nao_achado" | "estado" | "invalido";

/** A decisão do PPA: analisada (com o link do VOD, opcional) ou recusada (com o motivo). O banco confere a mudança. */
export async function decidirPedido(
  id: string,
  decisao: { status: "analisada"; vodUrl: string | null } | { status: "recusada"; motivo: string },
  adminId: string
): Promise<ResultadoDecisao> {
  const { data, error } = await createServiceClient().rpc("analise_live_decidir", {
    p_id: id,
    p_status: decisao.status,
    p_vod_url: decisao.status === "analisada" ? decisao.vodUrl : null,
    p_motivo: decisao.status === "recusada" ? decisao.motivo : null,
    p_admin_id: adminId,
  });
  if (error) throw new Error(`decidir o pedido da análise na live falhou: ${error.message}`);
  return data === "ok" || data === "nao_achado" || data === "estado" ? data : "invalido";
}
