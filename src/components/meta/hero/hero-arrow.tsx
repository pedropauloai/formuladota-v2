"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import type { HeroNeighbor } from "@/lib/dota/hero-meta/url-state";
import { cn } from "@/lib/utils";

let flight = 0;

export function HeroArrow({hero, direction, en, className}:{
  hero:HeroNeighbor; direction:"previous"|"next"; en:boolean; className?:string;
}){
  const router=useRouter(), href=`/meta/${hero.slug}`;
  const label=direction==="previous"
    ? (en?"Previous hero":"Herói anterior")
    : (en?"Next hero":"Próximo herói");
  const Arrow=direction==="previous"?ChevronLeft:ChevronRight;
  return <Link href={href} scroll={false} aria-label={`${label}: ${hero.name}`} title={hero.name}
    className={cn("inline-flex min-h-10 min-w-9 items-center justify-center gap-1 px-1 text-text-muted hover:text-text-display focus-visible:outline-2 focus-visible:outline-brand-primary min-[550px]:px-2", className)}
    onNavigate={event=>{
      if(!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches)return;
      event.preventDefault();
      const token=++flight, root=document.documentElement;
      root.dataset.heroFlight=direction;
      const motion=document.startViewTransition(()=>new Promise<void>(resolve=>{
        const clear=()=>{observer.disconnect();clearTimeout(timer);resolve();};
        const observer=new MutationObserver(()=>{
          if(document.querySelector(`[data-meta-hero-content="${hero.slug}"]`))clear();
        });
        observer.observe(document.getElementById("site-content")??document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-meta-hero-content"]});
        const timer=setTimeout(()=>{motion.skipTransition();clear();},1500);
        router.push(href,{scroll:false});
      }));
      void motion.finished.catch(()=>{}).finally(()=>{
        if(token===flight)delete root.dataset.heroFlight;
      });
    }}>
    {direction==="previous"&&<Arrow size={19} aria-hidden />}
    <span className="hidden max-w-36 truncate font-display text-xs font-bold uppercase tracking-wider min-[550px]:inline">{hero.name}</span>
    {direction==="next"&&<Arrow size={19} aria-hidden />}
  </Link>;
}
