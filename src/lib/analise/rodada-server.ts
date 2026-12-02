// As duas portas da importação: a rodada do cron do site (tarefa "minhas-partidas": listas vencidas dos assinantes,
// idas pelas partidas pendentes e a limpeza das partidas sem dono) e a atualização na hora, quando a página abre.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { isTestMode } from "@/lib/mercadopago";
import { SUBSCRIPTION_COLUMNS, toSubscriptionLike, type SubscriptionRow } from "@/lib/battlepass/server";
import { isBattlepassActive } from "@/lib/battlepass/state";
import { REPLAY_EXPIRA_MS, type CacheOutcome } from "@/lib/dota/party-match-cache";
import { apagarArquivos } from "./arquivo-server";
import { ANALISE } from "./config";
import { minhasPartidasOnNoCron } from "./flag";
import { importarLista, irAOpenDota } from "./importar-server";
import { contaDaSteam, estadoDaRanked, idasDaRodada, listaVencida, listasDaRodada, type Assinante, type ContaEstado, type LinhaRanked } from "./plano";

const LINHA = "dota_match_id, start_time, duration_s, storage_path, parsed, parse_requested_at, parse_requests, checked_at, created_at";

export interface RodadaMinhasPartidas {
  desligada: boolean;
  listas: number;
  novas: number;
  idas: number;
  guardadas: number;
  pedidos: number;
  falhas: number;
  orfas: number;
}

/** Quem tem o Battlepass ativo (a mesma regra de battlepass_ativo) e a Steam vinculada. */
export async function assinantesComSteam(now: Date): Promise<Assinante[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("subscriptions")
    .select(SUBSCRIPTION_COLUMNS)
    .eq("tier", "battlepass")
    .eq("is_test", isTestMode())
    .in("status", ["authorized", "cancelled"])
    .not("next_payment_date", "is", null)
    .returns<SubscriptionRow[]>();
  if (error) throw new Error(`ler os assinantes falhou: ${error.message}`);
  const ativos = [...new Set((data ?? []).filter((r) => isBattlepassActive(toSubscriptionLike(r), now)).map((r) => r.user_id))];
  if (ativos.length === 0) return [];
  const { data: links, error: e } = await supabase.from("steam_links").select("user_id, steam_id_64").in("user_id", ativos);
  if (e) throw new Error(`ler a Steam dos assinantes falhou: ${e.message}`);
  return (links ?? []).flatMap((l) => {
    const accountId = contaDaSteam(l.steam_id_64);
    return accountId ? [{ userId: l.user_id, accountId }] : [];
  });
}

async function contasDe(userIds: string[]): Promise<Map<string, ContaEstado>> {
  const { data, error } = await createServiceClient().from("minhas_partidas_conta").select("user_id, account_id, listed_at").in("user_id", userIds);
  if (error) throw new Error(`ler as contas falhou: ${error.message}`);
  return new Map((data ?? []).map((c) => [c.user_id, { accountId: Number(c.account_id), listedAt: c.listed_at }]));
}

/** As partidas que ainda podem precisar de ida (sem a análise do replay, dentro da janela do replay), da mais nova. */
async function pendentes(now: Date, ids?: number[]): Promise<LinhaRanked[]> {
  let q = createServiceClient()
    .from("ranked_partidas")
    .select(LINHA)
    .eq("parsed", false)
    .gt("created_at", new Date(now.getTime() - REPLAY_EXPIRA_MS).toISOString());
  if (ids) q = q.in("dota_match_id", ids);
  const { data, error } = await q.order("start_time", { ascending: false, nullsFirst: false }).limit(30);
  if (error) throw new Error(`ler as ranked pendentes falhou: ${error.message}`);
  return (data ?? []) as LinhaRanked[];
}

async function completar(rows: LinhaRanked[], now: Date, max: number): Promise<CacheOutcome[]> {
  const estados = new Map(rows.map((r) => [Number(r.dota_match_id), estadoDaRanked(r)]));
  const plano = idasDaRodada(rows, now.getTime(), max);
  return Promise.all(plano.map((p) => irAOpenDota(p.matchId, p.action, estados.get(p.matchId), now)));
}

/** Partidas sem dono há mais de 1 dia (a pessoa apagou a conta, ou era de teste): sai o arquivo e a linha. */
async function apagarOrfas(now: Date): Promise<number> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("ranked_partidas")
    .select("dota_match_id, storage_path, minhas_partidas(user_id)")
    .filter("minhas_partidas", "is", null)
    .lt("created_at", new Date(now.getTime() - ANALISE.orfaDepoisMs).toISOString())
    .limit(ANALISE.orfasPorRodada);
  if (error) throw new Error(`ler as ranked sem dono falhou: ${error.message}`);
  const orfas = data ?? [];
  if (orfas.length === 0) return 0;
  await apagarArquivos(orfas.flatMap((o) => (o.storage_path ? [o.storage_path] : [])));
  const apagadas = await supabase.from("ranked_partidas").delete().in("dota_match_id", orfas.map((o) => Number(o.dota_match_id)));
  if (apagadas.error) throw new Error(`apagar as ranked sem dono falhou: ${apagadas.error.message}`);
  return orfas.length;
}

function contar(outcomes: CacheOutcome[]): Pick<RodadaMinhasPartidas, "idas" | "guardadas" | "pedidos" | "falhas"> {
  return {
    idas: outcomes.length,
    guardadas: outcomes.filter((o) => o.kind === "partida").length,
    pedidos: outcomes.filter((o) => o.kind === "pedido_aceito").length,
    falhas: outcomes.filter((o) => o.kind === "falhou").length,
  };
}

/** Uma rodada do cron: até 2 listas, até 3 idas por partida e a limpeza. Com a chave desligada, nada. */
export async function refreshMinhasPartidas(now = new Date()): Promise<RodadaMinhasPartidas> {
  const vazia: RodadaMinhasPartidas = { desligada: false, listas: 0, novas: 0, idas: 0, guardadas: 0, pedidos: 0, falhas: 0, orfas: 0 };
  if (!(await minhasPartidasOnNoCron())) return { ...vazia, desligada: true };
  const assinantes = await assinantesComSteam(now);
  const contas = assinantes.length > 0 ? await contasDe(assinantes.map((a) => a.userId)) : new Map<string, ContaEstado>();
  const vez = listasDaRodada(assinantes, contas, now.getTime(), ANALISE.listasPorRodada);
  const listas = await Promise.all(vez.map((a) => importarLista(a.userId, a.accountId, now)));
  const outcomes = await completar(await pendentes(now), now, ANALISE.idasPorRodada);
  const orfas = await apagarOrfas(now);
  return { ...vazia, listas: listas.length, novas: listas.reduce((s, l) => s + l.novas, 0), ...contar(outcomes), orfas };
}

/** Rodada que não fez nada não diz nada sobre a saúde da tarefa. */
export function rodadaNeutra(r: RodadaMinhasPartidas): boolean {
  return r.desligada || r.listas + r.idas + r.orfas === 0;
}

/** Na hora, pela página: a lista vencida (10 min) vai à OpenDota, e as partidas da pessoa sem o JSON são buscadas. */
export async function atualizarAgora(userId: string, accountId: number, now = new Date()): Promise<{ listou: boolean; novas: number; idas: number; erro: string | null }> {
  const supabase = createServiceClient();
  const { data: conta } = await supabase.from("minhas_partidas_conta").select("account_id, listed_at").eq("user_id", userId).maybeSingle();
  const estado = conta ? { accountId: Number(conta.account_id), listedAt: conta.listed_at } : undefined;
  const lista = listaVencida(estado, accountId, now.getTime(), ANALISE.listaPaginaMs) ? await importarLista(userId, accountId, now) : null;
  const { data: minhas, error } = await supabase.from("minhas_partidas").select("dota_match_id").eq("user_id", userId).order("inicio", { ascending: false }).limit(ANALISE.listaLimite);
  if (error) throw new Error(`ler as partidas da pessoa falhou: ${error.message}`);
  const ids = (minhas ?? []).map((m) => Number(m.dota_match_id));
  const outcomes = ids.length > 0 ? await completar(await pendentes(now, ids), now, ANALISE.partidasNaHora) : [];
  return { listou: lista !== null, novas: lista?.novas ?? 0, idas: outcomes.length, erro: lista?.erro ?? null };
}
