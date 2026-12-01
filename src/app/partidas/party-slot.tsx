// Uma vaga da party na lista da /partidas: a arte larga do herói, a foto de quem jogou num selo no canto
// (anel dourado no PPA) e o nome embaixo. O herói de quem não tem conta no site mostra o nome do herói,
// apagado; quem jogou sem herói achado fica com a vaga vazia e a foto.

import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import { getHeroById } from "@/lib/queries/heroes";
import type { PartySlot } from "@/lib/loja/fila/party-slots";
import type { PartyPlayer } from "@/lib/loja/fila/party-matches";

const TILE = "flex w-[84px] flex-col items-center gap-2";

export function PartySlotTile({ slot, locale }: { slot: PartySlot<PartyPlayer>; locale: string }) {
  const hero = slot.heroId ? getHeroById(slot.heroId) : null;
  const heroName = hero ? (locale === "pt" ? hero.name_pt : hero.name_en) : null;
  const { player } = slot;
  const title = [player?.name, heroName].filter(Boolean).join(" · ");
  const body = (
    <>
      <span className="relative block h-[47px] w-[84px]">
        {hero ? (
          // Com jogador, o nome embaixo é o dele e o herói fica no texto da imagem; sem jogador, o nome embaixo já é o do herói.
          <Image src={hero.image_full} alt={player ? (heroName ?? "") : ""} width={84} height={47} unoptimized className="size-full rounded-sm object-cover" />
        ) : (
          <span className="block size-full rounded-sm border border-border-subtle bg-bg-elevated" />
        )}
        {player && (
          <span className="absolute -bottom-2 -right-2">
            <UserAvatar src={player.avatarUrl ?? undefined} alt="" fallback={player.name.slice(0, 2)} size="xs" className={cn("ring-2", player.owner ? "ring-gold" : "ring-bg-base")} />
          </span>
        )}
      </span>
      <span className={cn("w-full truncate text-center font-body text-xs transition-colors", player ? "text-text-body group-hover:text-text-display" : "text-text-faded")}>
        {player?.name ?? heroName}
      </span>
    </>
  );
  if (!player) {
    return (
      <div title={title} className={TILE}>
        {body}
      </div>
    );
  }
  return (
    <Link href={`/perfil/u/${player.userId}`} title={title} className={cn(TILE, "group rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-display")}>
      {body}
    </Link>
  );
}
