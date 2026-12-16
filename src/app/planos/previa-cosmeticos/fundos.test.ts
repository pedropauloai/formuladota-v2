import { readFileSync, statSync } from "node:fs";
import { profileThemeThumbCss } from "@/lib/cosmetics";
import { expect, it } from "vitest";
import {
  backgroundFor, equipCosmetic, getProfileThemeOptions, readTheme, THEMES, unequipSlot,
} from "../../../../scripts/cosmeticos/previa-fundos/fixture";

const desenhos = [
  "vigilia-do-rio", "estandarte-da-forja", "orrerio-do-eclipse", "portal-das-mares", "bosque-do-ocaso",
];
const acervo = Array.from({ length: 8 }, (_, i) => `bg_dota_0${i + 1}`);

it("combina cinco fundos originais com as oito capas de Dota 2 não exclusivas de plano", async () => {
  const opcoes = await getProfileThemeOptions();
  expect(opcoes).toHaveLength(13);
  expect(new Set(opcoes.map(({ id }) => id))).toEqual(new Set([...desenhos, ...acervo]));
  for (const raridade of ["comum", "raro", "epico", "lendario"]) {
    expect(opcoes.filter((o) => acervo.includes(o.id) && o.rarity === raridade)).toHaveLength(2);
  }
  const seed = readFileSync("supabase/migrations/082_profile_theme_backgrounds.sql", "utf8");
  for (const item of opcoes.filter(({ id }) => acervo.includes(id))) {
    const linha = seed.split("('").find((linha) => linha.startsWith(item.id + "'"));
    expect(linha).toContain(`'profile_theme', '${item.name.split(" · ")[0]}'`);
    expect(linha).toContain(`'${item.rarity}', 'merito'`);
    expect(linha).toContain(`"/dota/backgrounds/bg-${item.id.slice(-2)}.jpg"`);
  }
});

it("abre a grade sem puxar as capas em tamanho integral", () => {
  for (const id of desenhos) {
    const arquivo = `/cosmeticos/fundos/${id}.svg`;
    expect(backgroundFor(id)).toBe(`url("${arquivo}")`);
    const svg = readFileSync(`public${arquivo}`, "utf8");
    expect(svg.length).toBeLessThan(36_000);
    expect(svg).not.toMatch(/<(?:script|animate|image|foreignObject)\b|href="(?!#)/i);
    expect(profileThemeThumbCss(backgroundFor(id))).toBe(backgroundFor(id));
  }
  for (const id of acervo) {
    const path = `/dota/backgrounds/bg-${id.slice(-2)}.jpg`;
    const thumb = path.replace(".jpg", "-thumb.jpg");
    expect(backgroundFor(id)).toBe(`url("${path}")`);
    expect(profileThemeThumbCss(backgroundFor(id))).toBe(`url("${thumb}")`);
    expect(statSync(`public${thumb}`).size).toBeLessThan(32_000);
    expect(statSync(`public${path}`).size).toBeLessThan(510_000);
  }
  expect(profileThemeThumbCss(null)).toBeNull();
});

it("só alterna a prévia local, com um único fundo por vez e sem caminhos arbitrários", async () => {
  const opcoes = await getProfileThemeOptions();
  for (const item of opcoes) {
    expect((await equipCosmetic(item.id)).success).toBe(true);
    expect(readTheme()?.id).toBe(item.id);
    expect((await getProfileThemeOptions()).filter((o) => o.equipped)).toHaveLength(1);
  }
  expect(await equipCosmetic("../fora")).toEqual({ success: false });
  expect(backgroundFor("../fora")).toBeNull();
  expect(backgroundFor("bg_dota_09")).toBeNull();
  expect(backgroundFor("bg_dota_10")).toBeNull();
  await unequipSlot("profile_theme");
  expect(readTheme()).toBeNull();
  await equipCosmetic(THEMES[0].id);
});
