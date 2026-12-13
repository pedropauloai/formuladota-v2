import { getAbilityById } from "@/lib/queries/abilities";
import { heroAbilities } from "./catalogs";

export type TalentRecommendation = {
  tier: number;
  id: number;
  source: "role" | "hero" | "guide";
};
type Pick = { tier: number; id: number };
const tiers = [10, 15, 20, 25] as const;
// Escolhas de referência quando o Tinker não atingiu o nível na amostra.
// Rearm mais curto favorece ciclos de magias; não conta como escolha de partida.
const tinkerCore = [1675, 6152, 413, 1797];
const tinkerSupport = [1266, 6152, 413, 1797];

function byTier(choices: readonly Pick[], tier: number, pair: readonly number[]) {
  return choices.find(choice=>choice.tier===tier && pair.includes(choice.id))?.id;
}

const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function guideScore(id:number, position:number, learned:readonly string[]) {
  const name=normalize(getAbilityById(id)?.dname ?? "");
  // Aproveita a sinergia com a ordem de skills, se ela existe, e o que a função
  // costuma precisar. É uma sugestão de guia, nunca frequência, vitória ou MMR.
  const known=learned.reduce((score,ability)=>score+(ability.length>=4 && (" "+name+" ").includes(" "+ability+" ") ? 4:0),0);
  const support=position>=4;
  const patterns=support
    ? [/\b(cooldown|cast range|duration|stun|slow|shield|heal|barrier|armor)\b/, /\b(mana|area|aoe|speed|health)\b/]
    : position===3
      ? [/\b(cooldown|stun|duration|health|armor|shield|barrier)\b/, /\b(damage|area|aoe|speed|slow)\b/]
      : [/\b(damage|critical|attack speed|cooldown|spell amplification|lifesteal)\b/, /\b(range|area|aoe|mana|duration|speed)\b/];
  return known+(patterns[0]?.test(name)?3:0)+(patterns[1]?.test(name)?1:0);
}

/** Sempre uma opção por nível do catálogo, sem adicionar escolhas à partida. */
export function suggestTalents(heroId:number, position:number, role:readonly Pick[], hero:readonly Pick[], order:readonly number[]=[]):TalentRecommendation[] {
  const tree=heroAbilities(heroId)?.talents??[];
  const learned=order.map(id=>normalize(getAbilityById(id)?.dname??"")).filter(Boolean);
  return tiers.flatMap((tier,i):TalentRecommendation[]=>{
    const pair=tree.filter(t=>t.level===tier).map(t=>t.id);
    if(pair.length!==2) return [];
    const actual=byTier(role,tier,pair);
    if(actual!==undefined) return [{tier,id:actual,source:"role"}];
    const reference=heroId===34?(position>=4?tinkerSupport:tinkerCore)[i]:undefined;
    if(reference!==undefined && pair.includes(reference)) return [{tier,id:reference,source:"guide"}];
    const other=byTier(hero,tier,pair);
    if(other!==undefined) return [{tier,id:other,source:"hero"}];
    const [left,right]=pair as [number,number];
    const a=guideScore(left,position,learned), b=guideScore(right,position,learned);
    return [{tier,id:a===b?Math.min(left,right):a>b?left:right,source:"guide"}];
  });
}

export function alternateTalentRole(heroId:number,position:number,counts:readonly number[],choices:readonly Pick[]) {
  if (!suggestTalents(heroId,position,choices,[]).length || heroId===34 || new Set(choices.map(t=>t.tier)).size>=4) return null;
  const best=counts.map((n,i)=>({n,slot:i+1})).filter(({n,slot})=>n>0 && slot!==position).sort((a,b)=>b.n-a.n || a.slot-b.slot)[0];
  return best?.slot??null;
}
