// Tarefa do cron das partidas (spec, "Evidência automática"): avalia as partidas da liga já fechadas, com o MMR
// aplicado (o replay analisado já está gravado), uma vez cada. Lê o dado, extrai a evidência, decide a punição
// automática pela escada e grava tudo numa chamada só (conduta_registrar_partida). Em modo de teste só avalia
// partida em que todos são de teste; em produção, só as que têm alguém de verdade.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import type { Json } from "@/types/database";
import { decidirAutomatica } from "./degraus";
import { lerConfig, lerDegraus, lerExtratoDe, lerPalavras, type ConfigCompleta, type Db } from "./dados";
import { extrairEvidencias, type Evidencia, type JogadorDaPartida } from "./evidencia";
import { condutaEmTeste, condutaLigaOnServico } from "./flag";
import { compilarLista, type ListaDePalavras } from "./palavras";
import type { Degrau } from "./regras";
import { historicoDoExtrato } from "./situacao";

const POR_RODADA = 10;

export interface RodadaConduta {
  pulado?: string;
  avaliadas: number;
  punicoes: number;
  evidencias: number;
  /** O histórico do jogador mudou no meio: a partida volta na rodada seguinte. */
  conflitos: number;
  erros: string[];
}

interface Partida {
  matchId: string;
  lobbyId: string;
  dotaMatchId: string | null;
}

interface Contexto {
  db: Db;
  config: ConfigCompleta;
  degraus: Degrau[];
  lista: ListaDePalavras;
  teste: boolean;
  agora: Date;
}

async function partidasPendentes(db: Db, desde: string, teste: boolean): Promise<Partida[]> {
  const { data: matches, error } = await db
    .from("matches")
    .select("id, lobby_id, dota_match_id")
    .not("lobby_id", "is", null)
    .not("mmr_applied_at", "is", null)
    .gte("enriched_at", desde)
    .order("enriched_at", { ascending: true })
    .limit(50);
  if (error) throw new Error(`listar partidas da liga: ${error.message}`);
  const candidatas = (matches ?? []).filter((m): m is typeof m & { lobby_id: string } => m.lobby_id !== null);
  if (candidatas.length === 0) return [];
  const lobbies = candidatas.map((m) => m.lobby_id);
  const [{ data: feitas }, { data: propostas }, { data: elenco }] = await Promise.all([
    db.from("conduta_partidas").select("lobby_id").in("lobby_id", lobbies),
    db.from("match_proposals").select("lobby_id").in("lobby_id", lobbies).eq("status", "confirmed"),
    db.from("lobby_players").select("lobby_id, user_id").in("lobby_id", lobbies).in("team", ["radiant", "dire"]),
  ]);
  const jaFeitas = new Set((feitas ?? []).map((f) => f.lobby_id));
  const daFila = new Set((propostas ?? []).map((p) => p.lobby_id));
  const ids = [...new Set((elenco ?? []).map((e) => e.user_id))];
  const { data: perfis } = ids.length ? await db.from("profiles").select("id, is_tester").in("id", ids) : { data: [] };
  const testador = new Map((perfis ?? []).map((p) => [p.id, p.is_tester === true]));
  return candidatas
    .filter((m) => !jaFeitas.has(m.lobby_id) && daFila.has(m.lobby_id))
    .filter((m) => {
      const quem = (elenco ?? []).filter((e) => e.lobby_id === m.lobby_id).map((e) => testador.get(e.user_id) ?? false);
      return quem.length > 0 && (teste ? quem.every(Boolean) : quem.some((t) => !t));
    })
    .slice(0, POR_RODADA)
    .map((m) => ({ matchId: m.id, lobbyId: m.lobby_id, dotaMatchId: m.dota_match_id }));
}

async function jogadoresDa(db: Db, matchId: string): Promise<{ jogadores: JogadorDaPartida[]; chat: Json | null }> {
  const [{ data: linhas, error }, { data: detalhes }] = await Promise.all([
    db
      .from("match_players")
      .select("user_id, player_slot, leaver_status, conexao:raw_opendota->connection_log, ouro:raw_opendota->gold_reasons, duracao:raw_opendota->duration")
      .eq("match_id", matchId),
    db.from("match_details").select("chat").eq("match_id", matchId).maybeSingle(),
  ]);
  if (error) throw new Error(`ler os jogadores da partida: ${error.message}`);
  const jogadores = (linhas ?? []).map((r) => ({
    userId: r.user_id,
    playerSlot: r.player_slot,
    leaverStatus: r.leaver_status,
    raw: { connection_log: r.conexao, gold_reasons: r.ouro, duration: r.duracao },
  }));
  return { jogadores, chat: detalhes?.chat ?? null };
}

/** A punição automática de cada jogador (no máximo uma por partida: saída ou desconexão). */
async function punicoesDe(ctx: Contexto, evidencias: Evidencia[]) {
  const automaticas = evidencias.filter((e) => e.automatica);
  const porJogador = [...new Map(automaticas.map((e) => [e.userId, e])).values()];
  return Promise.all(
    porJogador.map(async (e) => {
      const historico = historicoDoExtrato(await lerExtratoDe(ctx.db, e.userId));
      const saida = typeof e.detalhe.saida === "number" ? e.detalhe.saida : null;
      const decisao = decidirAutomatica({ motivo: e.motivo, saidaValve: saida }, historico, ctx.degraus, ctx.config, ctx.agora);
      return {
        user_id: e.userId,
        tipo: e.tipo,
        detalhe: e.detalhe,
        decisao: { motivo: e.motivo, ...decisao, ate: decisao.ate?.toISOString() ?? null },
      };
    })
  );
}

async function avaliarPartida(ctx: Contexto, p: Partida): Promise<{ punicoes: number; evidencias: number; resultado: string }> {
  const { jogadores, chat } = await jogadoresDa(ctx.db, p.matchId);
  const evidencias = extrairEvidencias({ jogadores, chat, config: ctx.config, lista: ctx.lista });
  const punicoes = await punicoesDe(ctx, evidencias);
  const concluiram = jogadores.flatMap((j) => (j.userId && (j.leaverStatus === 0 || j.leaverStatus === 1) ? [j.userId] : []));
  const { data, error } = await ctx.db.rpc("conduta_registrar_partida", {
    p_lobby: p.lobbyId,
    p_match: p.matchId,
    p_dota: p.dotaMatchId ?? "",
    p_is_test: ctx.teste,
    p_evidencias: evidencias.map((e) => ({ user_id: e.userId, tipo: e.tipo, motivo: e.motivo, automatica: e.automatica, detalhe: e.detalhe })) as unknown as Json,
    p_punicoes: punicoes as unknown as Json,
    p_concluiram: concluiram,
    p_resumo: { evidencias: evidencias.length, punicoes: punicoes.length, jogadores: jogadores.length } as Json,
  });
  if (error) throw new Error(error.message);
  return { punicoes: punicoes.length, evidencias: evidencias.length, resultado: String(data) };
}

export async function avaliarPartidasDaLiga(agora = new Date()): Promise<RodadaConduta> {
  const rodada: RodadaConduta = { avaliadas: 0, punicoes: 0, evidencias: 0, conflitos: 0, erros: [] };
  if (!(await condutaLigaOnServico())) return { ...rodada, pulado: "chave desligada" };
  const db = createServiceClient();
  const [config, degraus, palavras] = await Promise.all([lerConfig(db), lerDegraus(db), lerPalavras(db)]);
  const ctx: Contexto = { db, config, degraus, lista: compilarLista(palavras), teste: condutaEmTeste(), agora };
  for (const partida of await partidasPendentes(db, config.avaliarDesde, ctx.teste)) {
    try {
      const r = await avaliarPartida(ctx, partida);
      if (r.resultado !== "ok") continue;
      rodada.avaliadas += 1;
      rodada.punicoes += r.punicoes;
      rodada.evidencias += r.evidencias;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("conduta_conflito")) rodada.conflitos += 1;
      else rodada.erros.push(`${partida.dotaMatchId ?? partida.lobbyId}: ${msg}`);
    }
  }
  return rodada;
}
