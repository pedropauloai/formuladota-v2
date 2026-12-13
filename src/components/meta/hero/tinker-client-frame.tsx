"use client";

import { X } from "lucide-react";
import { HeroArrow } from "./hero-arrow";
import type { HeroNeighbors } from "@/lib/dota/hero-meta/url-state";
import { createContext, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import styles from "./tinker-client.module.css";

type Section="build"|"partidas";
export const HeroPanelOpen=createContext(false);
const sectionFromHash=(hash:string):Section|null=>hash==="#build"?"build":hash==="#partidas"?"partidas":null;

export function HeroClientFrame({slug,children,build,matches,en,page,position,roles,neighbors}:{slug:string;children:ReactNode;build:ReactNode;matches:ReactNode;en:boolean;page:number;position:number;roles:ReactNode;neighbors?:HeroNeighbors|null}){
  const frame=useRef<HTMLDivElement>(null);
  const scroller=useRef<HTMLDivElement>(null), trigger=useRef<HTMLElement|null>(null);
  const shown=useRef<Section|null>(null), scrollByPanel=useRef<Partial<Record<Section,number>>>({});
  const panelDepth=useRef(0);
  const metrics=useRef({page,position});
  const [section,setSection]=useState<Section|null>(null);
  const title=section==="partidas"?(en?"Matches":"Partidas"):(en?"Build":"Build");

  useLayoutEffect(()=>{
    const node=frame.current;
    if(!node)return;
    const fit=()=>{
      const height=(window.visualViewport?.height??window.innerHeight)-Math.max(0,node.getBoundingClientRect().top);
      node.style.setProperty("--hero-client-height",Math.max(240,Math.floor(height))+"px");
    };
    window.scrollTo(0,0);
    fit();const ro=new ResizeObserver(fit);
    if(node.parentElement)ro.observe(node.parentElement);
    window.addEventListener("resize",fit);
    window.visualViewport?.addEventListener("resize",fit);
    return ()=>{ro.disconnect();window.removeEventListener("resize",fit);window.visualViewport?.removeEventListener("resize",fit);};
  },[]);

  useEffect(()=>{
    const sync=()=>{
      const next=sectionFromHash(window.location.hash);
      if(shown.current && next!==shown.current && scroller.current){
        scrollByPanel.current[shown.current]=scroller.current.scrollTop;
      }
      panelDepth.current=history.state?.tinkerPanelDepth??0;
      setSection(next);
      if(!next && trigger.current){
        const target=trigger.current;
        requestAnimationFrame(()=>target.focus({preventScroll:true}));
      }
    };
    sync();
    window.addEventListener("hashchange",sync);window.addEventListener("popstate",sync);
    return ()=>{window.removeEventListener("hashchange",sync);window.removeEventListener("popstate",sync);};
  },[]);

  useLayoutEffect(()=>{
    const changedPage=metrics.current.page!==page||metrics.current.position!==position;
    if(changedPage)scrollByPanel.current={};
    metrics.current={page,position};
    shown.current=section;
    if(section){
      if(scroller.current){
        scroller.current.scrollTop=scrollByPanel.current[section]??0;
        scroller.current.focus({preventScroll:true});
      }
    }
  },[section,page,position]);

  function close(){
    if(panelDepth.current>0){
      history.go(-panelDepth.current);
      return;
    }
    if(sectionFromHash(window.location.hash))history.replaceState(null,"",window.location.pathname+window.location.search);
    setSection(null);
    if(trigger.current){const target=trigger.current;requestAnimationFrame(()=>target.focus({preventScroll:true}));}
  }

  function openLink(event:MouseEvent<HTMLDivElement>){
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const link=(event.target as HTMLElement).closest?.("a[href]");
    const next=sectionFromHash(link?.getAttribute("href")??"");
    if(!next)return;
    event.preventDefault();
    if(next===section)return;
    if(!section){
      trigger.current=link as HTMLElement;
      scrollByPanel.current={};
      panelDepth.current=1;
    }else {
      if(scroller.current)scrollByPanel.current[section]=scroller.current.scrollTop;
      if(panelDepth.current>0)panelDepth.current+=1;
    }
    history.pushState({tinkerPanelDepth:panelDepth.current},"","#"+next);
    setSection(next);
  }

  const tabs=[
    {key:null, href:".", label:en?"Overview":"Visão geral"},
    {key:"build",href:"#build",label:"Build"},
    {key:"partidas",href:"#partidas",label:en?"Matches":"Partidas"},
  ] as const;
  return <HeroPanelOpen.Provider value={section!==null}>
    <div ref={frame} className={styles.frame} onClick={openLink}
      onKeyDown={e=>{if(e.key==="Escape" && section && !e.defaultPrevented){e.preventDefault();close();}}}
      data-fixed-hero data-hero-client={slug}>
      <header className={styles.subnav}>
        {neighbors && <HeroArrow hero={neighbors.previous} direction="previous" en={en} className={styles.previousHero}/>}
        {neighbors && <HeroArrow hero={neighbors.next} direction="next" en={en} className={styles.nextHero}/>}
        <nav className={styles.primaryTabs} aria-label={en?"Hero sections":"Seções do herói"}>
          {tabs.map(({key,href,label},i)=><span key={href}>
            {i>0&&<span aria-hidden="true" className={styles.separator}>/</span>}
            {key===null
              ?<button type="button" onClick={section?close:undefined} aria-current={section===null?"page":undefined}>{label}</button>
              :<a href={href} aria-current={section===key?"page":undefined}>{label}</a>}
          </span>)}
        </nav>
      </header>
      <div className={styles.roles}>{roles}</div>
      <div className={styles.viewport}>
        <div className={styles.sceneLayer} inert={section!==null}>{children}</div>
        <div className={styles.panelLayer} hidden={!section} data-hero-panel-layer>
          <button type="button" tabIndex={-1} aria-label={en?"Close details":"Fechar detalhes"} className={styles.sceneShade} data-hero-shade onClick={close}/>
          <section aria-labelledby="tinker-detail-title" className={styles.innerPanel} data-hero-panel data-panel-section={section}>
            <header className={styles.dialogHead}>
              <h2 id="tinker-detail-title">{title}</h2>
              <button type="button" aria-label={en?"Close panel":"Fechar painel"} onClick={close}><X size={20}/></button>
            </header>
            <div ref={scroller} className={styles.dialogScroll} data-hero-panel-scroll tabIndex={-1}>
              <div hidden={section!=="build"}>{build}</div>
              <div hidden={section!=="partidas"}>{matches}</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  </HeroPanelOpen.Provider>;
}
