import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { serverEnv } from "@/lib/env";
import { fetchStratzQuery } from "../stratz-fetch";
import { highMmrBuildQuery, parseVerifiedBuild } from "./high-mmr-build-data";

const RETRY_SECONDS = 4 * 3600;
const DETAILS_WINDOW_SECONDS = 30 * 86400;
const BATCH = 4;
const DETAIL_VERSION = 2;

/** Carga pequena e independente da coleta: uma consulta por cinco minutos; nunca na visita. */
export async function refreshHighMmrBuilds(now = new Date(), preferred?: string[]) {
  const token = serverEnv.STRATZ_API_KEY;
  if (!token || (!preferred && now.getUTCMinutes() % 5 !== 0)) return "aguardando" as const;
  const seconds = Math.floor(now.getTime()/1000);
  const db = createServiceClient().from("dota_meta_7000_matches");
  const q = db.select("match_id")
    .lt("build_detail_version",DETAIL_VERSION).not("positions","is",null)
    .gte("start_epoch",seconds-DETAILS_WINDOW_SECONDS).lte("start_epoch",seconds)
    .or("build_attempted.is.null,build_attempted.lte."+(seconds-RETRY_SECONDS))
    .order("build_attempted",{ascending:true,nullsFirst:true})
    .order("start_epoch",{ascending:false}).limit(BATCH);
  const candidates = await (preferred?.length ? q.in("match_id",preferred) : q);
  if (candidates.error) throw new Error(candidates.error.message);
  const ids = (candidates.data ?? []).map(m=>m.match_id);
  if (!ids.length) return "aguardando" as const;
  const claimed = await db.update({build_attempted:seconds}).in("match_id",ids)
    .lt("build_detail_version",DETAIL_VERSION).or("build_attempted.is.null,build_attempted.lte."+(seconds-RETRY_SECONDS))
    .select("match_id,picks,positions,build_details");
  if (claimed.error) throw new Error(claimed.error.message);
  if (!claimed.data?.length) return "aguardando" as const;
  const reply = await fetchStratzQuery(token,highMmrBuildQuery(claimed.data.map(m=>m.match_id)),6500,0);
  const body = reply.body as {data?: Record<string,unknown>} | null;
  let saved = 0;
  for (const [i,m] of claimed.data.entries()) {
    if (!m.positions) continue;
    const details = parseVerifiedBuild(m.match_id,m.picks,m.positions,body?.data?.["m"+i]);
    if (!Object.keys(details).length) continue;
    const previous = m.build_details && typeof m.build_details === "object" && !Array.isArray(m.build_details)
      ? m.build_details : {};
    const write = await db.update({build_details:{...previous,...details},build_detail_version:DETAIL_VERSION})
      .eq("match_id",m.match_id).eq("build_attempted",seconds);
    if (write.error) throw new Error(write.error.message);
    saved += 1;
  }
  return {saved};
}
