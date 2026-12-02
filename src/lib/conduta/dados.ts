// Leitura das tabelas da conduta (migration 240) e conversão para os tipos das regras puras. Quem chama decide com
// que cliente: o do jogador (RLS: só o próprio extrato) ou o da chave de serviço (cron e admin).

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";
import { CONFIG_PADRAO, MOTIVOS, PUNICOES, type ConfigConduta, type Degrau, type Motivo, type Punicao } from "./regras";
import type { EntradaExtrato } from "./situacao";

export type Db = SupabaseClient<Database>;
type ExtratoRow = Database["public"]["Tables"]["conduta_extrato"]["Row"];
type ConfigRow = Database["public"]["Tables"]["conduta_config"]["Row"];

export interface ConfigCompleta extends ConfigConduta {
  canalAvisoId: string | null;
  avaliarDesde: string;
}

/** Uma linha do extrato com o que a tela mostra além do que a escada usa. */
export interface LinhaExtrato extends EntradaExtrato {
  userId: string | null;
  lobbyId: string | null;
  fonte: string;
  detalhe: Record<string, unknown>;
  observacao: string | null;
  revogadoMotivo: string | null;
}

const ehMotivo = (v: string): v is Motivo => (MOTIVOS as readonly string[]).includes(v);
const ehPunicao = (v: string): v is Punicao => (PUNICOES as readonly string[]).includes(v);
const data = (v: string | null): Date | null => (v ? new Date(v) : null);

export function objeto(v: Json | null | undefined): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function paraConfig(r: ConfigRow | null): ConfigCompleta {
  if (!r) return { ...CONFIG_PADRAO, canalAvisoId: null, avaliarDesde: new Date().toISOString() };
  return {
    janelaDegrausDias: r.janela_degraus_dias,
    toleranciaDias: r.tolerancia_dias,
    toleranciaAbandonoClicado: r.tolerancia_abandono_clicado,
    desconexaoMinimaSegundos: r.desconexao_minima_segundos,
    vendaItensMinima: r.venda_itens_minima,
    denunciaJanelaHoras: r.denuncia_janela_horas,
    baixaPrioridadeTetoDias: r.baixa_prioridade_teto_dias,
    avisoFilaMinimo: r.aviso_fila_minimo,
    avisoFilaTotal: r.aviso_fila_total,
    avisoFilaIntervaloMinutos: r.aviso_fila_intervalo_minutos,
    degrauInicialAbandonoClicado: r.degrau_inicial_abandono_clicado,
    degrauInicialAfk: r.degrau_inicial_afk,
    degrauInicialAbandonoQueda: r.degrau_inicial_abandono_queda,
    canalAvisoId: r.aviso_fila_canal_id,
    avaliarDesde: r.avaliar_desde,
  };
}

/** null quando a linha tem motivo ou punição fora do vocabulário (o banco já barra; aqui não se inventa). */
export function paraLinha(r: ExtratoRow): LinhaExtrato | null {
  if (!ehMotivo(r.motivo) || !ehPunicao(r.punicao)) return null;
  return {
    id: r.id,
    userId: r.user_id,
    criadoEm: new Date(r.criado_em),
    motivo: r.motivo,
    punicao: r.punicao,
    degrau: r.degrau,
    tolerancia: r.tolerancia,
    partidas: r.partidas,
    cumpridas: r.cumpridas,
    dias: r.dias,
    ate: data(r.ate),
    revogadoEm: data(r.revogado_em),
    dotaMatchId: r.dota_match_id,
    origem: r.origem === "admin" ? "admin" : "automatica",
    lobbyId: r.lobby_id,
    fonte: r.fonte,
    detalhe: objeto(r.detalhe),
    observacao: r.observacao,
    revogadoMotivo: r.revogado_motivo,
  };
}

export async function lerConfig(db: Db): Promise<ConfigCompleta> {
  const { data: row, error } = await db.from("conduta_config").select("*").eq("id", 1).maybeSingle();
  if (error) throw new Error(`ler a configuração da conduta: ${error.message}`);
  return paraConfig(row);
}

export async function lerDegraus(db: Db): Promise<Degrau[]> {
  const { data: rows, error } = await db.from("conduta_degraus").select("degrau, punicao, partidas, dias").order("degrau");
  if (error) throw new Error(`ler os degraus da conduta: ${error.message}`);
  return (rows ?? []).flatMap((r) => (ehPunicao(r.punicao) ? [{ degrau: r.degrau, punicao: r.punicao, partidas: r.partidas, dias: r.dias }] : []));
}

export async function lerPalavras(db: Db): Promise<string[]> {
  const { data: rows, error } = await db.from("conduta_palavras").select("termo").order("termo");
  if (error) throw new Error(`ler a lista de palavras: ${error.message}`);
  return (rows ?? []).map((r) => r.termo);
}

/** O extrato de um jogador, do mais novo para o mais velho (o cliente do jogador só devolve o dele). */
export async function lerExtratoDe(db: Db, userId: string, limite = 200): Promise<LinhaExtrato[]> {
  const { data: rows, error } = await db
    .from("conduta_extrato")
    .select("*")
    .eq("user_id", userId)
    .order("criado_em", { ascending: false })
    .limit(limite);
  if (error) throw new Error(`ler o extrato de conduta: ${error.message}`);
  return (rows ?? []).flatMap((r) => paraLinha(r) ?? []);
}
