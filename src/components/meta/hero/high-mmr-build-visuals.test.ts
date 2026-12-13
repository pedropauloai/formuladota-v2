import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import heroCatalog from "@/data/dota-hero-abilities.json";
import { CompactTalentTree, InitialPurchases, ObservedSkills, SkillProgression } from "./high-mmr-build-visuals";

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
  for (const [level, side] of [[10,"right"],[15,"left"],[25,"right"]]) {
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

it("não promete uma ordem repetida se só observou talentos", () => {
  const html = renderToStaticMarkup(createElement(ObservedSkills, { talentIds: [7898], heroId: 34, en: false }));
  expect(html).toContain(">Talentos<");
  expect(html).not.toContain("Ordem de habilidades mais repetida");
  expect(html.match(/data-meta-talent-level=/g)).toHaveLength(4);
  expect(html.match(/Escolhido:/g)).toHaveLength(1);
});

it("exibe a ordem e a contagem quando ela realmente se repete", () => {
  const html = renderToStaticMarkup(createElement(ObservedSkills, {
    order: [5150, 5152], talentIds: [7898], detail: "2/5 partidas", heroId: 34, en: false,
  }));
  expect(html).toContain("Ordem de habilidades mais repetida");
  expect(html).toContain("2/5 partidas");
  expect(html.match(/Escolhido:/g)).toHaveLength(1);
});

it("não adivinha o nível 25 da build quando a amostra só traz talentos anteriores", () => {
  const html = renderToStaticMarkup(createElement(ObservedSkills, {
    heroId: 34, en: false, order: [5150, 5152], talentIds: [1675, 6152, 413],
  }));
  expect(html).toContain('data-meta-talent-level="25" data-meta-talent-choice="unrecorded"');
  expect(html).toContain("Nível 25 sem escolha registrada");
  expect(html.match(/data-meta-talent-selected=/g)).toHaveLength(3);
});

it("confere os dois lados de nível 25 de todos os heróis do catálogo", () => {
  for (const [heroId, entry] of Object.entries(heroCatalog)) {
    const pair = entry.talents.filter(([, level]) => level === 25).map(([id]) => id!);
    expect(new Set(pair).size, "herói " + heroId).toBe(2);
    for (const [index, id] of pair.entries()) {
      const side = index === 0 ? "left" : "right";
      const skills = [id, pair[1 - index]!];
      const expanded = renderToStaticMarkup(createElement(ObservedSkills, { heroId: Number(heroId), en: false, talentIds: skills }));
      expect(expanded).toContain('data-meta-talent-level="25" data-meta-talent-choice="recorded"');
      expect(expanded.match(/data-meta-talent-selected=/g)).toHaveLength(1);
      expect(expanded).toContain('data-meta-talent-selected="' + side + '"');
      expect(expanded).not.toContain("Nível 25 sem escolha registrada");
      const compact = renderToStaticMarkup(createElement(CompactTalentTree, { heroId: Number(heroId), en: false, ids: skills }));
      expect(compact.match(/data-talent-level="25"/g)).toHaveLength(1);
      expect(compact).toContain('data-talent-level="25" data-pick="' + side + '"');
    }
  }
});

it("exibe Rearm à esquerda e não coloca dica de navegador no ícone de partida", () => {
  const full = renderToStaticMarkup(createElement(SkillProgression, { ids: [1797], heroId: 34, en: false, fullTree: true }));
  expect(full).toMatch(/data-meta-talent-selected="left"[^>]*>[\s\S]*?-0,25 s de tempo de canalização do Rearm/);
  expect(full).not.toContain("Desarme");
  const compact = renderToStaticMarkup(createElement(CompactTalentTree, { ids: [1797], heroId: 34, en: false }));
  expect(compact).toContain('data-talent-level="25" data-pick="left"');
  expect(compact).toContain('tabindex="0"');
  expect(compact).not.toContain('title=');
});

it("build sugerida preenche 25, sem marcar escolha inexistente numa partida", () => {
  const ids=[1675,6152,413];
  const guide=renderToStaticMarkup(createElement(ObservedSkills,{
    talentIds:ids,heroId:34,en:false,recommendations:[{tier:25,id:1797,source:"guide"}],
  }));
  expect(guide.match(/data-meta-talent-selected=/g)).toHaveLength(4);
  expect(guide).toContain('data-meta-talent-level="25" data-meta-talent-choice="suggested"');
  expect(guide).toContain('data-meta-talent-selected="left" data-meta-talent-source="guide"');
  expect(guide).toContain("Sugestão do guia");
  expect(guide).not.toContain("Nível 25 sem escolha registrada");
  const match=renderToStaticMarkup(createElement(CompactTalentTree,{ids,heroId:34,en:false}));
  expect(match).not.toContain('data-talent-level="25"');
});
