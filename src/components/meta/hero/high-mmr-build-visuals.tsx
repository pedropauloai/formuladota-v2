import Image from "next/image";
import { cn } from "@/lib/utils";
import { heroAbilities } from "@/lib/dota/hero-meta/catalogs";
import { splitSkillSequence, TALENT_POINT_LEVELS } from "@/lib/dota/hero-meta/skill-sequence";
import { getAbilityById } from "@/lib/queries/abilities";
import { AbilityIcon, ItemIcon, talentText } from "./hero-parts";

const treeIcon = "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/icons/talents.svg";

export function InitialPurchases({ ids, en }: { ids: readonly number[]; en: boolean }) {
  return (
    <div className="grid max-w-80 gap-2">
      <div className="grid grid-cols-6 gap-1.5" aria-label={en ? "Six inventory positions; purchases recorded at the start, not a snapshot" : "Seis espaços; compras registradas no início, não um retrato do inventário"}>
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
      <p className="text-xs text-text-muted">{ids.length
        ? (en ? "Purchases recorded before or at 0:00" : "Compras registradas até 0:00")
        : (en ? "No opening purchases recorded" : "Sem compras iniciais registradas")}</p>
    </div>
  );
}

function TalentIcon({ size = 24 }: { size?: number }) {
  return <Image src={treeIcon} width={size} height={size} alt="" unoptimized className="shrink-0 object-contain" />;
}

export function SkillProgression({ ids, heroId, en, fullTree = false }: { ids: readonly number[]; heroId: number; en: boolean; fullTree?: boolean }) {
  const { skills, talents } = splitSkillSequence(heroId, ids);
  const chosen = new Set(talents.map(t=>t.id));
  const tree = heroAbilities(heroId)?.talents ?? [];
  const name = (id: number) => (en ? getAbilityById(id)?.dname : talentText(heroId,id)) ?? (en ? "Unidentified talent" : "Talento não identificado");
  return (
    <div className="grid min-w-0 gap-3">
      {!!skills.length && <ol className="flex flex-wrap gap-2" aria-label={en ? "Skill points in order" : "Pontos de habilidade em ordem"}>
        {skills.map(({id,kind},i)=><li className="grid justify-items-center gap-1" key={i}>
          {kind === "ability" ? <AbilityIcon heroId={heroId} id={id} size={28} /> :
            <span className="grid size-7 place-items-center rounded bg-bg-deep text-xs text-text-muted"
              title={kind === "attributes" ? (en ? "+2 to all attributes" : "+2 para todos os atributos") : (en ? "Unidentified ability" : "Habilidade não identificada")}>{kind === "attributes" ? "+2" : "?"}</span>}
          <span className="text-xs tabular-nums text-text-muted">{i+1}</span>
        </li>)}
      </ol>}
      {(fullTree || talents.length > 0) && <section className="grid gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-text-display"><TalentIcon />{en ? "Talent tree" : "Árvore de talentos"}</h4>
        {fullTree && tree.length > 0 && <div className="grid gap-1.5">
          {[25,20,15,10].map(level=><div key={level} className="grid grid-cols-[minmax(0,1fr)_2.25rem_minmax(0,1fr)] items-stretch gap-1.5">
            {[0,1].map(side=>{
              const branch = tree.filter(t=>t.level===level)[side];
              return <div key={side} className={cn("flex min-w-0 items-center rounded border p-2 text-xs leading-snug sm:text-sm", side ? "col-start-3 row-start-1" : "col-start-1 row-start-1 justify-end text-right",
                branch && chosen.has(branch.id) ? "border-gold/60 bg-gold/10 text-text-display" : "border-border-subtle text-text-muted")}>
                {branch && <span>{chosen.has(branch.id) && <span className="sr-only">{en ? "Selected: " : "Escolhido: "}</span>}{name(branch.id)}</span>}
              </div>;
            })}
            <span className="col-start-2 row-start-1 grid place-items-center text-sm font-bold tabular-nums text-gold">{level}</span>
          </div>)}
          <p className="text-xs text-text-muted">{en ? "Separate talent points at levels " : "Pontos de talento separados nos níveis "}{TALENT_POINT_LEVELS.join(", ")}.</p>
        </div>}
        {(!fullTree || talents.some(t=>t.tier===null)) && <ul className="flex flex-wrap gap-1.5">
          {talents.filter(t=>!fullTree || t.tier===null).map(({id,tier},i)=><li className="rounded border border-gold/30 bg-gold/5 px-2 py-1 text-xs text-text-display" key={i}>
            {tier != null && <span className="mr-1 font-bold tabular-nums text-gold">{tier}</span>}{name(id)}
          </li>)}
        </ul>}
      </section>}
    </div>
  );
}
