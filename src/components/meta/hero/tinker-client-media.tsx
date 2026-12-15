"use client";

import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import styles from "./tinker-client.module.css";
import { HeroPanelOpen } from "./tinker-client-frame";
import { heroAutoplayAllowed, heroSectionFromHash } from "./hero-panel-state";

// Portal oficial tem renders WebM transparentes e retratos estáticos independentes.
export function HeroClientMedia({poster,render,en}:{poster:string;render:string|null;en:boolean}){
  const occluded=useContext(HeroPanelOpen);
  const [requested,setRequested]=useState(false);
  const [frame,setFrame]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [failed,setFailed]=useState(false);
  const container=useRef<HTMLDivElement>(null);
  const media=useRef<HTMLVideoElement>(null);
  const visible=useRef(false);
  const wants=useRef(true);
  const manual=useRef(false);
  const update=useCallback(()=>{
    const video=media.current;
    if(!video)return;
    if(visible.current && !document.hidden && wants.current && !occluded && heroSectionFromHash(window.location.hash) === null) void video.play().catch(()=>setPlaying(false));
    else video.pause();
  },[occluded]);

  useEffect(()=>{ update(); },[update]);

  useEffect(()=>{
    const node=container.current;
    if(!node)return;
    const large=window.matchMedia("(min-width: 900px) and (pointer:fine)");
    const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
    const economy=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData;
    const canAutoRequest=()=>heroAutoplayAllowed(
      window.location.hash,occluded,visible.current,large.matches,reduce.matches,economy,manual.current,document.hidden,
    );
    let timer:number|undefined;
    const io=new IntersectionObserver(([entry])=>{
      visible.current=entry?.isIntersecting??false;
      if(timer!==undefined)window.clearTimeout(timer);
      // Build e Partidas cobrem a cena; não inicie o download automático atrás do painel.
      if(render&&canAutoRequest()){
        timer=window.setTimeout(()=>{
          if(canAutoRequest())setRequested(true);
        },700);
      }
      update();
    },{threshold:0.15});
    const onPreference=()=>{
      if(reduce.matches&&!manual.current){wants.current=false;update();}
    };
    io.observe(node);
    document.addEventListener("visibilitychange",update);
    reduce.addEventListener("change",onPreference);
    return ()=>{
      io.disconnect();if(timer!==undefined)window.clearTimeout(timer);
      document.removeEventListener("visibilitychange",update);
      reduce.removeEventListener("change",onPreference);
    };
  },[render,update,occluded]);

  const toggle=()=>{
    manual.current=true;
    if(failed){setFailed(false);setFrame(false);wants.current=true;setRequested(true);return;}
    if(!requested){wants.current=true;setRequested(true);return;}
    wants.current=media.current?.paused??true;
    update();
  };

  return <div ref={container} className={styles.media} data-client-media={failed?"poster":playing?"playing":frame?"paused":requested?"loading":"poster"}>
    <Image src={poster} width={512} height={288} alt="" aria-hidden="true" className={styles.poster} unoptimized priority />
    {render&&requested&&!failed&&<video className={styles.video} ref={media} src={render} playsInline muted loop preload="auto"
      aria-hidden="true" onCanPlay={update} onPlaying={()=>{setFrame(true);setPlaying(true);}} onPause={()=>setPlaying(false)}
      onError={()=>{setFrame(false);setPlaying(false);setFailed(true);setRequested(false);}} />}
    {render && <button type="button" className={styles.motion} onClick={toggle}
      aria-label={playing?(en?"Pause hero animation":"Pausar animação do herói"):(en?"Animate hero":"Animar herói")}>
      {playing?<Pause size={14}/>:<Play size={14}/>}
      {playing?(en?"Pause":"Pausar"):(en?"Animate":"Animar")}
    </button>}
  </div>;
}
