import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { getHighMmr } from "../meta/high-mmr-server";
import { highMmrHistory, type HistoryMatch } from "./high-mmr-build-data";

export type { HighMmrGuideMatch } from "./high-mmr-build-data";
export interface HighMmrGuide {
  patch: string;
  position: number;
  counts: number[];
  matches: HistoryMatch[];
  example: HistoryMatch | null;
  detailed: number;
  page: number;
  pages: number;
  verifiedCount: number;
  updatedAt: string | null;
}

export async function loadHighMmrGuide(heroId: number, requestedPosition?: number | null, requestedPage = 1): Promise<HighMmrGuide> {
  const summary = await getHighMmr();
  const counts = Array.from({length:5}, (_,i)=>summary.byPosition?.[i]?.find(h=>h.id===heroId)?.picks ?? 0);
  const best = counts.indexOf(Math.max(...counts))+1;
  const position = typeof requestedPosition === "number" && Number.isInteger(requestedPosition) &&
    requestedPosition >= 1 && requestedPosition <= 5 ? requestedPosition : best;
  const base = {patch:summary.patch ?? "",position,counts,verifiedCount:counts[position-1] ?? 0,updatedAt:summary.at};
  const {data,error} = await createServiceClient().rpc("dota_meta_7000_hero_history",{
    p_hero:heroId,p_position:position,p_start:summary.start,p_now:Math.floor(Date.now()/1000),p_page:requestedPage,
  });
  if (error) throw error;
  const {total,...history} = highMmrHistory.parse(data);
  counts[position-1] = total;
  return {...base,...history,verifiedCount:total};
}
