import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { InitialPurchases, SkillProgression } from "./high-mmr-build-visuals";

it("mostra seis espaços sem simular itens que o registro não trouxe", () => {
  const html = renderToStaticMarkup(createElement(InitialPurchases,{ids:[16,20,38],en:false}));
  expect(html.match(/data-starting-slot=/g)).toHaveLength(6);
  expect(html.match(/<img/g)).toHaveLength(3);
});

it("não esconde compras iniciais a partir da sétima", () => {
  const html = renderToStaticMarkup(createElement(InitialPurchases,{ids:[16,16,16,20,20,38,16],en:false}));
  expect(html.match(/data-starting-slot=/g)).toHaveLength(6);
  expect(html.match(/<img/g)).toHaveLength(7);
  expect(html).toContain("Outras compras no início");
});

it("renderiza o ícone oficial e separa os talentos dos pontos das habilidades", () => {
  const html = renderToStaticMarkup(createElement(SkillProgression,{ids:[5150,1266],heroId:34,en:false,fullTree:true}));
  expect(html).toContain("icons/talents.svg");
  expect(html).toContain("Árvore de talentos");
  expect(html).toContain("10, 15, 20, 25, 27, 28, 29, 30");
  expect(html).toContain("Escolhido:");
});
