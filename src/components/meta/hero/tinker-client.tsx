import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { ChevronLeft, ArrowRight, Gauge, Heart, Droplet, Zap, Swords, WandSparkles } from "lucide-react";
import { AbilityIcon, ItemIcon } from "./hero-parts";
import { TinkerClientMedia } from "./tinker-client-media";
import type { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";
import styles from "./tinker-client.module.css";

const abilityOrder=[5150,5152,1744,4646,909,5153];
const baseStats=[
  {pt:"Força",en:"Strength",number:"20",ptGain:"2,3",enGain:"2.3",Icon:Swords,className:"strength"},
  {pt:"Agilidade",en:"Agility",number:"17",ptGain:"1,4",enGain:"1.4",Icon:Zap,className:"agility"},
  {pt:"Inteligência",en:"Intelligence",number:"30",ptGain:"3,3",enGain:"3.3",Icon:WandSparkles,className:"intellect"},
] as const;

export function TinkerClient({poster,patch,en,role,count,build,report,roles}:{
  poster:string;patch:string;en:boolean;role:string;count:string;build:ReturnType<typeof tinkerBlueprint>;
  report:ReactNode;roles:ReactNode;
}){
  const statsVerified=/^7\.42a$/i.test(patch.trim());
  return <section className={styles.client} data-hero-client="tinker" aria-label={en?"Tinker profile":"Ficha do Tinker"}>
    <header className={styles.chrome}>
      <nav className={styles.tabs} aria-label={en?"Hero sections":"Seções do herói"}>
      <Link href="/meta" className={styles.back}><ChevronLeft size={15} aria-hidden/><span>{en?"All heroes":"Todos os heróis"}</span></Link>
      <span className={styles.active} aria-current="page">{en?"Overview":"Visão geral"}</span>
      <a href="#build" className={styles.tabLink}>{en?"Build":"Build"}</a>
      <a href="#partidas" className={styles.tabLink}>{en?"Matches":"Partidas"}</a>
      </nav>
      <div className={styles.roles}>{roles}</div>
    </header>
    <div className={styles.scene}>
      <TinkerClientMedia poster={poster} en={en}/>
      <aside className={styles.left} aria-label={en?"Hero details":"Detalhes do herói"}>
        <p className={styles.patch}>{patch ? "Patch "+patch+" · " : ""}7.000+ MMR</p>
        <h1 className={styles.title}>Tinker</h1>
        <div className={styles.role}><WandSparkles size={16} aria-hidden/> {role}</div>
        <div className={styles.abilities} aria-label={en?"Abilities":"Habilidades"}>
          {abilityOrder.map(id=><AbilityIcon size={39} key={id} heroId={34} id={id}/>)}
        </div>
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
        </section>}
        <div className={styles.report}>{report}</div>
      </aside>
    </div>
  </section>;
}
