import "server-only";
import { unstable_cache } from "next/cache";
import { summarizeObservedBuild } from "./observed-build";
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
  metaBuild?: ReturnType<typeof summarizeObservedBuild> | null;
  detailed: number;
  page: number;
  pages: number;
  verifiedCount: number;
  updatedAt: string | null;
}

// A mesma fonte do histórico, num limite fixo de trabalho. A primeira página
// vem à parte para atualizar o histórico independentemente do cache da build.
const metaBuild = unstable_cache(async (heroId:number, position:number, patchStart:number) => {
  const db=createServiceClient();
  const now=Math.floor(Date.now()/1000);
  const page=async (n:number)=>{
    const {data,error}=await db.rpc("dota_meta_7000_hero_history",{
      p_hero:heroId,p_position:position,p_start:patchStart,p_now:now,p_page:n,
    });
    if(error)throw error;
    return highMmrHistory.parse(data);
  };
  const first=await page(1);
  const other=await Promise.all(Array.from({length:Math.min(first.pages,5)-1},(_,i)=>page(i+2)));
  return summarizeObservedBuild(heroId,[...first.matches,...other.flatMap(p=>p.matches)].slice(0,100));
},["meta-7000-observed-build-v1"],{revalidate:900});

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
  const observed = total ? await metaBuild(heroId,position,summary.start).catch(()=>{
    console.warn("[meta] build observada indisponível");
    return null;
  }) : null;
  return {...base,...history,verifiedCount:total,metaBuild:observed};
}
