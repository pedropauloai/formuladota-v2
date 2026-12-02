// O nome do herói no endereço da ficha ("Nature's Prophet" vira "natures-prophet"). Sem o catálogo: serve no
// navegador (a tabela do /meta) sem levar a lista de heróis junto.

import type { Faixa } from "./faixas";

export function heroSlug(nameEn: string): string {
  return nameEn
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** A ficha do herói na mesma faixa (e na função, quando a lista é de uma função só). */
export function heroPageHref(name: string, faixa: Faixa, role: string): string {
  const position = role === "all" ? "" : `position=${role}&`;
  return `/meta/${heroSlug(name)}?${position}faixa=${faixa}`;
}
