// Uma vaga da party na lista da /partidas: a arte larga do herói, a foto de quem jogou num selo no canto
// (anel dourado no PPA) e o nome embaixo. Quem jogou sem herói achado fica com a vaga vazia e a foto.

import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import { getHeroById } from "@/lib/queries/heroes";
import { dicaHeroi } from "@/lib/dota/dicas/alvo";
import type { PartySlot } from "@/lib/loja/fila/party-slots";
import type { PartyPlayer } from "@/lib/loja/fila/party-matches";

const TILE = "flex w-[84px] flex-col items-center gap-2";

export function PartySlotTile({ slot, locale }: { slot: PartySlot<PartyPlayer>; locale: string }) {
  const hero = slot.heroId ? getHeroById(slot.heroId) : null;
  const heroName = hero ? (locale === "pt" ? hero.name_pt : hero.name_en) : null;
  const { player } = slot;
  return (
    <Link href={`/perfil/u/${player.userId}`} className={cn(TILE, "group rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-display")}>
      <span className="relative block h-[47px] w-[84px]">
        {hero ? (
          <span {...dicaHeroi(slot.heroId, { focavel: false })} className="block size-full rounded-sm">
            <Image src={hero.image_full} alt={heroName ?? ""} width={84} height={47} unoptimized className="size-full rounded-sm object-cover" />
          </span>
        ) : (
          <span className="block size-full rounded-sm border border-border-subtle bg-bg-elevated" />
        )}
        <span className="absolute -bottom-2 -right-2">
          <UserAvatar src={player.avatarUrl ?? undefined} alt="" fallback={player.name.slice(0, 2)} size="xs" className={cn("ring-2", player.owner ? "ring-gold" : "ring-bg-base")} />
        </span>
      </span>
      <span title={player.name} className="w-full truncate text-center font-body text-xs text-text-body transition-colors group-hover:text-text-display">{player.name}</span>
    </Link>
  );
}
