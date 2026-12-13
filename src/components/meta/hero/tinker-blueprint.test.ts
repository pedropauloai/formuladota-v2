import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { tinkerBlueprint } from "@/lib/dota/hero-meta/tinker-blueprint";
import { TinkerBlueprint } from "./tinker-blueprint";

it("mostra a rota de compras completa sem contagens da amostra",()=>{
  const html=renderToStaticMarkup(createElement(TinkerBlueprint,{build:tinkerBlueprint(34,2,"7.42a")!,en:false}));
  expect(html.match(/alt="Iron Branch"/g)).toHaveLength(3);
  expect(html.match(/data-starting-slot=/g)).toHaveLength(6);
  expect(html).toContain('data-blueprint-item="41"');
  expect(html).toContain("Itens situacionais");
  expect(html).toContain('data-skill-level="18" data-skill-id="5153"');
  expect(html).toContain('data-skill-level="22" data-skill-id="730"');
  expect(html.match(/data-meta-talent-selected=/g)).toHaveLength(4);
  expect(html).not.toMatch(/Compras registradas|partidas com build|Amostra pequena|Sugestão do guia/);
});
