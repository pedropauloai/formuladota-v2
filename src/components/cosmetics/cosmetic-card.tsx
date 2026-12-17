"use client";

// Card de um cosmético na coleção: preview do efeito + estado (equipado/desbloqueado/
// bloqueado) + ação equipar/desequipar. Preview real do efeito por slot.

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, Sparkles, GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import { Raridade } from "./raridade";
import { gravuraDoSelo, SeloEquipado } from "./selo-equipado";
import { panel, plate } from "@/components/v2/plate";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { ShaderSmoke } from "@/components/ui/shader-smoke";
import { equipCosmetic, unequipSlot } from "@/actions/cosmetics";
import { toggleAdminCosmetic } from "@/actions/admin-collection";
import { AdminCosmeticPreview } from "./admin-cosmetic-preview";
import { useToast } from "@/components/ui/toast";
import { useSound } from "@/lib/sound/hooks";
import {
  RARITY_META,
  asRingAsset,
  asSmokeAsset,
  asFrameAsset,
  asBadgeAsset,
  profileThemeCss,
  profileThemeThumbCss,
} from "@/lib/cosmetics";
import type { CollectionItem } from "@/lib/queries/cosmetics";
import { cn } from "@/lib/utils";

// Ícone do badge — componente estático (evita "component created during render").
function BadgeIcon({ name }: { name?: string }) {
  if (name === "GraduationCap") return <GraduationCap size={22} aria-hidden="true" />;
  return <Sparkles size={22} aria-hidden="true" />;
}

/** A prévia real do efeito por tipo; a loja de Shards (/planos) usa a mesma. */
export function CosmeticPreview({ item, level }: { item: Pick<CollectionItem, "slot" | "name" | "assetRef">; level: number }) {
  if (item.assetRef.kind === "admin-plate" || item.assetRef.kind === "admin-entry" || item.assetRef.kind === "admin-seal") {
    return <AdminCosmeticPreview item={item} />;
  }
  if (item.slot === "ring") {
    return (
      <XpAvatarRing
        src={null}
        alt={item.name}
        fallback="FD"
        level={level}
        pct={.68}
        ringVariant={asRingAsset(item.assetRef)}
        size={40}
      />
    );
  }
  if (item.slot === "frame") {
    return (
      <XpAvatarRing
        src={null}
        alt={item.name}
        fallback="FD"
        level={level}
        pct={1}
        ringVariant={{ kind: "none" }}
        frame={asFrameAsset(item.assetRef)}
        molduraEmDestaque
        size={40}
      />
    );
  }
  if (item.slot === "smoke") {
    const s = asSmokeAsset(item.assetRef);
    return (
      <div className="relative h-16 w-full overflow-hidden rounded-sm border border-border-subtle bg-bg-deep">
        {s && <ShaderSmoke mid={s.mid} hot={s.hot} intensity={1.15} className="inset-0" />}
      </div>
    );
  }
  if (item.slot === "badge") {
    const b = asBadgeAsset(item.assetRef);
    return (
      <span className="flex size-11 items-center justify-center rounded-sm border border-brand-primary/40 bg-bg-deep text-brand-primary">
        {gravuraDoSelo(b) ? <SeloEquipado asset={b} decorativo /> : <BadgeIcon name={b?.icon} />}
      </span>
    );
  }
  if (item.slot === "profile_theme") {
    // Preview do fundo (imagem ou gradiente CSS) numa miniatura 16:9 — usa a thumb leve.
    const bg = profileThemeThumbCss(profileThemeCss(item.assetRef));
    return (
      <div
        className="h-16 w-full overflow-hidden rounded-sm border border-border-subtle bg-bg-deep"
        style={
          bg ? { backgroundImage: bg, backgroundSize: "cover", backgroundPosition: "center" } : undefined
        }
        aria-hidden="true"
      />
    );
  }
  return null;
}

export function CosmeticCard({
  item,
  level,
}: {
  item: CollectionItem;
  level: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const t = useTranslations("colecao");
  const play = useSound();
  const [pending, start] = useTransition();
  const rarity = RARITY_META[item.rarity];

  function handleClick() {
    if (!item.owned || pending) return;
    start(async () => {
      const res = item.adminTest ? await toggleAdminCosmetic(item.id) : item.equipped
        ? await unequipSlot(item.slot)
        : await equipCosmetic(item.id);
      if (!res.success) {
        toast({ type: "error", title: "error" in res && typeof res.error === "string" ? res.error : t("equipError") });
        return;
      }
      // Equipou/desequipou com sucesso — som do baú do cliente Dota (treasure).
      if (!item.equipped) play("treasure");
      router.refresh();
    });
  }

  return (
    <div
      className={cn(
        panel("neutral"), "flex min-w-0 flex-col items-center gap-2 p-2.5 transition-colors sm:p-3",
        item.equipped ? "border-brand-primary" : rarity.border,
        !item.owned && "opacity-60"
      )}
    >
      <div className="flex h-[4.5rem] w-full items-center justify-center">
        <CosmeticPreview item={item} level={level} />
      </div>
      <div className="flex min-h-[3.1rem] w-full flex-1 flex-col items-center justify-center gap-0.5 text-center">
        <p className="font-display text-[13px] font-semibold leading-tight text-text-display">
          {item.name}
        </p>
        <Raridade grau={item.rarity} />
      </div>

      {item.owned ? (
        <button
          type="button"
          onClick={handleClick}
          disabled={pending}
          aria-pressed={item.equipped}
          className={cn(
            plate({ kind: "ghost", small: true, block: true }),
            "min-h-11 sm:min-h-8",
            item.equipped && "border-brand-primary text-text-display"
          )}
        >
          {item.equipped ? t("equipped") : t("equip")}
        </button>
      ) : (
        <span className="flex items-center gap-1 py-1 font-display text-[11px] text-text-faded">
          <Lock size={11} aria-hidden="true" /> {t("locked")}
        </span>
      )}
    </div>
  );
}
