import { ArrowRight } from "lucide-react";
import { ItemIcon } from "./hero-parts";
import { InitialPurchases, SkillProgression } from "./high-mmr-build-visuals";
import type { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";

type Blueprint=NonNullable<ReturnType<typeof tinkerBlueprint>>;

function Phase({ title, items, en }: {title:string;items:readonly number[];en:boolean}) {
  return <section className="min-w-0 rounded-md border border-border-subtle bg-bg-deep/35 p-3">
    <h3 className="mb-2 text-sm font-semibold text-text-display">{title}</h3>
    <ol className="flex flex-wrap items-center gap-1.5" aria-label={en?"Order of purchase":"Ordem de compra"}>
      {items.map((id,i)=><li key={id} className="flex min-w-0 items-center gap-1.5" data-blueprint-item={id}>
        {i>0 && <ArrowRight aria-hidden size={13} className="text-text-muted"/>}<ItemIcon id={id}/>
      </li>)}
    </ol>
  </section>;
}

export function TinkerBlueprint({build,en}:{build:Blueprint;en:boolean}) {
  return <div data-blueprint="tinker-mid" className="grid min-w-0 gap-4">
    <section className="min-w-0">
      <h3 className="mb-2 text-sm font-semibold text-text-display">{en?"Starting items":"Itens iniciais"}</h3>
      <InitialPurchases ids={build.start} en={en} planned/>
    </section>
    <div className="grid min-w-0 gap-2 sm:grid-cols-3">
      <Phase title={en?"Buy first":"Primeira compra"} items={[build.first]} en={en}/>
      <Phase title={en?"Core build":"Núcleo da build"} items={build.core} en={en}/>
      <Phase title={en?"Midgame upgrades":"Evolução da build"} items={build.midgame} en={en}/>
    </div>
    <section>
      <h3 className="mb-2 text-sm font-semibold text-text-display">{en?"Situational items":"Itens situacionais"}</h3>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {build.situations.map(({items,pt,en:english})=><li key={items[0]} className="flex min-w-0 items-center gap-2 rounded-md border border-border-subtle px-2 py-1.5">
          <span className="flex shrink-0 items-center gap-1">
            {items.map((id,i)=><span className="flex items-center gap-1" key={id}>{i>0 && <ArrowRight size={10} aria-hidden className="text-text-muted"/>}<ItemIcon id={id} size="sm"/></span>)}
          </span>
          <span className="min-w-0 text-xs leading-snug text-text-body">{en?english:pt}</span>
        </li>)}
      </ul>
    </section>
    <section className="min-w-0 border-t border-border-subtle pt-3">
      <h3 className="mb-2 text-sm font-semibold text-text-display">{en?"Ability order by level":"Habilidades por nível"}</h3>
      <SkillProgression ids={build.skills} heroId={34} en={en} fullTree recommendations={build.talents} editorial/>
      <p className="mt-2 text-xs text-text-muted">{en?"Lane option: take March at level 2 for an earlier wave clear.":"Na rota: dá pra pegar Marcha no nível 2 se precisar limpar a onda mais cedo."}</p>
    </section>
    <a href={build.reference} target="_blank" rel="noopener noreferrer" className="w-fit rounded-sm text-xs text-text-muted underline underline-offset-2 hover:text-gold">
      {en?"Patch reference · Dota 2 Pro Tracker":"Referência do patch · Dota 2 Pro Tracker"}
    </a>
  </div>;
}
