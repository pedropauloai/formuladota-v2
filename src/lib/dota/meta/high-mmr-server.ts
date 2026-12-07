import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import type { Json } from "@/types/database";
import { openDotaJson } from "../opendota-fetch";
import { fetchValvePatches } from "../hero-meta/valve-fetch";
import { finishedMatch, HIGH_MMR_CAP, HIGH_MMR_DAY, highMmrState, liveCandidates, sampleWindow } from "./high-mmr";
import { getSummaries } from "./store";

const KEY = "meta_7000_opendota_v1";
const PERIOD_MS = 10 * 60_000;
const EMPTY = {pending: [], matches: []};
const age = (at: string | null | undefined) => at ? Date.parse(at) : 0;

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
    const raw = await openDotaJson<unknown>("/live", {timeoutMs: 7_000});
    const complete = new Map(previous.matches.filter(m => m.start >= seconds - 8 * HIGH_MMR_DAY).map(m => [m.id,m]));
    const queue = new Map(previous.pending.filter(p => seconds-p.seen < 8*3600 && !complete.has(p.id)).map(p => [p.id,p]));
    for (const p of liveCandidates(raw, seconds)) if (!complete.has(p.id) && !queue.has(p.id)) queue.set(p.id,p);
    // A primeira rodada também consegue aproveitar partidas recém-encerradas ainda no feed.
    const nowEligible = [...queue.values()].filter(p => (seconds-p.seen >= 30*60 || !age(row?.refreshed_at)) && (!p.attempted || seconds-p.attempted >= 30*60));
    const batch = nowEligible.sort((a,b) => (a.attempted ?? 0)-(b.attempted ?? 0) || a.seen-b.seen).slice(0, age(row?.refreshed_at) ? 4 : 12);
    const details = await Promise.allSettled(batch.map(async p => {
      const data = await openDotaJson<unknown>(`/matches/${p.id}`, {timeoutMs: 7_000});
      return finishedMatch(data,p,seconds);
    }));
    // Se o placar ainda não foi indexado, manda o ID para o fim da fila sem perder a primeira observação.
    for (let i=0;i<batch.length;i++) {
      const d=details[i], p=batch[i];
      queue.delete(p.id);
      if (d.status === "fulfilled" && d.value) complete.set(p.id,d.value);
      else queue.set(p.id,{...p,attempted:seconds});
    }
    const data = {pending: [...queue.values()].slice(-250), matches: [...complete.values()].sort((a,b)=>b.start-a.start).slice(0,HIGH_MMR_CAP)};
    const write = await db.update({data: data as unknown as Json, refreshed_at: stamp, last_error: null}).eq("key",KEY).eq("last_attempt_at",stamp);
    if (write.error) throw write.error;
    return {partidas: data.matches.length, fila: data.pending.length, aceitas: details.filter(d => d.status==="fulfilled" && d.value).length};
  } catch (err) {
    await db.update({last_error: "A coleta pública não terminou; mantida a última amostra válida."}).eq("key",KEY).eq("last_attempt_at",stamp);
    throw err;
  }
}

export async function getHighMmr(now = new Date()) {
  const seconds = Math.floor(now.getTime()/1000);
  const [row, summaries] = await Promise.all([
    createServiceClient().from("dota_meta_cache").select("data,refreshed_at").eq("key",KEY).maybeSingle(),
    getSummaries(["imm"]),
  ]);
  if (row.error) throw row.error;
  const parsed = highMmrState.safeParse(row.data?.data);
  const storedPatches = summaries.get("imm")?.summary.patches ?? [];
  const patches = storedPatches.length ? storedPatches : await fetchValvePatches().catch(()=>[]);
  const patch = patches.filter(p => Date.parse(p.startedAt)<=now.getTime()).sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt))[0];
  return {
    at: age(row.data?.refreshed_at) > 0 ? row.data?.refreshed_at ?? null : null,
    patch: patch?.name ?? null,
    ...(patch ? sampleWindow(parsed.success ? parsed.data.matches : [], seconds, Date.parse(patch.startedAt)/1000) : {total:0, rows:[], start:seconds}),
  };
}
