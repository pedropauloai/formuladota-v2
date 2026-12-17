"use client";

import Image from "next/image";
import { useOwnCosmeticPreview } from "@/components/profile/own-cosmetic-preview";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import type { QueueAvatarAppearance } from "@/lib/queue/avatar-appearance";

export function QueuePlayerAvatar({
  player,
  appearance,
  size,
  stack = false,
}: {
  player: {
    userId: string;
    avatar: string | null;
    name: string;
    level: number;
    xpPct: number;
    isTest?: boolean;
  };
  appearance?: QueueAvatarAppearance;
  size: number;
  stack?: boolean;
}) {
  const own = useOwnCosmeticPreview(player.userId);
  const equipped = player.isTest ? undefined : own ?? appearance;
  const ring = equipped?.ring;
  const frame = equipped?.frame;
  if (stack && (!frame || frame.kind === "none") && (!ring || ring.kind === "none")) {
    return player.avatar ? (
      <Image
        src={player.avatar}
        alt=""
        width={size}
        height={size}
        className="size-6 rounded-sm object-cover"
        unoptimized
      />
    ) : <span className="block size-6 rounded-sm bg-bg-elevated" aria-hidden="true" />;
  }
  const avatar = (
    <XpAvatarRing
      src={player.avatar}
      alt={stack ? "" : player.name}
      fallback={player.name.slice(0, 2).toUpperCase()}
      level={player.level}
      pct={player.xpPct}
      size={stack ? size - 10 : size}
      ringVariant={ring}
      frame={frame}
    />
  );
  return stack ? (
    <span className="relative grid size-6 place-items-center" aria-hidden="true">
      {avatar}
    </span>
  ) : avatar;
}
