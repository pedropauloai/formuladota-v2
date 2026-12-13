"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Box, ChevronLeft, ChevronRight, RotateCcw, X } from "lucide-react";
import type { HeroScene } from "./hero-stage-renderer";
import styles from "./hero-stage.module.css";

type State="poster"|"loading"|"ready"|"failed";

export function TinkerStage({poster,en}:{poster:string;en:boolean}) {
  const [mode,setMode]=useState<State>("poster");
  const [request,setRequest]=useState(0);
  const host=useRef<HTMLDivElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const scene=useRef<HeroScene|null>(null);
  const manual=useRef(false);
  const drag=useRef<{id:number;x:number}|null>(null);
  const ready=mode==="ready";
  const words=en?{
    stage:"Hero view", view:"View in 3D", loading:"Loading 3D", left:"Turn left", right:"Turn right",
    reset:"Reset view", close:"Close 3D", failed:"3D unavailable", retry:"Retry 3D", hint:"Drag to rotate",
  }:{
    stage:"Vista do herói", view:"Ver em 3D", loading:"Carregando 3D", left:"Girar à esquerda", right:"Girar à direita",
    reset:"Voltar à posição inicial", close:"Fechar 3D", failed:"3D indisponível", retry:"Tentar 3D", hint:"Arraste para girar",
  };

  useEffect(()=>{
    const node=stage.current;
    if(!node || !window.matchMedia("(min-width: 900px) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const connection=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection;
    if(connection?.saveData)return;
    let timer:number|undefined;
    const io=new IntersectionObserver(([entry])=>{
      if(!entry?.isIntersecting)return;
      io.disconnect();
      timer=window.setTimeout(()=>{ if(!manual.current){setMode("loading");setRequest(n=>n||1);} },650);
    },{threshold:0.15});
    io.observe(node);
    return ()=>{io.disconnect();if(timer!==undefined)clearTimeout(timer);};
  },[]);

  useEffect(()=>{
    if(!request || !host.current)return;
    const node=host.current, ac=new AbortController();
    let created:HeroScene|undefined;
    const fail=()=>{if(!ac.signal.aborted)setMode("failed");};
    void import("./hero-stage-renderer").then(async({createTinkerScene})=>{
      if(ac.signal.aborted)return;
      created=await createTinkerScene(node,ac.signal,fail);
      if(ac.signal.aborted){created.dispose();return;}
      scene.current=created;setMode("ready");
    }).catch(fail);
    return ()=>{ac.abort();created?.dispose();scene.current=null;drag.current=null;};
  },[request]);

  const toggle=()=>{
    manual.current=true;
    if(ready||mode==="loading"){setRequest(0);setMode("poster");}
    else {setMode("loading");setRequest(n=>n+1);}
  };
  const down=(e:PointerEvent<HTMLDivElement>)=>{
    if(!ready||e.button!==0)return;
    drag.current={id:e.pointerId,x:e.clientX};e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move=(e:PointerEvent<HTMLDivElement>)=>{
    if(drag.current?.id!==e.pointerId)return;
    scene.current?.turn((e.clientX-drag.current.x)*0.014);drag.current.x=e.clientX;
  };
  return <div className={styles.stage} data-hero-stage={mode} role="group" aria-label={words.stage} ref={stage}>
    <div className={styles.grid} aria-hidden="true"/>
    <div className={styles.pad} aria-hidden="true"/>
    <Image src={poster} width={512} height={288} alt="" unoptimized className={styles.poster} aria-hidden="true"/>
    <div className={styles.viewport} ref={host} aria-hidden="true" onPointerDown={down} onPointerMove={move}
      onLostPointerCapture={()=>{drag.current=null;}} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}/>
    <div className={styles.caption} aria-live="polite">
      <span className={styles.signal} aria-hidden="true"/>
      {mode==="loading"?words.loading:mode==="failed"?words.failed:ready?"3D":"2D"}
      {ready&&<span className={styles.hint}>{words.hint}</span>}
    </div>
    <div className={styles.controls}>
      {ready&&<>
        <button type="button" aria-label={words.left} title={words.left} onClick={()=>scene.current?.turn(-Math.PI/8)}><ChevronLeft size={16}/></button>
        <button type="button" aria-label={words.right} title={words.right} onClick={()=>scene.current?.turn(Math.PI/8)}><ChevronRight size={16}/></button>
        <button type="button" aria-label={words.reset} title={words.reset} onClick={()=>scene.current?.reset()}><RotateCcw size={15}/></button>
      </>}
      <button type="button" className={styles.toggle} onClick={toggle} aria-label={ready||mode==="loading"?words.close:mode==="failed"?words.retry:words.view}>
        {ready||mode==="loading"?<X size={15}/>:<><Box size={15}/>{mode==="failed"?words.retry:words.view}</>}
      </button>
    </div>
  </div>;
}
