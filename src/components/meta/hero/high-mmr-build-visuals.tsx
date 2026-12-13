import Image from "next/image";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { TalentRecommendation } from "@/lib/dota/hero-meta/suggested-talents";
import { heroAbilities } from "@/lib/dota/hero-meta/catalogs";
import { firstTalentChoices, splitSkillSequence } from "@/lib/dota/hero-meta/skill-sequence";
import { getAbilityById } from "@/lib/queries/abilities";
import { AbilityIcon, ItemIcon, talentText } from "./hero-parts";

// Texturas originais do HUD da Valve: panorama/images/hud/reborn/statbranch_button_*.
const nativeHud = "/dota/talentos-hud";

export function InitialPurchases({ ids, en, planned = false }: { ids: readonly number[]; en: boolean; planned?:boolean }) {
  return (
    <div className="grid max-w-80 gap-2">
      <div className="grid grid-cols-6 gap-1.5" aria-label={planned ? (en ? "Suggested starting items" : "Itens iniciais sugeridos") : en ? "Six inventory positions; purchases recorded at the start, not a snapshot" : "Seis espaços; compras registradas no início, não um retrato do inventário"}>
        {Array.from({length: 6}, (_, i) => ids[i]).map((id,i) => (
          <div data-starting-slot={i + 1} className="grid min-w-0 place-items-center rounded border border-border-subtle bg-bg-deep/55 py-1" key={i}>
            {id ? <ItemIcon id={id} size="sm" /> : <span aria-hidden="true" className="h-[22px] w-[30px]" />}
          </div>
        ))}
      </div>
      {ids.length > 6 && <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-text-muted">{en ? "Other opening purchases" : "Outras compras no início"}</span>
        {ids.slice(6).map((id,i)=><ItemIcon key={i} id={id} size="sm" />)}
      </div>}
      {!planned && <p className="text-xs text-text-muted">{ids.length
        ? (en ? "Purchases recorded before or at 0:00" : "Compras registradas até 0:00")
        : (en ? "No opening purchases recorded" : "Sem compras iniciais registradas")}</p>}
    </div>
  );
}

const treeLevels = [25,20,15,10] as const;
const talentName=(id:number,heroId:number,en:boolean)=>
  ((!en && talentText(heroId,id)) || getAbilityById(id)?.dname) ?? (en ? "Talent" : "Talento");

function TalentIcon({size=24,picks=[]}:{size?:number;picks?:{level:number;side:"left"|"right"}[]}) {
  return <span className="relative inline-block shrink-0" style={{width:size,height:size}} aria-hidden="true">
    <Image src={nativeHud+"/bg.png"} width={size} height={size} className="absolute inset-0 size-full" alt="" unoptimized />
    <Image src={nativeHud+"/bg_all_off.png"} width={size} height={size} className="absolute inset-0 size-full" alt="" unoptimized />
    {picks.map(({level,side})=><Image key={level} data-talent-level={level} data-pick={side}
      src={nativeHud+"/pip"+level+".png"} width={size} height={size} alt="" unoptimized
      style={side==="left"?{transform:level===25?`scaleX(-1) translateX(${size/62}px)`:"scaleX(-1)"}:undefined}
      className="absolute inset-0 size-full" />)}
  </span>;
}

export function CompactTalentTree({ids,heroId,en}:{ids:readonly number[];heroId:number;en:boolean}) {
  const tree=heroAbilities(heroId)?.talents??[];
  if(!tree.length)return null;
  const selected=firstTalentChoices(heroId,ids);
  const active=treeLevels.flatMap(level=>{
    const [left,right]=tree.filter(t=>t.level===level);
    const id=selected.get(level);
    if(id==null)return [];
    const side=id===left?.id?"left":id===right?.id?"right":null;
    return side?[{level,side} as const]:[];
  });
  const label=en?"Talent tree":"Árvore de talentos";
  const details = <span className="grid gap-1.5" data-meta-talent-tooltip>
    <span className="font-semibold text-text-display">{label}</span>
    {treeLevels.map(level => {
      const pair = tree.filter(t => t.level === level);
      const pick = selected.get(level);
      return <span key={level} className="grid grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] items-center gap-1.5">
        {pair.map((t, i) => <span key={t.id} className={cn("row-start-1 rounded px-1 py-0.5", i === 0 ? "col-start-1 text-right" : "col-start-3",
          t.id === pick ? "bg-gold/15 font-semibold text-gold" : "text-text-muted")} data-tooltip-pick={t.id === pick ? (i === 0 ? "left" : "right") : undefined}>
          {t.id === pick && <span className="sr-only">{en ? "Selected: " : "Escolhido: "}</span>}{talentName(t.id,heroId,en)}
        </span>)}
        <span className="col-start-2 row-start-1 text-center font-semibold text-text-display">{level}</span>
      </span>;
    })}
    {active.length === 0 && <span className="text-text-muted">{en ? "No choices recorded" : "Sem talentos registrados"}</span>}
  </span>;
  return <section className="grid w-fit min-w-16 justify-items-center gap-1" data-talent-compact>
    <h4 className="text-xs font-semibold text-text-display">{label}</h4>
    <Tooltip content={details} className="rounded-sm" contentClassName="w-[min(20rem,calc(100vw-1rem))] max-w-none">
      <span role="img" aria-label={label} className="flex">
        <TalentIcon size={58} picks={active}/>
      </span>
    </Tooltip>
  </section>;
}

export function ObservedSkills({ order, talentIds, detail, heroId, en, recommendations }: {
  order?: readonly number[]; talentIds: readonly number[]; detail?: string; heroId: number; en: boolean; recommendations?: readonly TalentRecommendation[];
}) {
  const hasOrder = !!order?.length;
  return (
    <div className="min-w-0">
      <p className="mb-2 text-sm font-semibold text-text-display">{hasOrder
        ? (en ? "Most repeated skill order" : "Ordem de habilidades mais repetida")
        : (en ? "Talents" : "Talentos")}</p>
      {hasOrder && detail && <p className="mb-2 text-xs text-text-muted">{detail}</p>}
      <SkillProgression ids={[...(order ?? []), ...talentIds]} heroId={heroId} en={en} fullTree recommendations={recommendations} />
    </div>
  );
}

export function SkillProgression({ ids, heroId, en, fullTree = false, recommendations, editorial = false }: { ids: readonly number[]; heroId: number; en: boolean; fullTree?: boolean; recommendations?: readonly TalentRecommendation[]; editorial?: boolean }) {
  const { skills } = splitSkillSequence(heroId, ids);
  const chosen = firstTalentChoices(heroId,ids);
  const tree = heroAbilities(heroId)?.talents ?? [];
  const sources = new Map<number,TalentRecommendation["source"]>();
  for (const {tier,id,source} of recommendations??[]) {
    if (!tree.some(t=>t.level===tier&&t.id===id)) continue;
    chosen.set(tier,id);
    sources.set(tier,source);
  }
  const name=(id:number)=>talentName(id,heroId,en);
  return (
    <div className="grid min-w-0 gap-3">
      {!!skills.length && <ol className="flex flex-wrap gap-2" aria-label={en ? "Skill points in order" : "Pontos de habilidade em ordem"}>
        {skills.map(({id,kind},i)=><li className="grid justify-items-center gap-1" key={i} data-skill-level={editorial ? i+1:undefined} data-skill-id={editorial?id:undefined}>
          {kind === "ability" ? <AbilityIcon heroId={heroId} id={id} size={28} /> :
            <span className="grid size-7 place-items-center rounded bg-bg-deep text-xs text-text-muted"
              title={kind === "attributes" ? (en ? "+2 to all attributes" : "+2 para todos os atributos") : (en ? "Unidentified ability" : "Habilidade não identificada")}>{kind === "attributes" ? "+2" : "?"}</span>}
          <span className="text-xs tabular-nums text-text-muted">{i+1}</span>
        </li>)}
      </ol>}
      {fullTree && tree.length > 0 && <section className="grid gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-text-display"><TalentIcon />{editorial ? (en ? "Suggested talents" : "Talentos sugeridos") : (en ? "Talent tree" : "Árvore de talentos")}</h4>
        <div className="grid gap-1.5">
          {treeLevels.map(level=><div key={level} data-meta-talent-level={level} data-meta-talent-choice={chosen.has(level) ? sources.get(level)==="hero"||sources.get(level)==="guide" ? "suggested" : "recorded" : "unrecorded"} className="grid grid-cols-[minmax(0,1fr)_2.25rem_minmax(0,1fr)] items-stretch gap-1.5">
            {[0,1].map(side=>{
              const branch = tree.filter(t=>t.level===level)[side];
              const picked=branch && chosen.get(level)===branch.id;
              const source=sources.get(level);
              const suggested=picked && (source==="hero" || source==="guide");
              return <div key={side} data-meta-talent-selected={picked ? (side ? "right" : "left") : undefined} data-meta-talent-source={picked?source:undefined} className={cn("flex min-w-0 items-center rounded border p-2 text-xs leading-snug sm:text-sm", side ? "col-start-3 row-start-1" : "col-start-1 row-start-1 justify-end text-right",
                picked ? "border-gold/60 bg-gold/10 text-text-display" : "border-border-subtle text-text-muted", suggested && "border-dashed")}>
                {branch && <span>{picked && (!suggested || editorial) && <span className="sr-only">{editorial ? (en?"Suggested: ":"Sugerido: ") : (en ? "Selected: " : "Escolhido: ")}</span>}{name(branch.id)}
                  {suggested && !editorial && <span className="mt-0.5 block text-[10px] font-semibold text-gold">{source==="hero"
                    ? (en ? "Suggested · other role" : "Sugestão · outra função")
                    : (en ? "Guide suggestion" : "Sugestão do guia")}</span>}</span>}
              </div>;
            })}
            <span className="col-start-2 row-start-1 grid place-items-center text-sm font-bold tabular-nums text-gold">{level}</span>
            {level === 25 && !chosen.has(level) && <span className="col-span-3 row-start-2 text-center text-xs text-text-muted">
              {en ? "No level 25 choice recorded" : "Nível 25 sem escolha registrada"}
            </span>}
          </div>)}
        </div>
      </section>}
    </div>
  );
}
