"use client";

// Card de um cosmético na coleção: preview do efeito + estado (equipado/desbloqueado/
// bloqueado) + ação equipar/desequipar. Preview real do efeito por slot.

import { Lock, Sparkles, GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import { Raridade } from "./raridade";
import { gravuraDoSelo, SeloEquipado } from "./selo-equipado";
import { panel, plate } from "@/components/v2/plate";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { useEffect, useRef, type CSSProperties } from "react";
import { Placa } from "@/app/planos/previa-identidade/colecao";
import { isAdminPlateModel } from "@/lib/cosmetics-admin-catalog";
import { AdminCosmeticPreview } from "./admin-cosmetic-preview";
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
import styles from "./collection-view.module.css";
import motion from "./cosmetic-motion.module.css";

let previewObserver: IntersectionObserver | undefined;
function observePreview(node: HTMLElement) {
  if (!globalThis.IntersectionObserver) return;
  previewObserver ??= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      entry.target.toggleAttribute("data-motion-paused", !entry.isIntersecting);
    }
  });
  previewObserver.observe(node);
  return () => previewObserver?.unobserve(node);
}

// Ícone do badge — componente estático (evita "component created during render").
function BadgeIcon({ name }: { name?: string }) {
  if (name === "GraduationCap") return <GraduationCap size={22} aria-hidden="true" />;
  return <Sparkles size={22} aria-hidden="true" />;
}

/** A prévia real do efeito por tipo; a loja de Shards (/planos) usa a mesma. */
export function CosmeticPreview({ item, level, animate = true }: {
  item: Pick<CollectionItem, "slot" | "name" | "assetRef">;
  level: number;
  animate?: boolean;
}) {
  const { kind, modelo } = item.assetRef;
  if (item.slot === "name_effect" && (kind === "admin-plate" || kind === "admin-entry") && isAdminPlateModel(modelo)) {
    return <span className={animate ? motion.identity : undefined}>
      <Placa nome="FORMULADOTA" acabamento={modelo} entrada={animate ? 0 : undefined} />
    </span>;
  }
  if (item.assetRef.kind === "admin-plate" || item.assetRef.kind === "admin-entry" || item.assetRef.kind === "admin-seal") {
    return <AdminCosmeticPreview item={item} animarEntrada={animate} />;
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
    const frame = asFrameAsset(item.assetRef);
    return (
      <XpAvatarRing
        src={null}
        alt={item.name}
        fallback="FD"
        level={level}
        pct={1}
        ringVariant={{ kind: "none" }}
        frame={frame}
        tracadoReflexo={animate && !!frame && frame.kind !== "none" && frame.kind !== "solid"}
        size={40}
      />
    );
  }
  if (item.slot === "smoke") {
    const s = asSmokeAsset(item.assetRef);
    return (
      <div
        className={cn("relative h-16 w-full overflow-hidden rounded-sm border border-border-subtle bg-bg-deep", s && motion.smoke)}
        data-smoke-motion={s && animate ? "loop" : undefined}
        style={s ? { "--smoke-mid": s.mid, "--smoke-hot": s.hot } as CSSProperties : undefined}
        aria-hidden="true"
      >
        {s && <><span className={motion.plume} /><span className={motion.wisp} /></>}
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

export function CosmeticCard({ item, level, busy, onEquip, showType }: {
  item: CollectionItem;
  level: number;
  busy: boolean;
  onEquip: () => void;
  showType?: boolean;
}) {
  const t = useTranslations("colecao");
  const preview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (preview.current) return observePreview(preview.current);
  }, []);
  return (
    <article aria-label={item.name} data-equipped={item.equipped || undefined}
      className={cn(panel("neutral"), styles.card, RARITY_META[item.rarity].border)}>
      <div ref={preview} className={cn(styles.preview, motion.viewport)} data-slot={item.slot}>
        <CosmeticPreview item={item} level={level} />
      </div>
      <div className={styles.info}>
        <h3 className={styles.name}>{item.name}</h3>
        {showType && <span className={styles.desc}>{t(`slots.${item.slot}`)}</span>}
        <Raridade grau={item.rarity} rotulo={t(`rarities.${item.rarity}`)} />
        {item.description && <p className={styles.desc}>{item.description}</p>}
      </div>
      {item.owned ? (
        <button type="button" onClick={onEquip} disabled={busy} aria-pressed={item.equipped}
          aria-label={t(item.equipped ? "unequipItem" : "equipItem", { item: item.name })}
          className={cn(plate({ kind: "ghost", small: true, block: true }), styles.action,
            item.equipped && "border-brand-primary text-text-display")}>
          {item.equipped ? t("equipped") : t("equip")}
        </button>
      ) : (
        <span className={styles.locked}><Lock size={12} aria-hidden="true" />{t("locked")}</span>
      )}
    </article>
  );
}
