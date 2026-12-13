import type { ReactNode } from "react";
import { ArrowRight, Gauge, Heart, Droplet, Zap, Swords, WandSparkles } from "lucide-react";
import { AbilityIcon, ItemIcon } from "./hero-parts";
import { HeroClientMedia } from "./tinker-client-media";
import type { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";
import { heroAbilities } from "@/lib/dota/hero-meta/catalogs";
import styles from "./tinker-client.module.css";

const abilityOrder=[5150,5152,1744,4646,909,5153];
const baseStats=[
  {pt:"Força",en:"Strength",number:"20",ptGain:"2,3",enGain:"2.3",Icon:Swords,className:"strength"},
  {pt:"Agilidade",en:"Agility",number:"17",ptGain:"1,4",enGain:"1.4",Icon:Zap,className:"agility"},
  {pt:"Inteligência",en:"Intelligence",number:"30",ptGain:"3,3",enGain:"3.3",Icon:WandSparkles,className:"intellect"},
] as const;

export function HeroClient({heroId,name,poster,render,patch,en,role,count,build,observed,report}:{
  heroId:number;name:string;poster:string;render:string|null;patch:string;en:boolean;role:string;count:string;
  build:ReturnType<typeof tinkerBlueprint>;observed?:{opening:readonly number[];items:readonly number[]};report:ReactNode;
}){
  const skills=heroId===34?abilityOrder:(heroAbilities(heroId)?.abilities??[]).slice(0,7);
  const statsVerified=heroId===34&&/^7\.42a$/i.test(patch.trim());
  return <section className={styles.scene} aria-label={en?`Hero profile: ${name}`:`Ficha: ${name}`}>
      <HeroClientMedia key={heroId} poster={poster} render={render} en={en}/>
      <aside className={styles.left} aria-label={en?"Hero details":"Detalhes do herói"}>
        <p className={styles.patch}>{patch ? "Patch "+patch+" · " : ""}7.000+ MMR</p>
        <h1 className={styles.title} data-long-name={name.length>14?"true":undefined}>{name}</h1>
        <div className={styles.role}><WandSparkles size={16} aria-hidden/> {role}</div>
        {!!skills.length && <div className={styles.abilities} aria-label={en?"Abilities":"Habilidades"}>
          {skills.map(id=><AbilityIcon size={39} key={id} heroId={heroId} id={id}/>)}
        </div>}
        {statsVerified&&<><dl className={styles.attrs}>
          {baseStats.map(({pt,en:english,number,ptGain,enGain,Icon,className})=><div key={pt} className={styles[className]}>
            <dt><Icon size={14} aria-hidden/>{en?english:pt}</dt>
            <dd>{number} <span>+ {en?enGain:ptGain}</span></dd>
          </div>)}
        </dl>
        <div className={styles.vitals}>
          <span className={styles.health}><Heart size={13} aria-hidden/>{en?"Health":"Vida"} <b>600</b></span>
          <span className={styles.mana}><Droplet size={13} aria-hidden/>{en?"Mana":"Mana"} <b>435</b></span>
          <span className={styles.speed}><Gauge size={13} aria-hidden/>{en?"Movement":"Movimento"} <b>305</b></span>
        </div></>}
      </aside>
      <aside className={styles.right} aria-label={en?"Guide summary":"Resumo do guia"}>
        <p className={styles.eyebrow}>{en?"Ranked matches":"Partidas ranqueadas"}</p>
        <p className={styles.count}>{count}</p>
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
        <div className={styles.report}>{report}</div>
      </aside>
  </section>;
}
