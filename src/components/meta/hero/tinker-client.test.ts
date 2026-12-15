import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect,it,vi } from "vitest";
import { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";
import { HeroClient } from "./tinker-client";
import { HeroClientFrame } from "./tinker-client-frame";

vi.mock("@/i18n/navigation",()=>({Link:(props:{href:string;className?:string;children?:import("react").ReactNode})=>createElement("a",props)}));

it("mostra identidade, atributos, build e navegação sem baixar mídia no HTML inicial",()=>{
  const scene=createElement(HeroClient,{
    heroId:34,name:"Tinker",render:null,poster:"/placeholder.png",patch:"7.42a",en:false,role:"Mid",count:"8 partidas confirmadas",
    build:tinkerBlueprint(34,2,"7.42a"),
    report:null,
  });
  const frameProps = {slug:"tinker",en:false,page:1,position:2,roles:null,build:"Build do herói",matches:"Histórico",children:scene};
  const html=renderToStaticMarkup(createElement(HeroClientFrame,frameProps));
  expect(html).toContain('data-client-media="poster"');
  expect(html).toContain("Visão geral");
  expect(html).toContain("Primeiras compras");
  expect(html).toContain('alt="Bottle"');
  expect(html).toContain("Inteligência");
  expect(html).toContain('href="#partidas"');
  expect(html.indexOf('aria-label="Seções do herói"')).toBeLessThan(html.indexOf("data-hero-panel-layer"));
  expect(html).toMatch(/hidden="" data-hero-panel-layer/);
  expect(html).toContain('data-hero-panel-scroll="true" tabindex="-1" role="region" aria-labelledby="tinker-detail-title"');
  expect(html).not.toContain("<dialog");
  expect(html).not.toMatch(/<canvas|\.webm|Arraste para girar|XP/);
});

it("o layout de outro herói não repete atributos nem compras do Tinker",()=>{
  const html=renderToStaticMarkup(createElement(HeroClient,{
    heroId:19,name:"Tiny",render:null,poster:"/tiny.png",patch:"7.42a",en:false,
    role:"Mid",count:"1 partida confirmada",build:null,observed:{opening:[16],items:[1]},report:null,
  }));
  expect(html).toContain("Tiny");
  expect(html).toContain("Itens das partidas");
  expect(html).not.toMatch(/Ficha: Tinker|alt="Bottle"|>600<|\.webm/);
});
