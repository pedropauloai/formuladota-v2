import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect,it,vi } from "vitest";
import { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";
import { TinkerClient } from "./tinker-client";
import { TinkerClientFrame } from "./tinker-client-frame";

vi.mock("@/i18n/navigation",()=>({Link:(props:{href:string;className?:string;children?:import("react").ReactNode})=>createElement("a",props)}));

it("mostra identidade, atributos, build e navegação sem baixar mídia no HTML inicial",()=>{
  const scene=createElement(TinkerClient,{
    poster:"/placeholder.png",patch:"7.42a",en:false,role:"Mid",count:"8 partidas confirmadas",
    build:tinkerBlueprint(34,2,"7.42a"),
    report:null,
  });
  const frameProps = {en:false,page:1,position:2,roles:null,build:"Build do herói",matches:"Histórico",children:scene};
  const html=renderToStaticMarkup(createElement(TinkerClientFrame,frameProps));
  expect(html).toContain('data-client-media="poster"');
  expect(html).toContain("Visão geral");
  expect(html).toContain("Primeiras compras");
  expect(html).toContain('alt="Bottle"');
  expect(html).toContain("Inteligência");
  expect(html).toContain('href="#partidas"');
  expect(html.indexOf('aria-label="Seções do herói"')).toBeLessThan(html.indexOf("data-hero-panel-layer"));
  expect(html).toMatch(/hidden="" data-hero-panel-layer/);
  expect(html).not.toContain("<dialog");
  expect(html).not.toMatch(/<canvas|\.webm|Arraste para girar|XP/);
});
