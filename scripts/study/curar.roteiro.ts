// Curador Study (roteiro manual, semanal): descobre partidas Immortal
// ranqueadas por herói+posição, valida, guarda o JSON e copia a reprodução
// do STRATZ antes que ele apague (30–35 dias). Rodar:
//   pnpm study:curar
// Sem argumento, usa a demanda dos relatórios recentes (demandaStudy).
// Para curar só alguns pares: STUDY_PARES="34:1,1:2" pnpm study:curar
// (os pares vêm de env, o padrão da casa para roteiros). Pro não é curado
// nesta v1 (decisão pendente do Pedro): STUDY_PRO=1 falha de propósito.
// Nada é postado nem publicado: o roteiro só grava no banco e nos buckets.
// As chaves entram pelo node --env-file do comando, só na memória
// (OPENDOTA_API_KEY e STRATZ_API_KEY do .env.local).
//
// Custo por partida curada: 1 chamada de detalhe à OpenDota (+1 POST
// /request quando ainda não analisada, +1 detalhe na rodada que completa)
// e 1 chamada ao STRATZ (7–17 s, como o cron atual). O feed
// /publicMatches é compartilhado entre os pares da rodada (1 chamada por
// página de 100 linhas). A rodada inteira cabe no timeout de 30 min do
// roteiro; o cron do site (30 s por rodada) NÃO roda isto — a automação é
// fase 2, ver RELATORIO-FATIA4.md §5.
//
// Antes de rodar: conferir que a Fatia 2 está aplicada (a página dedicada
// de replay e o replayUrl), que a migration 228 rodou e que o storeReplay
// está exportado (APLICAR.md §4). A primeira rodada deve ser 1 par só
// (ex.: STUDY_PARES="<heroi>:<posicao>" do relatório mais recente), para
// validar o fluxo inteiro antes de escalar.

import { describe, expect, it } from "vitest";
import { createServiceClient } from "@/lib/supabase/service";
import { openDotaFetch } from "@/lib/dota/opendota-fetch";
import { buscarPartida, pedirAnalise } from "@/lib/analise/opendota-server";
import { fetchStratzReplay } from "@/lib/dota/stratz-fetch";
import { checkReplay, coverageByPlayer, coverageFailures } from "@/lib/dota/stratz-replay";
import { storeReplay } from "@/lib/dota/stratz-replay-server";
import { waitAfter } from "@/lib/dota/stratz-replay-plan";
import { IDADE_MINIMA_MS, validarCandidatoDetalhe, validarCandidatoFeed, type CandidatoAprovado } from "@/lib/analise/study";
import {
  demandaStudy,
  guardarStudyPartida,
  listarFilaStudy,
  marcarReplayStudy,
  medianaGpmDivine,
  registrarStudy,
  removerStudyPendente,
} from "@/lib/analise/study-server";

const DIA_MS = 24 * 60 * 60_000;
/** Até onde o feed volta numa rodada (7 dias); além disso, redescobrir não compensa. */
const JANELA_FEED_MS = 7 * DIA_MS;
/** O STRATZ apaga em 30–35 dias: depois disso, nem tenta. */
const JANELA_STRATZ_MS = 35 * DIA_MS;
/** Pendente sem parse por mais de 7 dias: desiste (a partida pode ser redescoberta depois). */
const DESISTE_PENDENTE_MS = 7 * DIA_MS;
const MAX_PAGINAS_FEED = 20;
const MAX_PARES = 20;
const MAX_CANDIDATOS_PAR = 5;

interface Args {
  pares: { heroId: number; position: number }[];
}

/**
 * Os pares vêm de env (o padrão da casa para roteiros): STUDY_PARES="34:1,1:2".
 * Sem ela, usa a demanda. Pro não é curado nesta v1 (decisão pendente do
 * Pedro): STUDY_PRO=1 falha de propósito, em vez de fingir que curou.
 */
function lerArgs(): Args {
  if (process.env.STUDY_PRO === "1") {
    throw new Error("pro ainda não é curado: decisão pendente do Pedro (ver RELATORIO-FATIA4.md §6)");
  }
  const pares = (process.env.STUDY_PARES ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^\d+:[1-5]$/.test(s))
    .map((s) => {
      const [heroIdTexto = "", positionTexto = ""] = s.split(":");
      return { heroId: Number(heroIdTexto), position: Number(positionTexto) };
    });
  return { pares };
}

type LinhaFeed = Record<string, unknown>;

/** O feed, do mais novo para o mais velho, até 7 dias atrás. */
async function varrerFeed(heroId: number, agoraMs: number): Promise<number[]> {
  const ids: number[] = [];
  let cursor: number | undefined;
  for (let pagina = 0; pagina < MAX_PAGINAS_FEED; pagina++) {
    const caminho = cursor === undefined
      ? "/publicMatches?min_rank=80"
      : `/publicMatches?min_rank=80&less_than_match_id=${cursor}`;
    const res = await openDotaFetch(caminho, { timeoutMs: 7_000 });
    const linhas = (await res.json()) as LinhaFeed[];
    if (!Array.isArray(linhas) || linhas.length === 0) break;
    let maisAntigoMs = Infinity;
    let menorId = Infinity;
    for (const l of linhas) {
      const inicio = typeof l.start_time === "number" ? l.start_time : null;
      if (inicio !== null) maisAntigoMs = Math.min(maisAntigoMs, inicio * 1000);
      if (typeof l.match_id === "number") menorId = Math.min(menorId, l.match_id);
      if (
        validarCandidatoFeed(
          {
            match_id: l.match_id,
            start_time: l.start_time,
            duration: l.duration,
            lobby_type: l.lobby_type,
            game_mode: l.game_mode,
            radiant_team: l.radiant_team,
            dire_team: l.dire_team,
          },
          heroId,
          agoraMs,
        ) && typeof l.match_id === "number"
      ) {
        ids.push(l.match_id);
      }
    }
    if (maisAntigoMs < agoraMs - JANELA_FEED_MS || !Number.isFinite(menorId)) break;
    cursor = menorId;
  }
  return [...new Set(ids)];
}

/** O replay STRATZ de uma partida já guardada; devolve o nível que ela merece. */
async function buscarReplay(
  dotaMatchId: number,
  agoraIso: string,
): Promise<{ nivel: "completo" | "basico"; stratzPath: string | null; erro: string | null }> {
  const chave = process.env.STRATZ_API_KEY;
  if (!chave) return { nivel: "basico", stratzPath: null, erro: "falta a STRATZ_API_KEY no .env.local" };
  const supabase = createServiceClient();
  let corpo: unknown;
  try {
    corpo = await fetchStratzReplay(chave, dotaMatchId, 60_000);
  } catch (err) {
    return { nivel: "basico", stratzPath: null, erro: err instanceof Error ? err.message : String(err) };
  }
  const replay = checkReplay(corpo, dotaMatchId);
  if (replay.kind !== "completa") return { nivel: "basico", stratzPath: null, erro: replay.reason };
  const falhas = coverageFailures(coverageByPlayer(replay.match));
  if (falhas.length > 0) return { nivel: "basico", stratzPath: null, erro: `cobertura reprovada: ${falhas.join("; ")}` };
  const guardado = await storeReplay(supabase, dotaMatchId, replay, agoraIso);
  if (guardado.kind !== "guardada") return { nivel: "basico", stratzPath: null, erro: guardado.kind === "falhou" ? guardado.error : guardado.reason };
  return { nivel: "completo", stratzPath: guardado.file.path, erro: null };
}

interface ResumoRodada {
  par: string;
  descobertos: number;
  /** Registrados (completo ou básico) nesta rodada. */
  registrados: number;
  pendentes: number;
  rejeitados: Record<string, number>;
}

/** Descobre e cura os candidatos de um par herói+posição. */
async function curarPar(heroId: number, position: number, agoraMs: number): Promise<ResumoRodada> {
  const resumo: ResumoRodada = { par: `${heroId}:${position}`, descobertos: 0, registrados: 0, pendentes: 0, rejeitados: {} };
  const rejeitar = (motivo: string): void => {
    resumo.rejeitados[motivo] = (resumo.rejeitados[motivo] ?? 0) + 1;
  };
  const agoraIso = new Date(agoraMs).toISOString();
  const minimoGpm = await medianaGpmDivine(heroId).catch(() => null);
  const ids = await varrerFeed(heroId, agoraMs);
  resumo.descobertos = ids.length;
  const semParse: { id: number; match: Record<string, unknown>; dados: CandidatoAprovado }[] = [];
  for (const id of ids.slice(0, MAX_CANDIDATOS_PAR)) {
    const outcome = await buscarPartida(id);
    if (outcome.kind !== "partida") {
      rejeitar(outcome.kind === "falhou" ? outcome.error : "a OpenDota ainda não tem a partida");
      continue;
    }
    const match = outcome.data;
    // Sem exigir o parse aqui: o rank, a posição e o GPM já existem no detalhe antes do parse.
    const validado = validarCandidatoDetalhe(match, heroId, position, { exigirParse: false });
    if (!validado.ok) {
      rejeitar(validado.motivo);
      continue;
    }
    const dados: CandidatoAprovado = validado.dados;
    if (minimoGpm !== null && (dados.gpm ?? 0) < minimoGpm) {
      rejeitar(`gpm ${dados.gpm} abaixo da mediana Divine ${minimoGpm}`);
      continue;
    }
    if (!dados.analisada) {
      semParse.push({ id, match, dados });
      continue;
    }
    await guardarStudyPartida(id, match);
    const replay = await buscarReplay(id, agoraIso);
    await registrarStudy({
      dota_match_id: id,
      hero_id: heroId,
      position,
      funcao: dados.funcao,
      patch: dados.patch,
      nivel: replay.nivel,
      fonte: "opendota_public",
      venceu: dados.venceu,
      gpm: dados.gpm,
      duracao_s: dados.duracaoS,
      heroi_index: dados.heroiIndex,
      inicio: dados.inicio,
      stratz_path: replay.stratzPath,
      stratz_fetched_at: replay.nivel === "completo" ? agoraIso : null,
      stratz_attempts: 1,
      stratz_last_error: replay.erro,
      stratz_checked_at: agoraIso,
    });
    resumo.registrados += 1;
    // Um registrado por par por rodada basta: o Study guarda o melhor, não todos.
    break;
  }
  // Sem registrado: pedir o parse dos 2 primeiros sem parse, para a próxima rodada completar.
  if (resumo.registrados === 0) {
    for (const { id, match, dados } of semParse.slice(0, 2)) {
      const pedido = await pedirAnalise(id);
      if (pedido.kind !== "pedido_aceito") continue;
      await guardarStudyPartida(id, match);
      await registrarStudy({
        dota_match_id: id,
        hero_id: heroId,
        position,
        funcao: dados.funcao,
        patch: dados.patch,
        nivel: "pendente",
        fonte: "opendota_public",
        venceu: dados.venceu,
        gpm: dados.gpm,
        duracao_s: dados.duracaoS,
        heroi_index: dados.heroiIndex,
        inicio: dados.inicio,
        stratz_path: null,
        stratz_fetched_at: null,
      });
      resumo.pendentes += 1;
    }
  }
  return resumo;
}

/** Completa os pendentes (parse pedido) e tenta o STRATZ nos básicos. */
async function completarFila(agoraMs: number): Promise<{ completos: number; basicos: number; desistencias: number }> {
  const out = { completos: 0, basicos: 0, desistencias: 0 };
  const agoraIso = new Date(agoraMs).toISOString();
  const { pendentes, basicos } = await listarFilaStudy();
  for (const linha of pendentes) {
    const idade = agoraMs - Date.parse(linha.curado_em);
    if (idade < IDADE_MINIMA_MS) continue;
    if (idade > DESISTE_PENDENTE_MS) {
      await removerStudyPendente(Number(linha.dota_match_id));
      out.desistencias += 1;
      continue;
    }
    const outcome = await buscarPartida(Number(linha.dota_match_id));
    if (outcome.kind !== "partida") continue;
    const validado = validarCandidatoDetalhe(outcome.data, linha.hero_id, linha.position);
    if (!validado.ok) continue;
    await guardarStudyPartida(Number(linha.dota_match_id), outcome.data);
    const replay = await buscarReplay(Number(linha.dota_match_id), agoraIso);
    await marcarReplayStudy(Number(linha.dota_match_id), {
      nivel: replay.nivel,
      stratz_path: replay.stratzPath,
      stratz_fetched_at: replay.nivel === "completo" ? agoraIso : null,
      stratz_attempts: linha.stratz_attempts + 1,
      stratz_last_error: replay.erro,
      stratz_checked_at: agoraIso,
    });
    if (replay.nivel === "completo") out.completos += 1;
    else out.basicos += 1;
  }
  for (const linha of basicos) {
    const idade = agoraMs - Date.parse(linha.inicio);
    if (idade > JANELA_STRATZ_MS) {
      await marcarReplayStudy(Number(linha.dota_match_id), {
        stratz_gave_up_at: agoraIso,
        stratz_last_error: "a partida passou de 35 dias, e o STRATZ já apagou a reprodução",
      });
      out.desistencias += 1;
      continue;
    }
    const ultimo = linha.stratz_checked_at === null ? 0 : Date.parse(linha.stratz_checked_at);
    if (agoraMs - ultimo < waitAfter(linha.stratz_attempts)) continue;
    const replay = await buscarReplay(Number(linha.dota_match_id), agoraIso);
    await marcarReplayStudy(Number(linha.dota_match_id), {
      nivel: replay.nivel,
      stratz_path: replay.stratzPath,
      stratz_fetched_at: replay.nivel === "completo" ? agoraIso : linha.stratz_fetched_at,
      stratz_attempts: linha.stratz_attempts + 1,
      stratz_last_error: replay.erro,
      stratz_checked_at: agoraIso,
    });
    if (replay.nivel === "completo") out.completos += 1;
  }
  return out;
}

describe("curador Study (roteiro semanal)", () => {
  it("cura os replays da demanda, um par por vez", async () => {
    const args = lerArgs();
    const agoraMs = Date.now();
    const fila = await completarFila(agoraMs);
    console.log("fila:", fila);
    const pares = args.pares.length > 0 ? args.pares : (await demandaStudy()).slice(0, MAX_PARES);
    expect(pares.length, "nenhum par na demanda e nenhum argumento heroId:posicao").toBeGreaterThan(0);
    const resumos: ResumoRodada[] = [];
    for (const par of pares) {
      const resumo = await curarPar(par.heroId, par.position, agoraMs);
      resumos.push(resumo);
      console.log(`par ${resumo.par}: ${resumo.descobertos} descobertos, ${resumo.registrados} registrados, ${resumo.pendentes} pendentes`, resumo.rejeitados);
    }
    console.table(resumos.map((r) => ({ par: r.par, descobertos: r.descobertos, registrados: r.registrados, pendentes: r.pendentes })));
    expect(resumos.length).toBeGreaterThan(0);
  }, 30 * 60_000);
});
