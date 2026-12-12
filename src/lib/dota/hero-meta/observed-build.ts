import type { HistoryMatch } from "./high-mmr-build-data";
import { progressionItem, splitBuildPurchases } from "./purchase-progression";
import { splitSkillSequence } from "./skill-sequence";
import { getItemById } from "@/lib/queries/items";

const lastingUpgrades=new Set(["moon_shard","aghanims_shard","aghanims_shard_roshan","ultimate_scepter","ultimate_scepter_2","ultimate_scepter_roshan"]);

function repeated(sequences: readonly number[][]) {
  const frequency = new Map<string, {ids:number[]; count:number}>();
  for (const ids of sequences) {
    if (!ids.length) continue;
    const key=ids.join(",");
    const row=frequency.get(key)??{ids,count:0};
    row.count++;
    frequency.set(key,row);
  }
  const [first,...rest]=[...frequency.values()].sort((a,b)=>b.count-a.count || a.ids.join(",").localeCompare(b.ids.join(",")));
  return first && first.count>1 ? { ...first, tied:rest[0]?.count === first.count } : null;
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
  const openings:number[][]=[], skillOrders:number[][]=[];
  const itemFrequency=new Map<number,{count:number; times:number[]}>();
  const talentFrequency=new Map<number,Map<number,number>>();
  for (const row of rows) {
    const {starting,progression}=splitBuildPurchases(row.purchases);
    openings.push(starting.map(p=>p.itemId).sort((a,b)=>a-b));
    const {skills,talents}=splitSkillSequence(heroId,row.skills);
    skillOrders.push(skills.length>=10?skills.slice(0,10).map(s=>s.id):[]);
    const firstByTier=new Set<number>();
    for(const t of talents){
      if(t.tier===null || firstByTier.has(t.tier))continue;
      firstByTier.add(t.tier);
      const picks=talentFrequency.get(t.tier)??new Map<number,number>();
      picks.set(t.id,(picks.get(t.id)??0)+1);
      talentFrequency.set(t.tier,picks);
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
    .filter(item=>item.count>=2).sort((a,b)=>b.count-a.count || (a.time??Infinity)-(b.time??Infinity) || a.id-b.id).slice(0,6);
  const firstTalents=[...talentFrequency].sort(([a],[b])=>a-b).flatMap(([tier,picks])=>{
    const [a,b]=[...picks].sort(([,m],[,n])=>n-m);
    return a && a[1]>1 && a[1] !== b?.[1] ? [{tier,id:a[0],count:a[1]}] : [];
  });
  const opening=repeated(openings);
  const skills=repeated(skillOrders)??repeated(skillOrders.filter(ids=>ids.length===10).map(ids=>ids.slice(0,6)));
  return {sample:rows.length,verifiedUsed:seen.size,opening,skills,items,firstTalents};
}
