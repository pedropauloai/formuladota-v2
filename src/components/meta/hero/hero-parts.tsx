// Peças sem estado da ficha do herói: ícone de item e de habilidade e o título de painel. Os ícones levam a dica
// no mouse do site (src/lib/dota/dicas): a ficha não desenha dica própria. Ícone dentro de link não leva o foco
// do teclado (focavel: false), para o link continuar sendo uma parada só.

import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { getItemById, itemImageUrl } from "@/lib/queries/items";
import { abilityImageUrl, getAbilityById } from "@/lib/queries/abilities";
import heroTextCatalog from "@/data/dota-hero-text-pt.json";
import { dicaHabilidade, dicaItem, dicaTalento } from "@/lib/dota/dicas/alvo";

const HERO_TEXT = heroTextCatalog as Record<string, { abilities: Record<string, string>; talents: Record<string, string> }>;

/** Nome oficial em português da habilidade (do datafeed da Valve), ou o do catálogo em inglês. */
export function abilityName(heroId: number, abilityId: number): string {
  return HERO_TEXT[String(heroId)]?.abilities[String(abilityId)] ?? getAbilityById(abilityId)?.dname ?? "";
}

/** Texto oficial em português do talento, com o número no lugar. */
export function talentText(heroId: number, talentId: number): string | null {
  return HERO_TEXT[String(heroId)]?.talents[String(talentId)] ?? null;
}

const ITEM_SIZE = { md: "h-[33px] w-[45px]", sm: "h-[22px] w-[30px]", xs: "h-[18px] w-[24px]" } as const;

/** Ícone do item no retângulo do cliente; o do núcleo (mais da metade compra) ganha a borda dourada. */
export function ItemIcon({
  id,
  size = "md",
  core = false,
  inLink = false,
  className,
}: {
  id: number;
  size?: keyof typeof ITEM_SIZE;
  core?: boolean;
  inLink?: boolean;
  className?: string;
}) {
  const item = getItemById(id);
  const url = itemImageUrl(id);
  const box = cn("block shrink-0 rounded-sm", ITEM_SIZE[size], core ? "ring-1 ring-gold shadow-[0_0_10px_-2px_var(--color-gold)]" : "ring-1 ring-white/10", className);
  if (!item || !url) return <span aria-hidden="true" className={cn(box, "bg-bg-deep/60")} />;
  return (
    <span {...dicaItem(item.name, { focavel: !inLink })} className="shrink-0 rounded-sm">
      <Image src={url} alt={item.dname} width={45} height={33} unoptimized className={cn(box, "object-cover")} />
    </span>
  );
}

/** Ícone da habilidade; o talento (sem ícone na CDN) vira a marca de talento da árvore do cliente. */
export function AbilityIcon({ heroId, id, size = 32, talentLabel }: { heroId: number; id: number; size?: number; talentLabel?: string }) {
  const ability = getAbilityById(id);
  const url = abilityImageUrl(id);
  const style = { width: size, height: size };
  if (ability?.name.startsWith("special_bonus") || !url) {
    return (
      <span
        {...(ability ? dicaTalento(heroId, ability.name) : {})}
        title={talentText(heroId, id) ?? talentLabel}
        style={style}
        className="inline-flex shrink-0 items-center justify-center rounded-sm border border-gold/50 bg-gold/10 font-display-condensed text-sm leading-none text-gold"
      >
        <span aria-hidden="true">T</span>
        <span className="sr-only">{talentText(heroId, id) ?? talentLabel}</span>
      </span>
    );
  }
  return (
    <span {...dicaHabilidade(ability?.name)} className="shrink-0 rounded-sm">
      <Image src={url} alt={abilityName(heroId, id)} width={size} height={size} unoptimized style={style} className="block rounded-sm ring-1 ring-white/10" />
    </span>
  );
}

/** Título de painel no tom do cliente: Teko em caixa alta, com o complemento pequeno ao lado. */
export function PanelTitle({ children, aside, as: Tag = "h2" }: { children: ReactNode; aside?: ReactNode; as?: "h2" | "h3" }) {
  return (
    <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border-subtle px-3 py-2">
      <Tag className="font-display-condensed text-xl uppercase leading-none tracking-[0.06em] text-text-display">{children}</Tag>
      {aside && <span className="font-body text-xs text-text-faded">{aside}</span>}
    </header>
  );
}
