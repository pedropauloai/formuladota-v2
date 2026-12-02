// Células do placar da visão geral: o jogador (herói com o nível, foto com o anel da conta, medalha, nome e
// posição), o K/D/A, o MMR da partida, o patrimônio com a barra e os itens. Sem estado.

import Image from "next/image";
import { cn } from "@/lib/utils";
import { getItemById } from "@/lib/queries/items";
import { dicaEstatistica, dicaHeroi, dicaItem } from "@/lib/dota/dicas/alvo";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { MvpBadge } from "@/components/ui/mvp-badge";
import { UserHoverCard } from "@/components/profile/user-hover-card";
import { UserAvatar } from "@/components/ui/avatar";
import { SeasonRankMedal } from "@/components/ui/season-rank-medal";
import { RoleIcon } from "@/components/match/role-icon";
import { EMPTY, NUM, fmtK } from "@/components/match/shared";
import type { ScoreboardPlayer } from "@/components/match/match-scoreboard";

// Um lugar de item: o retângulo do cliente; o neutro é redondo, como no jogo.
function ItemSlot({ id, neutral = false }: { id: number | null; neutral?: boolean }) {
  const item = getItemById(id);
  const shape = neutral ? "size-5 rounded-full ring-1 ring-gold/60" : "h-5 w-7 rounded-sm";
  if (!item) return <span data-neutro={neutral || undefined} aria-hidden="true" className={cn("block shrink-0 border border-border-subtle/60 bg-bg-deep/60", shape)} />;
  return (
    <span data-neutro={neutral || undefined} {...dicaItem(item.name)} className={cn("shrink-0", neutral ? "rounded-full" : "rounded-sm")}>
      <Image src={`https://cdn.cloudflare.steamstatic.com${item.img}`} alt={item.dname} width={28} height={20} unoptimized className={cn("block object-cover", shape)} />
    </span>
  );
}

export function ItemRow({ inventory, neutral }: { inventory: number[]; neutral: number | null }) {
  const slots = [...inventory];
  while (slots.length < 6) slots.push(0);
  return (
    <div className="flex items-center gap-0.5">
      {slots.slice(0, 6).map((id, i) => (
        <ItemSlot key={i} id={id || null} />
      ))}
      <span className="mx-1 h-4 w-px bg-border-subtle" aria-hidden="true" />
      <ItemSlot id={neutral} neutral />
    </div>
  );
}

/** O retrato do herói com o nível dele na partida no canto, como no cliente; cada um com a sua dica. */
function HeroPortrait({ p }: { p: ScoreboardPlayer }) {
  return (
    <span className="relative shrink-0">
      {p.heroPortrait ? (
        <span {...dicaHeroi(p.heroId)} className="block rounded-sm">
          <Image src={p.heroPortrait} alt={p.heroName} width={56} height={32} unoptimized className="h-8 w-14 rounded-sm object-cover" />
        </span>
      ) : (
        <span className="block h-8 w-14 rounded-sm bg-bg-elevated" aria-hidden="true" />
      )}
      <span {...dicaEstatistica("level", { focavel: false })} className="absolute bottom-0 left-0 rounded-tr-sm bg-bg-deep/85 px-1 font-display text-[0.65rem] font-bold leading-4 tabular-nums text-gold">
        {p.level}
      </span>
    </span>
  );
}

/** A foto com o anel de XP e o nível da conta; quem não tem conta no site fica só com a foto. */
function AccountAvatar({ p }: { p: ScoreboardPlayer }) {
  const fallback = p.name.slice(0, 2).toUpperCase();
  if (p.accountLevel == null) {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center">
        <UserAvatar src={p.avatar ?? undefined} alt={p.name} fallback={fallback} size="sm" />
      </span>
    );
  }
  return <XpAvatarRing src={p.avatar ?? undefined} alt={p.name} fallback={fallback} level={p.accountLevel} pct={p.accountXpPct} size={28} />;
}

export function PlayerCell({ p, isMvp = false, posLabel }: { p: ScoreboardPlayer; isMvp?: boolean; posLabel?: string }) {
  const inner = (
    <span className="flex min-w-0 items-center gap-2">
      <AccountAvatar p={p} />
      {p.mmr != null && <SeasonRankMedal mmr={p.mmr} position={p.position} size="sm" className="shrink-0" />}
      <span className="min-w-0">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-body text-sm font-semibold text-text-display">{p.name}</span>
          {isMvp && <MvpBadge inline width={30} />}
        </span>
        <span className="flex min-w-0 items-center gap-1.5 font-display text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-text-muted">
          <RoleIcon slot={p.positionSlot} size={14} label={posLabel} />
          <span className="truncate">{p.heroName}</span>
          {p.mmr != null && <span className="shrink-0 tabular-nums text-gold">{p.mmr} MMR</span>}
        </span>
      </span>
    </span>
  );
  // O retrato fica fora do cartão do jogador: o mouse nele mostra o herói.
  return (
    <span className="flex min-w-0 items-center gap-2">
      <HeroPortrait p={p} />
      {p.userId ? (
        <UserHoverCard userId={p.userId} className="flex min-w-0 rounded-sm transition-opacity duration-(--motion-duration-micro) hover:opacity-85">
          {inner}
        </UserHoverCard>
      ) : (
        inner
      )}
    </span>
  );
}

export function KdaCell({ k, d, a }: { k: number; d: number; a: number }) {
  return (
    <td className={cn(NUM, "font-semibold")}>
      <span className="text-play-primary">{k}</span>
      <span className="text-text-faded"> / </span>
      <span className="text-brand-text">{d}</span>
      <span className="text-text-faded"> / </span>
      <span className="text-gold">{a}</span>
    </td>
  );
}

/** O MMR que a partida deu ou tirou; o traço para quem não estava valendo MMR. */
export function MmrCell({ value }: { value: number | null }) {
  if (value == null) return <td className={cn(NUM, "text-text-faded")}>{EMPTY}</td>;
  const up = value >= 0;
  return (
    <td className={cn(NUM, "font-semibold", up ? "text-play-primary" : "text-brand-text")}>
      {up ? "+" : ""}
      {value}
    </td>
  );
}

/** O patrimônio em ouro com a barra do maior do time: a corrida de ouro numa olhada. */
export function NetWorthCell({ value, max }: { value: number; max: number }) {
  const pct = Math.max(4, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  return (
    <td className={NUM}>
      <span className="block text-gold">{fmtK(value)}</span>
      <span className="mt-1 block h-1 w-full overflow-hidden rounded-sm bg-bg-deep">
        <span className="block h-full bg-gold/70" style={{ width: `${pct}%` }} />
      </span>
    </td>
  );
}
