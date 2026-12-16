import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { backgroundFor, equipCosmetic, getProfileThemeOptions, readTheme, THEMES, unequipSlot } from "../../../../scripts/cosmeticos/previa-fundos/fixture";

it("preserva os três cenários, acrescenta dois originais e não usa equipamentos reais", async () => {
  const opcoes = await getProfileThemeOptions();
  expect(opcoes.map((item) => item.id)).toEqual([
    "vigilia-do-rio", "estandarte-da-forja", "orrerio-do-eclipse", "portal-das-mares", "bosque-do-ocaso",
  ]);
  expect(new Set(opcoes.map((item) => item.rarity))).toEqual(new Set(["comum", "raro", "epico", "lendario"]));
  for (const item of opcoes) {
    const arquivo = `/cosmeticos/fundos/${item.id}.svg`;
    expect(backgroundFor(item.id)).toBe(`url("${arquivo}")`);
    const svg = readFileSync(`public${arquivo}`, "utf8");
    expect(svg.length).toBeLessThan(36_000);
    expect(svg).not.toMatch(/<(?:script|animate|image|foreignObject)\b|href="(?!#)/i);
    await equipCosmetic(item.id);
    expect(readTheme()?.id).toBe(item.id);
    expect((await getProfileThemeOptions()).filter((o) => o.equipped)).toHaveLength(1);
  }
  expect(await equipCosmetic("../fora")).toEqual({ success: false });
  expect(backgroundFor("../fora")).toBeNull();
  await unequipSlot("profile_theme");
  expect(readTheme()).toBeNull();
  await equipCosmetic(THEMES[0].id);
});
