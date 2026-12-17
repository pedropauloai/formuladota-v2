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
import { collectionGroups, COLLECTION_RARITIES } from "./collection-order";
import styles from "./collection-view.module.css";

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
  const groups = collection?.slots ?? [];
  const allTypes = collectionGroups(groups);
  if (!collection || !allTypes.length) {
    return <p className="py-16 text-center font-display text-sm text-text-faded">{t("empty")}</p>;
  }
  const selected = allTypes.find(group => group.slot === slot);
  const visible = selected ? collectionGroups(groups, selected.slot, rarity) : allTypes;
  const count = visible.reduce((total, group) => total + group.bands.reduce((n, band) => n + band.items.length, 0), 0);

  function chooseType(type?: CosmeticSlot) {
    setSlot(type);
    setRarity(undefined);
  }

  return (
    <div className={styles.collection}>
      <header className={styles.header}>
        <Palette size={22} aria-hidden="true" />
        <h1 className="font-display text-2xl uppercase tracking-tight text-text-display">{t("title")}</h1>
      </header>
      <nav className={styles.categories} aria-label={t("categories")}>
        <button type="button" aria-pressed={!selected} onClick={() => chooseType()}>{t("allTypes")}</button>
        {allTypes.map((entry) => (
          <button type="button" key={entry.slot} aria-pressed={entry.slot === selected?.slot}
            onClick={() => chooseType(entry.slot)}>
            {t(`slots.${entry.slot}`)}
          </button>
        ))}
      </nav>
      <section className={styles.inventory} aria-label={selected ? t(`slots.${selected.slot}`) : t("allTypes")}>
        <div className={styles.toolbar}>
          {selected && <label className={styles.filter}>
            {t("rarity")}
            <select value={rarity ?? ""} onChange={(event) =>
              setRarity(event.target.value ? event.target.value as CosmeticRarity : undefined)}>
              <option value="">{t("allRarities")}</option>
              {COLLECTION_RARITIES.filter(grade => selected.bands.some(band => band.rarity === grade)).map((grade) => (
                <option key={grade} value={grade}>{t(`rarities.${grade}`)}</option>
              ))}
            </select>
          </label>}
          <p role="status" className={styles.count}>{t("itemCount", { count })}</p>
        </div>
        {count === 0 && <p className={styles.empty}>{t("emptyFilter")}</p>}
        {visible.map((group) => (
          <section key={group.slot} className={styles.type}>
            <h2 className={styles.typeTitle}>{t(`slots.${group.slot}`)}</h2>
            {group.bands.map((band) => (
              <div key={band.rarity} className={styles.band}>
                <h3 className={styles.bandTitle}>{t(`rarities.${band.rarity}`)}</h3>
                <ul className={styles.grid}>
                  {band.items.map((item) => (
                    <li key={item.id} className={styles.item}>
                      <CosmeticCard item={item} level={collection.level} busy={busy} onEquip={() => equip(item)} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </section>
    </div>
  );
}
