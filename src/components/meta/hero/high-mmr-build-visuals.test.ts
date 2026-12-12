import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CompactTalentTree, InitialPurchases, SkillProgression } from "./high-mmr-build-visuals";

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
  expect(html).not.toContain("Pontos de talento separados");
  expect(html.match(/data-meta-talent-level=/g)).toHaveLength(4);
  expect(html).toContain("Escolhido:");
});

it("marca os lados no ícone e preserva os quatro níveis no histórico", () => {
  const html = renderToStaticMarkup(createElement(CompactTalentTree,{ids:[1266,6152,7898,1797],heroId:34,en:false}));
  for (const [level, side] of [[10,"left"],[15,"right"],[20,"none"],[25,"both"]]) {
    expect(html).toContain(`data-talent-level="${level}" data-pick="${side}"`);
  }
});
it("mostra os quatro níveis até para Bex e Bogg", () => {
  const str = renderToStaticMarkup(createElement(SkillProgression,{ids:[],heroId:150,en:false,fullTree:true}));
  expect(str.match(/data-meta-talent-level=/g)).toHaveLength(4);
  expect(str).toContain("Horrores Cósmicos");
});
