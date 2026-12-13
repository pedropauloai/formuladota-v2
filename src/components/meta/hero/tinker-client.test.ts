import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect,it } from "vitest";
import { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";
import { TinkerClient } from "./tinker-client";

it("mostra identidade, atributos, build e navegação sem baixar mídia no HTML inicial",()=>{
  const html=renderToStaticMarkup(createElement(TinkerClient,{
    poster:"/placeholder.png",patch:"7.42a",en:false,role:"Mid",count:"8 partidas confirmadas",
    build:tinkerBlueprint(34,2,"7.42a"),
    buildTab:createElement("a",{href:"#build"},"Build"),matchesTab:createElement("a",{href:"#partidas"},"Partidas"),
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
