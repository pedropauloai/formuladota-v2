"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Palette } from "lucide-react";
import { useTranslations } from "next-intl";
import { CosmeticCard } from "./cosmetic-card";
import { equipCosmetic, unequipSlot } from "@/actions/cosmetics";
import { toggleAdminCosmetic } from "@/actions/admin-collection";
import { useToast } from "@/components/ui/toast";
import { useSound } from "@/lib/sound/hooks";
import type { CollectionItem, MyCollection } from "@/lib/queries/cosmetics";
import type { CosmeticRarity, CosmeticSlot } from "@/lib/cosmetics";
import { collectionBands, COLLECTION_RARITIES } from "./collection-order";
import styles from "./collection-view.module.css";

const SLOT_ORDER: CosmeticSlot[] = [
  "frame", "profile_theme", "badge", "name_effect", "ring", "smoke",
  "notification_sound", "chat_reaction",
];

function useCollectionEquip() {
  const router = useRouter();
  const { toast } = useToast();
  const play = useSound();
  const t = useTranslations("colecao");
  const [busy, start] = useTransition();
  const pendingRef = useRef(false);

  function equip(item: CollectionItem) {
    // O catálogo defende os requisitos no servidor; este freio só evita dois cliques concorrentes.
    if (!item.owned || pendingRef.current) return;
    pendingRef.current = true;
    start(async () => {
      try {
        const res = item.adminTest ? await toggleAdminCosmetic(item.id) : item.equipped
          ? await unequipSlot(item.slot)
          : await equipCosmetic(item.id);
        if (!res.success) {
          toast({ type: "error", title: "error" in res && typeof res.error === "string" ? res.error : t("equipError") });
          return;
        }
        if (!item.equipped) play("treasure");
        router.refresh();
      } catch {
        toast({ type: "error", title: t("equipError") });
      } finally {
        pendingRef.current = false;
      }
    });
  }
  return { busy, equip };
}

export function CollectionView({ collection }: { collection: MyCollection | null }) {
  const t = useTranslations("colecao");
  const [slot, setSlot] = useState<CosmeticSlot>();
  const [rarity, setRarity] = useState<CosmeticRarity>();
  const { busy, equip } = useCollectionEquip();
  const groups = (collection?.slots ?? []).filter(group => group.items.length > 0)
    .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));

  if (!collection || groups.length === 0) {
    return <p className="py-16 text-center font-display text-sm text-text-faded">{t("empty")}</p>;
  }
  const selected = groups.some(group => group.slot === slot) ? slot : undefined;
  const scoped = (selected ? groups.filter(group => group.slot === selected) : groups).flatMap(group => group.items);
  const bands = collectionBands(scoped, rarity);
  const count = bands.reduce((n, band) => n + band.items.length, 0);
  return (
    <div className={styles.collection}>
      <header className={styles.header}>
        <Palette size={22} aria-hidden="true" />
        <h1 className="font-display text-2xl uppercase tracking-tight text-text-display">{t("title")}</h1>
      </header>
      <nav className={styles.categories} aria-label={t("categories")}>
        <button type="button" aria-pressed={!selected} onClick={() => setSlot(undefined)}>{t("allTypes")}</button>
        {groups.map((entry) => (
          <button type="button" key={entry.slot} aria-pressed={entry.slot === selected}
            onClick={() => setSlot(entry.slot)}>
            {t(`slots.${entry.slot}`)}
          </button>
        ))}
      </nav>
      <section className={styles.inventory} aria-label={selected ? t(`slots.${selected}`) : t("allTypes")}>
        <div className={styles.toolbar}>
          <label className={styles.filter}>
            {t("rarity")}
            <select value={rarity ?? ""} onChange={(event) =>
              setRarity(event.target.value ? event.target.value as CosmeticRarity : undefined)}>
              <option value="">{t("allRarities")}</option>
              {COLLECTION_RARITIES.map((grade) => (
                <option key={grade} value={grade}>{t(`rarities.${grade}`)}</option>
              ))}
            </select>
          </label>
          <p role="status" className={styles.count}>{t("itemCount", { count })}</p>
        </div>
        {count === 0 && <p className={styles.empty}>{t("emptyFilter")}</p>}
        {bands.map((band) => (
          <section key={band.rarity} className={styles.band} aria-label={t(`rarities.${band.rarity}`)}>
            <h2 className={styles.bandTitle}>{t(`rarities.${band.rarity}`)}</h2>
            <ul className={styles.grid}>
              {band.items.map((item) => (
                <li key={item.id} className={styles.item}>
                  <CosmeticCard item={item} level={collection.level} busy={busy} onEquip={() => equip(item)} showType={!selected} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>
    </div>
  );
}
