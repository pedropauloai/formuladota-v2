import { describe, expect, it } from "vitest";
import { isRetiredCosmetic } from "./cosmetic-retirement";

describe("retirada de fundos do catálogo", () => {
  it.each(["theme_css_neutral", "theme_css_radiant", "theme_css_dire", "theme_css_immortal"])("retira %s", slug => {
    expect(isRetiredCosmetic(slug)).toBe(true);
  });
  it.each(["bg_dota_01", "theme_css_other", "theme_css_neutral_alt"])("não retira %s", slug => {
    expect(isRetiredCosmetic(slug)).toBe(false);
  });
});
