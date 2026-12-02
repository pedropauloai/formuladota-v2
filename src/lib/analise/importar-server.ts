// A importação das ranked: a lista de uma pessoa (cria as partidas novas com o resumo que a lista traz) e as idas por
// partida (a resposta inteira vai para o bucket, e o resumo de cada dono é refeito com posição, função e nota). Service
// role: as tabelas só abrem para o servidor gravar. Falha da OpenDota fica no resultado; falha do banco lança.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { isParsedMatch, type CacheAction, type CacheOutcome, type CacheState } from "@/lib/dota/party-match-cache";
import type { Database } from "@/types/database";
import { guardarPartida } from "./arquivo-server";
import { buscarLista, buscarPartida, pedirAnalise } from "./opendota-server";
import { indiceDaConta, indiceDoSlot, resumoDaLista, resumoDaPartida, type ResumoPartida } from "./resumo";

type Raw = Record<string, unknown>;
type LinhaMinha = Database["public"]["Tables"]["minhas_partidas"]["Insert"];

export function linhaDoResumo(userId: string, r: ResumoPartida): LinhaMinha {
  return {
    user_id: userId,
    dota_match_id: r.dotaMatchId,
    account_id: r.accountId ?? 0,
    player_slot: r.playerSlot,
    hero_id: r.heroId,
    vitoria: r.vitoria,
    inicio: r.inicio,
    duracao_s: r.duracaoS,
    abates: r.abates,
    mortes: r.mortes,
    assistencias: r.assistencias,
    last_hits: r.lastHits,
    gpm: r.gpm,
    xpm: r.xpm,
    patrimonio: r.patrimonio,
    posicao: r.posicao,
    funcao: r.funcao,
    nota: r.nota,
    analisada: r.analisada,
  };
}

export interface ResultadoLista {
  ok: boolean;
  /** As ranked da lista, da mais nova para a mais antiga. */
  ids: number[];
  novas: number;
  erro?: string;
}

/**
 * Pede a lista à OpenDota e cria o que é novo: a partida (sem o JSON ainda) e o vínculo com o resumo da lista. A lista
 * curta do relatório grátis não marca a lista da pessoa: quem assina logo depois tem a importação completa na hora.
 */
export async function importarLista(userId: string, accountId: number, now: Date, opts: { limite?: number; marcarLista?: boolean } = {}): Promise<ResultadoLista> {
  const supabase = createServiceClient();
  const agora = now.toISOString();
  const resposta = await buscarLista(accountId, opts);
  if (opts.marcarLista !== false) {
    const estado = resposta.ok ? { list_ok_at: agora, ultimo_erro: null } : { ultimo_erro: resposta.erro };
    const conta = await supabase.from("minhas_partidas_conta").upsert({ user_id: userId, account_id: accountId, listed_at: agora, ...estado }, { onConflict: "user_id" });
    if (conta.error) throw new Error(`gravar a conta falhou: ${conta.error.message}`);
  }
  if (!resposta.ok) return { ok: false, ids: [], novas: 0, erro: resposta.erro };
  const lista = resposta.lista;
  const ids = lista.map((p) => p.dotaMatchId);
  if (lista.length === 0) return { ok: true, ids, novas: 0 };
  const partidas = lista.map((p) => ({ dota_match_id: p.dotaMatchId, start_time: new Date(p.inicio * 1000).toISOString(), duration_s: p.duracaoS }));
  const criadas = await supabase.from("ranked_partidas").upsert(partidas, { onConflict: "dota_match_id", ignoreDuplicates: true });
  if (criadas.error) throw new Error(`criar as ranked falhou: ${criadas.error.message}`);
  const { data: existentes, error } = await supabase.from("minhas_partidas").select("dota_match_id").eq("user_id", userId).in("dota_match_id", ids);
  if (error) throw new Error(`ler as partidas da pessoa falhou: ${error.message}`);
  const ja = new Set((existentes ?? []).map((r) => Number(r.dota_match_id)));
  const novas = lista.filter((p) => !ja.has(p.dotaMatchId)).map((p) => linhaDoResumo(userId, resumoDaLista(p, accountId)));
  if (novas.length > 0) {
    const gravadas = await supabase.from("minhas_partidas").insert(novas);
    if (gravadas.error) throw new Error(`gravar as partidas da pessoa falhou: ${gravadas.error.message}`);
  }
  return { ok: true, ids, novas: novas.length };
}

/** Refaz o resumo de cada dono com a partida inteira (pela conta; sem ela, anônima, pelo slot da lista). */
async function atualizarDonos(dotaMatchId: number, match: Raw): Promise<void> {
  const supabase = createServiceClient();
  const { data: donos, error } = await supabase.from("minhas_partidas").select("user_id, account_id, player_slot").eq("dota_match_id", dotaMatchId);
  if (error) throw new Error(`ler os donos da partida falhou: ${error.message}`);
  for (const dono of donos ?? []) {
    const index = indiceDaConta(match, Number(dono.account_id)) ?? indiceDoSlot(match, dono.player_slot);
    if (index === null) continue;
    const linha = linhaDoResumo(dono.user_id, resumoDaPartida(match, index, { accountId: Number(dono.account_id) }));
    const { error: e } = await supabase.from("minhas_partidas").update(linha).eq("user_id", dono.user_id).eq("dota_match_id", dotaMatchId);
    if (e) throw new Error(`atualizar o resumo falhou: ${e.message}`);
  }
}

/** Uma ida à OpenDota por partida (buscar a partida ou pedir a análise do replay), gravando só o que mudou. */
export async function irAOpenDota(dotaMatchId: number, acao: CacheAction, estado: CacheState | undefined, now: Date): Promise<CacheOutcome> {
  const outcome = acao === "pedir_analise" ? await pedirAnalise(dotaMatchId) : await buscarPartida(dotaMatchId);
  const agora = now.toISOString();
  const patch: Database["public"]["Tables"]["ranked_partidas"]["Update"] = { checked_at: agora };
  if (outcome.kind === "partida") {
    const arquivo = await guardarPartida(dotaMatchId, outcome.data);
    Object.assign(patch, { storage_path: arquivo.path, gzip_bytes: arquivo.gzipBytes, fetched_at: agora, parsed: isParsedMatch(outcome.data) });
    await atualizarDonos(dotaMatchId, outcome.data);
  } else if (outcome.kind === "pedido_aceito") {
    Object.assign(patch, { parse_requested_at: agora, parse_requests: (estado?.parseRequests ?? 0) + 1 });
  }
  const { error } = await createServiceClient().from("ranked_partidas").update(patch).eq("dota_match_id", dotaMatchId);
  if (error) throw new Error(`gravar o estado da ranked falhou: ${error.message}`);
  if (outcome.kind === "falhou") console.error("[minhas-partidas]", dotaMatchId, acao, outcome.error);
  return outcome;
}
