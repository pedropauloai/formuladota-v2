import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import type { Json } from "@/types/database";
import { serverEnv } from "@/lib/env";
import { fetchStratzQuery } from "../stratz-fetch";
import { openDotaJson } from "../opendota-fetch";
import { fetchValvePatches } from "../hero-meta/valve-fetch";
import { finishedMatch, HIGH_MMR_CAP, HIGH_MMR_DAY, HIGH_MMR_RETENTION_DAYS, highMmrState, highMmrSummary, liveCandidates, positionsFromStratz, sampleWindow, type HighMmrMatch } from "./high-mmr";
import { getSummaries } from "./store";

const KEY = "meta_7000_opendota_v1";
// One poll every five minutes captures more of the rolling 100-match live feed.
const PERIOD_MS = 5 * 60_000;
const ROLE_RETRY = 12 * 3600;
const ROLE_BATCH = 16;

async function enrichPositions(matches: HighMmrMatch[], seconds: number, patchStart: number) {
  const apiKey = serverEnv.STRATZ_API_KEY;
  if (!apiKey) return 0;
  const candidates = matches.filter(m => m.start >= patchStart && !m.positions &&
    (!m.rolesAttempted || seconds - m.rolesAttempted >= ROLE_RETRY))
    .sort((a,b) => (a.rolesAttempted ?? 0)-(b.rolesAttempted ?? 0) || b.start-a.start).slice(0, ROLE_BATCH);
  if (!candidates.length) return 0;
  // Standard singular lookup aliased in one query; the bulk matches field requires admin.
  const query = '{' + candidates.map((m,i) => 'm'+i+': match(id:'+m.id+') { id players { heroId position } }').join(' ') + '}';
  const reply = await fetchStratzQuery(apiKey, query, 5_000, 0).catch(() => null);
  const data = (reply?.body as {data?: Record<string, unknown>} | undefined)?.data;
  if (!data) return 0; // Source timeout must not discard matches already confirmed by OpenDota.
  let enriched = 0;
  candidates.forEach((m,i) => {
    m.rolesAttempted = seconds;
    const roles = positionsFromStratz(data['m'+i],m);
    if (roles) { m.positions = roles; enriched++; }
  });
  return enriched;
}
const EMPTY = {pending: [], matches: []};
const age = (at: string | null | undefined) => at ? Date.parse(at) : 0;

async function patchAt(now: Date) {
  const summaries = await getSummaries(["imm"]);
  const stored = summaries.get("imm")?.summary.patches ?? [];
  const patches = stored.length ? stored : await fetchValvePatches().catch(()=>[]);
  return patches.filter(p => Date.parse(p.startedAt)<=now.getTime()).sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt))[0];
}

export async function refreshHighMmr(now = new Date()) {
  const db = createServiceClient().from("dota_meta_cache");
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
  const old = highMmrState.safeParse(row?.data);
  const previous = old.success ? old.data : EMPTY;
  try {
    const [raw, patch] = await Promise.all([openDotaJson<unknown>("/live", {timeoutMs: 7_000}), patchAt(now)]);
    const complete = new Map(previous.matches.filter(m => m.start >= seconds - HIGH_MMR_RETENTION_DAYS * HIGH_MMR_DAY).map(m => [m.id,m]));
    const queue = new Map(previous.pending.filter(p => seconds-p.seen < 8*3600 && !complete.has(p.id)).map(p => [p.id,p]));
    for (const p of liveCandidates(raw, seconds)) if (!complete.has(p.id) && !queue.has(p.id)) queue.set(p.id,p);
    // A primeira rodada também consegue aproveitar partidas recém-encerradas ainda no feed.
    const nowEligible = [...queue.values()].filter(p => (seconds-p.seen >= 30*60 || !age(row?.refreshed_at)) && (!p.attempted || seconds-p.attempted >= 30*60));
    const batch = nowEligible.sort((a,b) => (a.attempted ?? 0)-(b.attempted ?? 0) || a.seen-b.seen).slice(0, age(row?.refreshed_at) ? 6 : 12);
    const details = await Promise.allSettled(batch.map(async p => {
      const data = await openDotaJson<unknown>(`/matches/${p.id}`, {timeoutMs: 7_000});
      return finishedMatch(data,p,seconds);
    }));
    // Se o placar ainda não foi indexado, manda o ID para o fim da fila sem perder a primeira observação.
    batch.forEach((p,i) => {
      const d = details[i];
      queue.delete(p.id);
      if (d?.status === "fulfilled" && d.value) complete.set(p.id,d.value);
      else queue.set(p.id,{...p,attempted:seconds});
    });
    const matches = [...complete.values()].sort((a,b)=>b.start-a.start).slice(0,HIGH_MMR_CAP);
    const patchStart = patch ? Date.parse(patch.startedAt)/1000 : seconds;
    const enriched = patch ? await enrichPositions(matches, seconds, patchStart) : 0;
    const summary = patch ? {patch: patch.name, ...sampleWindow(matches, seconds, patchStart)} : null;
    const data = {pending: [...queue.values()].slice(-250), matches, ...(summary ? { summary } : {})};
    const write = await db.update({data: data as unknown as Json, refreshed_at: stamp, last_error: null}).eq("key",KEY).eq("last_attempt_at",stamp);
    if (write.error) throw write.error;
    return {partidas: data.matches.length, fila: data.pending.length, posicoes: enriched, aceitas: details.filter(d => d.status==="fulfilled" && d.value).length};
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
  // Compatibilidade na primeira execução após publicar, antes de o cron gravar o resumo.
  const previous = await db.select("data").eq("key",KEY).maybeSingle();
  if (previous.error) throw previous.error;
  const parsed = highMmrState.safeParse(previous.data?.data);
  return {at,patch:patch.name,...sampleWindow(parsed.success ? parsed.data.matches : [], seconds, Date.parse(patch.startedAt)/1000)};
}
