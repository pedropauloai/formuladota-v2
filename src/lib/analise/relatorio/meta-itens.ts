// Os itens núcleo da build da faixa (a ficha do herói no /meta, dota_hero_week) no formato que a regra do item atrasado
// lê: a chave do item e o minuto mediano da primeira compra. Núcleo é o item comprado em mais da metade das partidas.

import type { HeroBuild } from "@/lib/dota/hero-meta/assemble";
import { CORE_SHARE, PHASES } from "@/lib/dota/hero-meta/assemble-items";
import { itemKey } from "@/lib/dota/hero-meta/catalogs";
import type { MetaItem } from "./tipos";

export function metaItensDaBuild(build: HeroBuild): MetaItem[] {
  const itens = [
    ...PHASES.flatMap((fase) => build.phases[fase].filter((i) => i.core).map((i) => ({ itemId: i.itemId, minuto: i.minute, parte: i.share }))),
    ...build.boots.filter((b) => b.share >= CORE_SHARE).map((b) => ({ itemId: b.itemId, minuto: b.minute, parte: b.share })),
  ];
  return itens
    .flatMap((i) => {
      const chave = itemKey(i.itemId);
      return chave ? [{ chave, minuto: i.minuto, parte: i.parte }] : [];
    })
    .sort((a, b) => a.minuto - b.minuto || b.parte - a.parte);
}
