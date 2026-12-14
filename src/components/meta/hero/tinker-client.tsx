import type { ReactNode } from "react";
import { ArrowRight, Gauge, Heart, Droplet, Zap, Swords, WandSparkles, Shield, Crosshair, Timer } from "lucide-react";
import { AbilityIcon, ItemIcon } from "./hero-parts";
import { HeroClientMedia } from "./tinker-client-media";
import type { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";
import { heroBaseStats } from "@/lib/dota/hero-meta/hero-overview";
import { heroAbilities } from "@/lib/dota/hero-meta/catalogs";
import styles from "./tinker-client.module.css";

const abilityOrder=[5150,5152,1744,4646,909,5153];
type Overview={total:string;winRate:string|null;form:{win:boolean;label:string}[]};
const signed=(value:number,format:Intl.NumberFormat)=>`${value>=0?"+":""}${format.format(value)}`;

export function HeroClient({heroId,name,poster,render,patch,en,role,count,build,observed,report,overview}:{
  heroId:number;name:string;poster:string;render:string|null;patch:string;en:boolean;role:string;count:string;
  build:ReturnType<typeof tinkerBlueprint>;observed?:{opening:readonly number[];items:readonly number[]};report:ReactNode;overview?:Overview;
}){
  const skills=heroId===34?abilityOrder:(heroAbilities(heroId)?.abilities??[]).slice(0,7);
  const stats=heroBaseStats(heroId,patch);
  const fmt=new Intl.NumberFormat(en?"en":"pt-BR",{maximumFractionDigits:1});
  const combat=stats?[
    {name:en?"Attack damage":"Dano",value:`${stats.damage_min}–${stats.damage_max}`,Icon:Swords},
    {name:en?"Armor":"Armadura",value:fmt.format(stats.armor),Icon:Shield},
    {name:en?"Attack range":"Alcance",value:fmt.format(stats.attack_range),Icon:Crosshair},
    {name:en?"Attack interval":"Intervalo",value:`${fmt.format(stats.attack_rate)} s`,Icon:Timer},
    {name:en?"Movement speed":"Movimento",value:fmt.format(stats.movement_speed),Icon:Gauge},
    {name:en?"Magic resistance":"Resist. mágica",value:`${fmt.format(stats.magic_resistance)}%`,Icon:WandSparkles},
  ]:[];
  const baseStats=stats?[
    {name:en?"Strength":"Força",number:stats.str_base,gain:stats.str_gain,Icon:Swords,color:styles.strength},
    {name:en?"Agility":"Agilidade",number:stats.agi_base,gain:stats.agi_gain,Icon:Zap,color:styles.agility},
    {name:en?"Intelligence":"Inteligência",number:stats.int_base,gain:stats.int_gain,Icon:WandSparkles,color:styles.intellect},
  ]:[];
  const form=overview?.form??[];
  return <section className={styles.scene} aria-label={en?`Hero profile: ${name}`:`Ficha: ${name}`}>
      <HeroClientMedia key={heroId} poster={poster} render={render} en={en}/>
      <aside className={styles.left} aria-label={en?"Hero details":"Detalhes do herói"}>
        <p className={styles.patch}>{patch ? "Patch "+patch+" · " : ""}7.000+ MMR</p>
        <h1 className={styles.title} data-long-name={name.length>14?"true":undefined}>{name}</h1>
        <div className={styles.role}><WandSparkles size={16} aria-hidden/> {role}</div>
        {!!skills.length && <div className={styles.abilities} aria-label={en?"Abilities":"Habilidades"}>
          {skills.map(id=><AbilityIcon size={39} key={id} heroId={heroId} id={id}/>)}
        </div>}
        {stats&&<div className={styles.statBlock} data-hero-base-stats>
          <h2 className={styles.eyebrow}>{en?"Level 1 attributes":"Atributos no nível 1"}</h2>
          <dl className={styles.attrs}>
            {baseStats.map(({name,number,gain,Icon,color})=><div key={name} className={color}>
              <dt><Icon size={14} aria-hidden/>{name}</dt>
              <dd>{number} <span>{signed(gain,fmt)}</span></dd>
            </div>)}
          </dl>
          <dl className={styles.resource}>
            <div className={styles.health}><dt><Heart size={14} aria-hidden/>{en?"Health":"Vida"}</dt><dd>{fmt.format(stats.max_health)} <small>{signed(stats.health_regen,fmt)}/s</small></dd></div>
            <div className={styles.mana}><dt><Droplet size={14} aria-hidden/>Mana</dt><dd>{fmt.format(stats.max_mana)} <small>{signed(stats.mana_regen,fmt)}/s</small></dd></div>
          </dl>
          <dl className={styles.combat}>
            {combat.map(({name,value,Icon})=><div key={name}>
              <dt><Icon size={13} aria-hidden/>{name}</dt><dd>{value}</dd>
            </div>)}
          </dl>
        </div>}
      </aside>
      <aside className={styles.right} aria-label={en?"Guide summary":"Resumo do guia"}>
        <p className={styles.eyebrow}>{en?"Ranked matches":"Partidas ranqueadas"}</p>
        {overview ? <div className={styles.performance} data-hero-overview>
          <dl className={styles.score}>
            <div><dt>{en?"Confirmed matches":"Partidas confirmadas"}</dt><dd>{overview.total}</dd></div>
            {overview.winRate!==null && <div><dt>{en?"Win rate":"Taxa de vitória"}</dt><dd>{overview.winRate}</dd></div>}
          </dl>
          {!!form.length && <div className={styles.recent}>
            <p>{en?"Recent matches":"Últimas partidas"}</p>
            <ul aria-label={en?"Recent results":"Resultados recentes"}>{form.map(({win,label},i)=>
              <li key={i} className={win?styles.won:styles.lost} title={label} aria-label={`${win?(en?"Victory":"Vitória"):(en?"Defeat":"Derrota")} · ${label}`}>{win?(en?"W":"V"):(en?"L":"D")}</li>
            )}</ul>
            <a href="#partidas">{en?"History":"Histórico"}</a>
          </div>}
        </div> : <p className={styles.count}>{count}</p>}
        {report&&<div className={styles.report}>{report}</div>}
        {build&&<section className={styles.kit}>
          <h2>{en?"Starting items":"Itens iniciais"}</h2>
          <div className={styles.slots}>{build.start.map((id,i)=><ItemIcon key={i} id={id} size="sm"/>)}</div>
          <h2>{en?"First purchases":"Primeiras compras"}</h2>
          <div className={styles.purchases}>{[build.first,...build.core].map((id,i)=><span key={id}>
            {i>0&&<ArrowRight size={13} aria-hidden/>}<ItemIcon id={id}/>
          </span>)}</div>
          <h2>{en?"Midgame upgrades":"Evolução da build"}</h2>
          <div className={styles.purchases}>{build.midgame.map((id,i)=><span key={id}>
            {i>0&&<ArrowRight size={13} aria-hidden/>}<ItemIcon id={id}/>
          </span>)}</div>
          <h2>{en?"Situational items":"Itens situacionais"}</h2>
          <div className={styles.slots}>{build.situations.map(({items})=><ItemIcon key={items[0]} id={items[0]} size="sm"/>)}</div>
        </section>}
        {!build && observed && (!!observed.opening.length || !!observed.items.length) && <section className={styles.kit}>
          {!!observed.opening.length && <>
            <h2>{en?"Starting items":"Itens iniciais"}</h2>
            <div className={styles.slots}>{observed.opening.map((id,i)=><ItemIcon key={i} id={id} size="sm"/>)}</div>
          </>}
          {!!observed.items.length && <>
            <h2>{en?"Items from matches":"Itens das partidas"}</h2>
            <div className={styles.slots}>{observed.items.map(id=><ItemIcon key={id} id={id} size="sm"/>)}</div>
          </>}
        </section>}
      </aside>
      {(stats||overview)&&<aside className={styles.mobileDigest} aria-label={en?"Hero at a glance":"Resumo do herói"}>
        {stats&&<dl>
          <div><dt>{en?"Health":"Vida"}</dt><dd>{fmt.format(stats.max_health)}</dd></div>
          <div><dt>Mana</dt><dd>{fmt.format(stats.max_mana)}</dd></div>
          <div><dt>{en?"Damage":"Dano"}</dt><dd>{stats.damage_min}–{stats.damage_max}</dd></div>
          <div><dt>{en?"Armor":"Armadura"}</dt><dd>{fmt.format(stats.armor)}</dd></div>
        </dl>}
        <div className={styles.mobileDigestLinks}>
          {overview&&<a href="#partidas">{overview.total} {en?"matches":"partidas"}{overview.winRate&&` · ${overview.winRate} ${en?"wins":"vitórias"}`} <ArrowRight size={14} aria-hidden/></a>}
          {report&&<div className={styles.mobileReport} data-hero-mobile-report>{report}</div>}
        </div>
      </aside>}
  </section>;
}
