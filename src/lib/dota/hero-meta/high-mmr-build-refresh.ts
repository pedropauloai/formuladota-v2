import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { serverEnv } from "@/lib/env";
import { fetchStratzQuery } from "../stratz-fetch";
import { highMmrBuildQuery, parseVerifiedBuild } from "./high-mmr-build-data";

const RETRY_SECONDS = 4 * 3600;
const DETAILS_WINDOW_SECONDS = 30 * 86400;
const BATCH = 4;

/** Carga pequena e independente da coleta: uma consulta por cinco minutos; nunca na visita. */
export async function refreshHighMmrBuilds(now = new Date(), preferred?: string[]) {
  const token = serverEnv.STRATZ_API_KEY;
  if (!token || (!preferred && now.getUTCMinutes() % 5 !== 0)) return "aguardando" as const;
  const seconds = Math.floor(now.getTime()/1000);
  const db = createServiceClient().from("dota_meta_7000_matches");
  const eligible = (q: ReturnType<typeof db.select>) => q
    .is("build_details",null).not("positions","is",null)
    .gte("start_epoch",seconds-DETAILS_WINDOW_SECONDS).lte("start_epoch",seconds)
    .or("build_attempted.is.null,build_attempted.lte."+(seconds-RETRY_SECONDS));
  const q = eligible(db.select("match_id")).order("build_attempted",{ascending:true,nullsFirst:true})
    .order("start_epoch",{ascending:false}).limit(BATCH);
  const candidates = await (preferred?.length ? q.in("match_id",preferred) : q);
  if (candidates.error) throw new Error(candidates.error.message);
  const ids = (candidates.data ?? []).map(m=>m.match_id);
  if (!ids.length) return "aguardando" as const;
  const claimed = await db.update({build_attempted:seconds}).in("match_id",ids)
    .is("build_details",null).or("build_attempted.is.null,build_attempted.lte."+(seconds-RETRY_SECONDS))
    .select("match_id,picks,positions");
  if (claimed.error) throw new Error(claimed.error.message);
  if (!claimed.data?.length) return "aguardando" as const;
  const reply = await fetchStratzQuery(token,highMmrBuildQuery(claimed.data.map(m=>m.match_id)),6500,0);
  const body = reply.body as {data?: Record<string,unknown>} | null;
  let saved = 0;
  for (const [i,m] of claimed.data.entries()) {
    if (!m.positions) continue;
    const details = parseVerifiedBuild(m.match_id,m.picks,m.positions,body?.data?.["m"+i]);
    if (!Object.keys(details).length) continue;
    const write = await db.update({build_details:details}).eq("match_id",m.match_id).eq("build_attempted",seconds);
    if (write.error) throw new Error(write.error.message);
    saved += 1;
  }
  return {saved};
}
