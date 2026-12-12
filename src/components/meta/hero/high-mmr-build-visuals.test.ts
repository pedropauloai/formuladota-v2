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
  expect(html).toContain("/dota/talentos-hud/bg_all_off.png");
  expect(html).toContain("Árvore de talentos");
  expect(html).not.toContain("Pontos de talento separados");
  expect(html.match(/data-meta-talent-level=/g)).toHaveLength(4);
  expect(html).toContain("Escolhido:");
});

it("usa os pips originais e não marca o segundo talento do mesmo nível", () => {
  const html = renderToStaticMarkup(createElement(CompactTalentTree,{ids:[1266,6152,7898,1797],heroId:34,en:false}));
  for (const [level, side] of [[10,"left"],[15,"right"],[25,"left"]]) {
    expect(html).toContain(`data-talent-level="${level}" data-pick="${side}"`);
    expect(html).toContain(`/dota/talentos-hud/pip${level}.png`);
  }
  expect(html).not.toContain('data-talent-level="20"');
  expect(html).not.toContain('data-pick="both"');
  expect(html.match(/data-talent-level="25"/g)).toHaveLength(1);
});
it("não ilumina os dois ramos na árvore expandida", () => {
  const html = renderToStaticMarkup(createElement(SkillProgression,{ids:[7898,1797],heroId:34,en:false,fullTree:true}));
  expect(html.match(/Escolhido:/g)).toHaveLength(1);
});
it("mostra os quatro níveis até para Bex e Bogg", () => {
  const str = renderToStaticMarkup(createElement(SkillProgression,{ids:[],heroId:150,en:false,fullTree:true}));
  expect(str.match(/data-meta-talent-level=/g)).toHaveLength(4);
  expect(str).toContain("Horrores Cósmicos");
});
