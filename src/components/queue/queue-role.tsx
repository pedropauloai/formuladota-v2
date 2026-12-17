import Image from "next/image";
import { useTranslations } from "next-intl";
import type { QueueRole, RoleDemand } from "@/app/queue/actions";
import { POSITION_ICON } from "@/lib/dota/hero-assets";
import { ROLES, type QueuePosition } from "@/lib/queue/constants";

// Tons dos PNGs do Meta. Nos suportes vale o detalhe colorido, não a base cinza.
// O fundo opaco bg-deep mantém contraste >= 4,8:1 mesmo sobre o efeito da busca.
const POSITION_INK: Record<QueuePosition, string> = {
  "1": "#6978dc",
  "2": "#518998",
  "3": "#f49d2b",
  "4": "#ca5c59",
  "5": "#90c7b6",
};

// Um jogador flexível oferece várias funções, mas só ocupa uma vaga no total.
export function roleOffers(players: { roles?: QueueRole[] }[]): RoleDemand {
  const offers: RoleDemand = {
    safelane: 0, midlane: 0, offlane: 0, support: 0, support_dedicated: 0,
  };
  for (const player of players) {
    for (const role of player.roles ?? []) {
      if (Object.hasOwn(offers, role)) offers[role] += 1;
    }
  }
  return offers;
}

export function QueueRoleIcon({ pos, size, label = "" }: {
  pos: QueuePosition; size: number; label?: string;
}) {
  return (
    <Image
      src={POSITION_ICON[pos]}
      alt={label}
      title={label || undefined}
      width={size}
      height={size}
      className="shrink-0 object-contain"
      unoptimized
    />
  );
}

export function QueueRoleCount({ pos, count, target }: {
  pos: QueuePosition; count: number; target?: number;
}) {
  return (
    <span
      className="inline-flex min-w-5 shrink-0 justify-center rounded-sm bg-bg-deep px-1 font-display text-sm font-bold leading-5 tabular-nums"
      style={{ color: POSITION_INK[pos] }}
    >
      {count}{target != null && `/${target}`}
    </span>
  );
}

export function QueueRoleTotals({ offers }: { offers: RoleDemand }) {
  const t = useTranslations("playMenu");
  return (
    <ul className="mb-2 flex flex-wrap items-center justify-between gap-1">
      {ROLES.map(({ id, pos, key }) => (
        <li key={id} className="flex items-center gap-1" title={`${t(key)}: ${t("roleDemandTitle", { count: offers[id] })}`}>
          <QueueRoleIcon pos={pos} size={16} label={t(key)} />
          <QueueRoleCount pos={pos} count={offers[id]} />
        </li>
      ))}
    </ul>
  );
}
