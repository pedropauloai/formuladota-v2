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
      if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
      const token=++flight, root=document.documentElement;
      const enter=(target:HTMLElement)=>{
        if(token===flight)target.animate(
          [{transform:`translateX(${direction==="next"?16:-16}%)`,opacity:0},{transform:"translateX(0)",opacity:1}],
          {duration:260,easing:"cubic-bezier(.2,.65,.3,1)"},
        );
      };
      function observeDestination(onArrival:(target:HTMLElement)=>void, onExpiry:()=>void){
        const observer=new MutationObserver(()=>{
          const target=document.querySelector<HTMLElement>(`[data-meta-hero-content="${hero.slug}"]`);
          if(!target)return;
          clearTimeout(expiry);observer.disconnect();onArrival(target);
        });
        observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-meta-hero-content"]});
        const expiry=setTimeout(()=>{observer.disconnect();onExpiry();},8000);
      }
      if(!document.startViewTransition){
        observeDestination(enter,()=>{});
        return; // Next Link mantém a navegação no mesmo documento.
      }
      event.preventDefault();
      root.dataset.heroFlight=direction;
      const motion=document.startViewTransition(()=>new Promise<void>(resolve=>{
        let skipped=false;
        const budget=setTimeout(()=>{skipped=true;motion.skipTransition();resolve();},1500);
        observeDestination(target=>{
          clearTimeout(budget);
          if(skipped)enter(target);
          resolve();
        },()=>{clearTimeout(budget);resolve();});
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
