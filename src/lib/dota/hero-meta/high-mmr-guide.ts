import "server-only";
import { unstable_cache } from "next/cache";
import { summarizeObservedBuild } from "./observed-build";
import { createServiceClient } from "@/lib/supabase/service";
import { getHighMmr } from "../meta/high-mmr-server";
import { highMmrHistory, type HistoryMatch } from "./high-mmr-build-data";
import { alternateTalentRole, suggestTalents, type TalentRecommendation } from "./suggested-talents";

export type { HighMmrGuideMatch } from "./high-mmr-build-data";
export interface HighMmrGuide {
  patch: string;
  position: number;
  counts: number[];
  matches: HistoryMatch[];
  example: HistoryMatch | null;
  metaBuild?: ReturnType<typeof summarizeObservedBuild> | null;
  talents: TalentRecommendation[];
  detailed: number;
  page: number;
  pages: number;
  verifiedCount: number;
  winsInRole: number | null;
  updatedAt: string | null;
}

export async function loadHighMmrGuide(heroId: number, requestedPosition?: number | null, requestedPage = 1): Promise<HighMmrGuide> {
  const summary = await getHighMmr();
  const counts = Array.from({length:5}, (_,i)=>summary.byPosition?.[i]?.find(h=>h.id===heroId)?.picks ?? 0);
  const best = counts.indexOf(Math.max(...counts))+1;
  const position = typeof requestedPosition === "number" && Number.isInteger(requestedPosition) &&
    requestedPosition >= 1 && requestedPosition <= 5 ? requestedPosition : best;
  const base = {patch:summary.patch ?? "",position,counts,verifiedCount:counts[position-1] ?? 0,updatedAt:summary.at};
  const db = createServiceClient();
  const now = Math.floor(Date.now()/1000);
  // A lista continua fresca. Só compartilha a Promise com o cálculo da build dentro deste request.
  const reads = new Map<number, Promise<ReturnType<typeof highMmrHistory.parse>>>();
  const readPage = (page: number) => {
    const previous = reads.get(page);
    if (previous) return previous;
    const read = async () => {
      const {data,error} = await db.rpc("dota_meta_7000_hero_history",{
        p_hero:heroId,p_position:position,p_start:summary.start,p_now:now,p_page:page,
      });
      if (error) throw error;
      return highMmrHistory.parse(data);
    };
    const pending = read();
    reads.set(page,pending);
    return pending;
  };
  const {total,...history} = await readPage(requestedPage);
  counts[position-1] = total;
  const observed = total ? await unstable_cache(async () => {
    const first = await readPage(1);
    const other = await Promise.all(Array.from({length:Math.min(first.pages,5)-1},(_,i)=>readPage(i+2)));
    return summarizeObservedBuild(heroId,[...first.matches,...other.flatMap(p=>p.matches)].slice(0,100));
  }, ["meta-7000-observed-build-v5",String(heroId),String(position),String(summary.start)], {revalidate:900})().catch(()=>{
    console.warn("[meta] build observada indisponível");
    return null;
  }) : null;
  const roleTalents=observed?.firstTalents??[];
  const alternate=alternateTalentRole(heroId,position,counts,roleTalents);
  // Só consulta outra função se faltar um nível, com uma página de partidas
  // 7k+ do mesmo patch e cache compartilhado entre as fichas do herói.
  const fallback=alternate===null ? [] : await unstable_cache(async ()=>{
    const {data,error}=await db.rpc("dota_meta_7000_hero_history",{
      p_hero:heroId,p_position:alternate,p_start:summary.start,p_now:now,p_page:1,
    });
    if(error) throw error;
    return summarizeObservedBuild(heroId,highMmrHistory.parse(data).matches).firstTalents;
  },["meta-7000-alternate-talents-v1",String(heroId),String(alternate),String(summary.start)],{revalidate:900})().catch(()=>[]);
  const talents=suggestTalents(heroId,position,roleTalents,fallback,observed?.skills?.ids);
  const roleRow=summary.byPosition?.[position-1]?.find(h=>h.id===heroId);
  // A tabela do Meta e o histórico atualizam em momentos diferentes. Não
  // divida vitórias de uma amostra pelo total de outra.
  const winsInRole=roleRow && roleRow.picks===total && roleRow.wins<=total ? roleRow.wins : null;
  return {...base,...history,verifiedCount:total,winsInRole,metaBuild:observed,talents};
}
