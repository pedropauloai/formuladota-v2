"use client";

// Card de um cosmético na coleção: preview do efeito + estado (equipado/desbloqueado/
// bloqueado) + ação equipar/desequipar. Preview real do efeito por slot.

import { Lock, Pause, Play, Sparkles, GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import { Raridade } from "./raridade";
import { gravuraDoSelo, SeloEquipado } from "./selo-equipado";
import { panel, plate } from "@/components/v2/plate";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { ShaderSmoke } from "@/components/ui/shader-smoke";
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
    return (
      <XpAvatarRing
        src={null}
        alt={item.name}
        fallback="FD"
        level={level}
        pct={1}
        ringVariant={{ kind: "none" }}
        frame={asFrameAsset(item.assetRef)}
        molduraEmDestaque={animate}
        size={40}
      />
    );
  }
  if (item.slot === "smoke") {
    const s = asSmokeAsset(item.assetRef);
    return (
      <div className="relative h-16 w-full overflow-hidden rounded-sm border border-border-subtle bg-bg-deep">
        {s && <>
          <span className="absolute inset-0" style={{
            background: `radial-gradient(ellipse at 35% 85%, ${s.hot}, transparent 60%), radial-gradient(ellipse at 65% 55%, ${s.mid}, transparent 70%)`,
          }} />
          {animate && <ShaderSmoke mid={s.mid} hot={s.hot} intensity={1.15} className="inset-0" />}
        </>}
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

export function CosmeticCard({ item, level, busy, onEquip, previewCycle, onPreview }: {
  item: CollectionItem;
  level: number;
  busy: boolean;
  onEquip: () => void;
  previewCycle?: number;
  onPreview: () => void;
}) {
  const t = useTranslations("colecao");
  const frame = item.slot === "frame" ? asFrameAsset(item.assetRef) : null;
  const playable = (item.slot === "smoke" && asSmokeAsset(item.assetRef))
    || (frame && frame.kind !== "none" && frame.kind !== "solid")
    || item.assetRef.kind === "admin-entry";
  const animating = previewCycle !== undefined;
  const smokeOn = item.slot === "smoke" && animating;
  const playLabel = t(smokeOn ? "stopPreview" : "playPreview", { item: item.name });
  return (
    <article aria-label={item.name} data-equipped={item.equipped || undefined}
      className={cn(panel("neutral"), styles.card, RARITY_META[item.rarity].border)}>
      <div className={styles.preview} data-slot={item.slot}>
        <CosmeticPreview key={previewCycle ?? "static"} item={item} level={level} animate={animating} />
        {playable && (
          <button type="button" className={styles.play} onClick={onPreview} aria-label={playLabel} title={playLabel}>
            {smokeOn ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          </button>
        )}
      </div>
      <div className={styles.info}>
        <h2 className={styles.name}>{item.name}</h2>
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
