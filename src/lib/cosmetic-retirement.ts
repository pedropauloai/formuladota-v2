// Slugs estáveis da migração 082. Não altera posse nem a leitura do que já está equipado.
const RETIRED_COSMETIC_SLUGS = new Set([
  "theme_css_neutral",
  "theme_css_radiant",
  "theme_css_dire",
  "theme_css_immortal",
]);

export function isRetiredCosmetic(slug: string): boolean {
  return RETIRED_COSMETIC_SLUGS.has(slug);
}
