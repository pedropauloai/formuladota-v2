// As idas à OpenDota da importação das ranked e do relatório, sempre por openDotaFetch (com a chave: sem ela, o IP
// compartilhado da Cloudflare leva 429). Falha da OpenDota vira resultado (tenta de novo depois); nada aqui grava.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { completeMatch, type CacheOutcome } from "@/lib/dota/party-match-cache";
import { isOpenDotaPending, openDotaFetch } from "@/lib/dota/opendota-fetch";
import { readCache, writeCache } from "@/lib/dota/hero-meta/store";
import { ANALISE } from "./config";
import { BRACKET_DIVINO, BRACKET_IMORTAL, escolherBenchmark, lerBenchmarks, type BenchmarkAltoNivel } from "./benchmark-immortal";
import { lerLista, listaPath, type RankedDaLista } from "./lista";
import { lerMedianas } from "./medianas";
import type { StatMediana } from "./relatorio/tipos";

// Até 3 tentativas por ida (429 e 5xx) com 7 s cada: as idas da rodada correm juntas e cabem nos 30 s do cron.
const TEMPO_MS = 7_000;

const mensagem = (err: unknown): string => (err instanceof Error ? err.message : String(err)).slice(0, 300);

export async function buscarLista(accountId: number, opts: { limite?: number } = {}): Promise<{ ok: true; lista: RankedDaLista[] } | { ok: false; erro: string }> {
  try {
    const res = await openDotaFetch(listaPath(accountId, opts), { timeoutMs: TEMPO_MS });
    return { ok: true, lista: lerLista(await res.json()) };
  } catch (err) {
    return { ok: false, erro: mensagem(err) };
  }
}

/** A partida inteira; "ainda_nao" enquanto a OpenDota não tem os 10 jogadores. */
export async function buscarPartida(dotaMatchId: number): Promise<CacheOutcome> {
  try {
    const res = await openDotaFetch(`/matches/${dotaMatchId}`, { timeoutMs: TEMPO_MS });
    const match = completeMatch(await res.json(), dotaMatchId);
    return match ? { kind: "partida", data: match } : { kind: "ainda_nao" };
  } catch (err) {
    if (isOpenDotaPending(err)) return { kind: "ainda_nao" };
    return { kind: "falhou", error: mensagem(err) };
  }
}

/** Pede a análise do replay (a OpenDota roda uma vez por pedido). */
export async function pedirAnalise(dotaMatchId: number): Promise<CacheOutcome> {
  try {
    await openDotaFetch(`/request/${dotaMatchId}`, { method: "POST", timeoutMs: TEMPO_MS });
    return { kind: "pedido_aceito" };
  } catch (err) {
    return { kind: "falhou", error: mensagem(err) };
  }
}

const chaveDaMediana = (heroiId: number) => `od_benchmarks_${heroiId}_v1`;

/** As medianas do herói, guardadas 7 dias em dota_meta_cache; sem elas (OpenDota fora), null e o relatório segue. */
export async function medianasDoHeroi(heroiId: number, now = new Date()): Promise<Partial<Record<StatMediana, number>> | null> {
  const supabase = createServiceClient();
  const chave = chaveDaMediana(heroiId);
  try {
    const guardada = (await readCache(supabase, [chave])).get(chave);
    if (guardada && now.getTime() - Date.parse(guardada.at) < ANALISE.medianaMs) return lerMedianas(guardada.data);
    const res = await openDotaFetch(`/benchmarks?hero_id=${heroiId}`, { timeoutMs: TEMPO_MS });
    const raw: unknown = await res.json();
    if (lerMedianas(raw)) await writeCache(supabase, chave, raw, now);
    return lerMedianas(raw) ?? (guardada ? lerMedianas(guardada.data) : null);
  } catch (err) {
    console.error("[minhas-partidas] mediana do herói:", heroiId, mensagem(err));
    return null;
  }
}

const chaveDoBenchmarkAltoNivel = (heroiId: number) => `od_benchmarks_${heroiId}_b7_v1`;

/** O guardado no cache é um BenchmarkAltoNivel? (validação mínima, sem zod aqui). */
function lerBenchmarkGuardado(data: unknown, heroiId: number, funcao: "core" | "suporte"): BenchmarkAltoNivel | null {
  const r = (data as { heroiId?: unknown; bracket?: unknown; rotulo?: unknown; stats?: unknown } | null);
  if (!r || typeof r !== "object" || r.heroiId !== heroiId) return null;
  if (r.bracket !== 7 && r.bracket !== 8) return null;
  if (r.rotulo !== "Divine" && r.rotulo !== "Immortal") return null;
  const stats = r.stats;
  if (!stats || typeof stats !== "object") return null;
  const ok = Object.values(stats as Record<string, unknown>).some(
    (s) => !!s && typeof s === "object" && typeof (s as { mediana?: unknown }).mediana === "number",
  );
  if (!ok) return null;
  return { heroiId, funcao, bracket: r.bracket, rotulo: r.rotulo, stats: stats as BenchmarkAltoNivel["stats"] };
}

/**
 * O benchmark de faixa alta do herói: tenta Immortal (bracket 8, hoje vazio
 * na OpenDota) e cai para Divine (bracket 7), sempre rotulado de onde veio.
 * Guardado 7 dias em dota_meta_cache; sem ele (OpenDota fora ou sem dados),
 * null e o relatório segue sem comparativo. Não usa `role` (não verificado).
 */
export async function benchmarkAltoNivel(heroiId: number, funcao: "core" | "suporte", now = new Date()): Promise<BenchmarkAltoNivel | null> {
  const supabase = createServiceClient();
  const chave = chaveDoBenchmarkAltoNivel(heroiId);
  try {
    const guardada = (await readCache(supabase, [chave])).get(chave);
    if (guardada && now.getTime() - Date.parse(guardada.at) < ANALISE.medianaMs) {
      const lido = lerBenchmarkGuardado(guardada.data, heroiId, funcao);
      if (lido) return lido;
    }
    const [oito, sete] = await Promise.all([
      openDotaFetch(`/benchmarks?hero_id=${heroiId}&bracket=${BRACKET_IMORTAL}`, { timeoutMs: TEMPO_MS })
        .then((res) => res.json())
        .then(lerBenchmarks)
        .catch(() => null),
      openDotaFetch(`/benchmarks?hero_id=${heroiId}&bracket=${BRACKET_DIVINO}`, { timeoutMs: TEMPO_MS })
        .then((res) => res.json())
        .then(lerBenchmarks)
        .catch(() => null),
    ]);
    const escolhido = escolherBenchmark([
      { bracket: BRACKET_IMORTAL, dados: oito },
      { bracket: BRACKET_DIVINO, dados: sete },
    ]);
    if (!escolhido || (escolhido.bracket !== 7 && escolhido.bracket !== 8)) return null;
    const out: BenchmarkAltoNivel = {
      heroiId,
      funcao,
      bracket: escolhido.bracket,
      rotulo: escolhido.rotulo === "Immortal" ? "Immortal" : "Divine",
      stats: escolhido.dados,
    };
    await writeCache(supabase, chave, out, now);
    return out;
  } catch (err) {
    console.error("[minhas-partidas] benchmark de faixa alta:", heroiId, mensagem(err));
    return null;
  }
}
