import type { HistoryMatch } from "./high-mmr-build-data";
import { progressionItem, splitBuildPurchases } from "./purchase-progression";
import { firstTalentChoices, splitSkillSequence } from "./skill-sequence";
import { getItemById } from "@/lib/queries/items";

const lastingUpgrades=new Set(["moon_shard","aghanims_shard","aghanims_shard_roshan","ultimate_scepter","ultimate_scepter_2","ultimate_scepter_roshan"]);

function repeated(sequences: readonly number[][], minimum = 2) {
  const frequency = new Map<string, {ids:number[]; count:number}>();
  for (const ids of sequences) {
    if (!ids.length) continue;
    const key=ids.join(",");
    const row=frequency.get(key)??{ids,count:0};
    row.count++;
    frequency.set(key,row);
  }
  const [first,...rest]=[...frequency.values()].sort((a,b)=>b.count-a.count || a.ids.join(",").localeCompare(b.ids.join(",")));
  return first && first.count>=minimum ? { ...first, tied:rest[0]?.count === first.count } : null;
}
function median(numbers: number[]) {
  if (!numbers.length) return null;
  numbers.sort((a,b)=>a-b);
  const i=Math.floor(numbers.length/2);
  return numbers.length%2 ? numbers[i]! : Math.round((numbers[i-1]!+numbers[i]!)/2);
}

export function summarizeObservedBuild(heroId:number, recent:readonly HistoryMatch[]) {
  const seen=new Set<string>();
  const rows=recent.flatMap(row=>{
    if (seen.has(row.id)) return [];
    seen.add(row.id);
    return row.details?[row.details]:[];
  });
  const openings:number[][]=[], skillOrders:number[][]=[], paths:number[][]=[];
  const itemFrequency=new Map<number,{count:number; times:number[]}>();
  const talentFrequency=new Map<number,Map<number,number>>();
  for (const row of rows) {
    const {starting,progression}=splitBuildPurchases(row.purchases);
    openings.push(starting.map(p=>p.itemId).sort((a,b)=>a-b));
    const {skills}=splitSkillSequence(heroId,row.skills);
    const path=skills.map(s=>s.id);
    paths.push(path);
    skillOrders.push(path.length>=10?path.slice(0,10):[]);
    for(const [tier,id] of firstTalentChoices(heroId,row.skills)){
      const picks=talentFrequency.get(tier)??new Map<number,number>();
      picks.set(id,(picks.get(id)??0)+1);
      talentFrequency.set(tier,picks);
    }
    const first=new Map<number,number>();
    for(const p of progression)if(!first.has(p.itemId))first.set(p.itemId,p.second??60*p.minute);
    const upgrades=progression.filter(p=>lastingUpgrades.has(getItemById(p.itemId)?.name??"")).map(p=>p.itemId);
    for(const id of new Set([...row.items,...upgrades])){
      if(!getItemById(id)||!progressionItem(id))continue;
      const group=itemFrequency.get(id)??{count:0,times:[]};
      group.count++;
      const time=first.get(id);
      if(time!==undefined)group.times.push(time);
      itemFrequency.set(id,group);
    }
  }
  const items=[...itemFrequency].map(([id,{count,times}])=>({id,count,time:median(times),timed:times.length}))
    .sort((a,b)=>b.count-a.count || (a.time??Infinity)-(b.time??Infinity) || a.id-b.id).slice(0,10);
  const firstTalents=[...talentFrequency].sort(([a],[b])=>a-b).flatMap(([tier,picks])=>{
    // A amostra chega da partida mais recente à mais antiga. Em empate,
    // mantém a primeira opção observada, nunca marca as duas como escolhidas.
    let best:{id:number;count:number}|undefined;
    for(const [id,count] of picks) if(!best||count>best.count) best={id,count};
    return best?[{tier,...best}]:[];
  });
  const opening=repeated(openings,1);
  const skills=repeated(skillOrders)??repeated(skillOrders.filter(ids=>ids.length===10).map(ids=>ids.slice(0,6)));
  // Usa uma sequência inteira de uma partida, sem juntar compras ou skills
  // de várias partidas. Se existe um início repetido, conserva esse início.
  const skillPath=paths.filter(ids=>!skills || skills.ids.every((id,i)=>id===ids[i]))
    .sort((a,b)=>b.length-a.length)[0]??[];
  return {sample:rows.length,verifiedUsed:seen.size,opening,skills,skillPath,items,firstTalents};
}
