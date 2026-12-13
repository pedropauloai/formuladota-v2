import "server-only";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/service";
import type { Json } from "@/types/database";
import { serverEnv } from "@/lib/env";
import { fetchStratzQuery } from "../stratz-fetch";
import { openDotaJson } from "../opendota-fetch";
import { fetchValvePatches } from "../hero-meta/valve-fetch";
import { finishedMatch, highMmrMatch, highMmrPending, highMmrState, highMmrSummary, scanLive, positionsFromStratz, sampleWindow } from "./high-mmr";
import { getSummaries } from "./store";
import { countDiscovery, settleDetails } from "./high-mmr-telemetry";

const KEY = "meta_7000_opendota_archive_v1";
const LEGACY_KEY = "meta_7000_opendota_v1";
const queueSchema = z.array(highMmrPending).max(250);
const stateSchema = z.object({pending: queueSchema, legacyAt: z.string().nullable().optional()});
type Service = ReturnType<typeof createServiceClient>;
// One poll every five minutes captures more of the rolling 100-match live feed.
const PERIOD_MS = 5 * 60_000;
const ROLE_RETRY = 12 * 3600;
const ROLE_BATCH = 16;

async function enrichPositions(db: Service, seconds: number, patchStart: number) {
  const apiKey = serverEnv.STRATZ_API_KEY;
  if (!apiKey) return { consultadas: 0, ausentes: 0, confirmadas: 0, estado: "sem_chave" };
  const result = await db.from("dota_meta_7000_matches")
    .select("match_id,start_epoch,lobby_mmr,picks")
    .is("positions", null).gte("start_epoch", patchStart).lte("start_epoch", seconds)
    .or(`roles_attempted.is.null,roles_attempted.lte.${seconds - ROLE_RETRY}`)
    .order("roles_attempted", {ascending:true, nullsFirst:true}).order("start_epoch", {ascending:false}).limit(ROLE_BATCH);
  if (result.error) throw result.error;
  const candidates = (result.data ?? []).flatMap(r => {
    const m = highMmrMatch.safeParse({id:r.match_id, start:r.start_epoch, mmr:r.lobby_mmr, picks:r.picks});
    return m.success ? [m.data] : [];
  });
  if (!candidates.length) return { consultadas: 0, ausentes: 0, confirmadas: 0, estado: "sem_pendencias" };
  const query = '{' + candidates.map((m,i) => 'm'+i+': match(id:'+m.id+') { id players { heroId position } }').join(' ') + '}';
  const reply = await fetchStratzQuery(apiKey, query, 5_000, 0).catch(() => null);
  const data = (reply?.body as {data?: Record<string, unknown>} | undefined)?.data;
  // Uma falha do STRATZ não impede arquivar as partidas já confirmadas.
  if (!data) return { consultadas: candidates.length, ausentes: 0, confirmadas: 0, estado: "sem_resposta_valida" };
  const updates = candidates.map((m,i) => ({id:m.id, attempted:seconds, positions:positionsFromStratz(data['m'+i],m) ?? null}));
  const write = await db.rpc("dota_meta_7000_set_roles", {p_updates:updates});
  if (write.error) throw write.error;
  const confirmadas = updates.filter(m=>m.positions).length;
  return { consultadas: candidates.length, ausentes: candidates.length - confirmadas, confirmadas, estado: "ok" };
}
const EMPTY = {pending: [] as z.infer<typeof queueSchema>, legacyAt: null};
const age = (at: string | null | undefined) => at ? Date.parse(at) : 0;

async function patchAt(now: Date) {
  const summaries = await getSummaries(["imm"]);
  const stored = summaries.get("imm")?.summary.patches ?? [];
  const patches = stored.length ? stored : await fetchValvePatches().catch(()=>[]);
  return patches.filter(p => Date.parse(p.startedAt)<=now.getTime()).sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt))[0];
}

export async function refreshHighMmr(now = new Date()) {
  const service = createServiceClient();
  const db = service.from("dota_meta_cache");
  const {data: row, error} = await db.select("data,refreshed_at,last_attempt_at").eq("key", KEY).maybeSingle();
  if (error) throw error;
  const time = now.getTime();
  const stamp = now.toISOString();
  if (time - age(row?.refreshed_at) < PERIOD_MS || time - age(row?.last_attempt_at) < PERIOD_MS) return "aguardando";
  const claim = row
    ? (row.last_attempt_at
      ? db.update({last_attempt_at: stamp}).eq("key", KEY).eq("last_attempt_at", row.last_attempt_at)
      : db.update({last_attempt_at: stamp}).eq("key", KEY).is("last_attempt_at", null)).select("key")
    : db.upsert({key: KEY, data: EMPTY, refreshed_at: new Date(0).toISOString(), last_attempt_at: stamp}, {onConflict: "key", ignoreDuplicates: true}).select("key");
  const acquired = await claim;
  if (acquired.error) throw acquired.error;
  if (!acquired.data?.length) return "aguardando";
  const seconds = Math.floor(time / 1000);
  const previous = stateSchema.safeParse(row?.data).data ?? EMPTY;
  try {
    const [raw, patch, imported, prior] = await Promise.all([
      openDotaJson<unknown>("/live", {timeoutMs: 7_000}), patchAt(now),
      service.rpc("dota_meta_7000_import", {p_after: previous.legacyAt ?? null}),
      !age(row?.refreshed_at) ? db.select("pending:data->pending").eq("key", LEGACY_KEY).maybeSingle() : null,
    ]);
    if (imported.error) throw imported.error;
    if (prior?.error) throw prior.error;
    const pending = queueSchema.safeParse(prior?.data?.pending).data ?? [];
    const previousQueue = [...pending, ...previous.pending];
    const queue = new Map(previousQueue.filter(p => seconds-p.seen < 8*3600).map(p => [p.id,p]));
    const expired = new Set(previousQueue.filter(p => !queue.has(p.id)).map(p => p.id)).size;
    const { candidates: live, rejeitadas } = scanLive(raw, seconds);
    const queuedBefore = new Set(queue.keys());
    for (const p of live) if (!queue.has(p.id)) queue.set(p.id,p);
    const archive = service.from("dota_meta_7000_matches");
    const archived = new Set<string>();
    if (queue.size) {
      const found = await archive.select("match_id").in("match_id", [...queue.keys()]);
      if (found.error) throw found.error;
      for (const m of found.data ?? []) {
        archived.add(m.match_id);
        queue.delete(m.match_id);
      }
    }
    const discovery = countDiscovery(live, queuedBefore, archived);
    // A primeira rodada também consegue aproveitar partidas recém-encerradas ainda no feed.
    const nowEligible = [...queue.values()].filter(p => (seconds-p.seen >= 30*60 || !age(row?.refreshed_at)) && (!p.attempted || seconds-p.attempted >= 30*60));
    const batch = nowEligible.sort((a,b) => (a.attempted ?? 0)-(b.attempted ?? 0) || a.seen-b.seen).slice(0, age(row?.refreshed_at) ? 6 : 12);
    const { complete, diagnostics } = await settleDetails(queue, batch, seconds, async p => {
      const data = await openDotaJson<unknown>(`/matches/${p.id}`, {timeoutMs: 7_000});
      return finishedMatch(data,p,seconds);
    });
    if (complete.length) {
      const inserted = await archive.upsert(complete.map(m => ({match_id:m.id, start_epoch:m.start, lobby_mmr:m.mmr, picks:m.picks})), {
        onConflict:"match_id", ignoreDuplicates:true,
      });
      if (inserted.error) throw inserted.error;
    }
    const patchStart = patch ? Math.floor(Date.parse(patch.startedAt)/1000) : seconds;
    const enriched = patch ? await enrichPositions(service, seconds, patchStart) : { consultadas: 0, ausentes: 0, confirmadas: 0, estado: "sem_patch" };
    const rollup = patch ? await service.rpc("dota_meta_7000_summary",{p_from:patchStart, p_until:seconds}) : null;
    if (rollup?.error) throw rollup.error;
    const summary = patch && rollup?.data && typeof rollup.data === "object" ?
      highMmrSummary.parse({...rollup.data, patch:patch.name}) : null;
    const data = {pending: [...queue.values()].slice(-250), legacyAt:imported.data, ...(summary ? {summary} : {})};
    const write = await db.update({data: data as unknown as Json, refreshed_at: stamp, last_error: null}).eq("key",KEY).eq("last_attempt_at",stamp);
    if (write.error) throw write.error;
    // Só contagens na resposta interna do cron. Não muda os alertas nem grava novos dados.
    return {
      partidas: summary?.total ?? 0, fila: data.pending.length, posicoes: enriched.confirmadas, aceitas: complete.length,
      diagnostico: {
        feed: Array.isArray(raw) ? raw.length : 0, elegiveis: live.length, descoberta: {...discovery, rejeitadas},
        prontas_para_consulta: nowEligible.length,
        fila_expiradas: expired, fila_descartadas_por_limite: queue.size - data.pending.length,
        detalhes: diagnostics, funcoes: enriched,
      },
    };
  } catch (err) {
    await db.update({last_error: "A coleta pública não terminou; mantida a última amostra válida."}).eq("key",KEY).eq("last_attempt_at",stamp);
    throw err;
  }
}

export async function getHighMmr(now = new Date()) {
  const seconds = Math.floor(now.getTime()/1000);
  const db = createServiceClient().from("dota_meta_cache");
  const [row, patch] = await Promise.all([
    db.select("summary:data->summary,refreshed_at").eq("key",KEY).maybeSingle(),
    patchAt(now),
  ]);
  if (row.error) throw row.error;
  const at = age(row.data?.refreshed_at) > 0 ? row.data?.refreshed_at ?? null : null;
  const empty = {at, patch: patch?.name ?? null, total:0, rows:[], withPositions:0, byPosition:[], start:seconds, mmrMin:null, mmrMax:null};
  if (!patch) return empty;
  const saved = highMmrSummary.safeParse(row.data?.summary);
  if (saved.success && saved.data.patch === patch.name) return {at,...saved.data};
  if (saved.success) return empty; // Um patch novo nunca herda o resumo anterior.
  // Antes da primeira rodada do Worker novo, mantém a leitura do cache que já está no ar.
  const legacy = await db.select("summary:data->summary,refreshed_at").eq("key",LEGACY_KEY).maybeSingle();
  if (legacy.error) throw legacy.error;
  const legacyAt = legacy.data?.refreshed_at ?? at;
  const legacySummary = highMmrSummary.safeParse(legacy.data?.summary);
  if (legacySummary.success) return legacySummary.data.patch === patch.name ? {at:legacyAt,...legacySummary.data} : empty;
  const previous = await db.select("data").eq("key",LEGACY_KEY).maybeSingle();
  if (previous.error) throw previous.error;
  const parsed = highMmrState.safeParse(previous.data?.data);
  return {at:legacyAt,patch:patch.name,...sampleWindow(parsed.success ? parsed.data.matches : [], seconds, Math.floor(Date.parse(patch.startedAt)/1000))};
}
