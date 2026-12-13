import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect,it,vi } from "vitest";
import { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";
import { TinkerClient } from "./tinker-client";

vi.mock("@/i18n/navigation",()=>({Link:(props:{href:string;className?:string;children?:import("react").ReactNode})=>createElement("a",props)}));

it("mostra identidade, atributos, build e navegação sem baixar mídia no HTML inicial",()=>{
  const html=renderToStaticMarkup(createElement(TinkerClient,{
    poster:"/placeholder.png",patch:"7.42a",en:false,role:"Mid",count:"8 partidas confirmadas",
    build:tinkerBlueprint(34,2,"7.42a"),
    report:null,roles:null,
  }));
  expect(html).toContain('data-client-media="poster"');
  expect(html).toContain("Visão geral");
  expect(html).toContain("Primeiras compras");
  expect(html).toContain('alt="Bottle"');
  expect(html).toContain("Inteligência");
  expect(html).toContain('href="#partidas"');
  expect(html).not.toMatch(/<canvas|\.webm|Arraste para girar|XP/);
});
