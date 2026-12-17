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
import styles from "./collection-view.module.css";

const SLOT_ORDER: CosmeticSlot[] = [
  "frame", "profile_theme", "badge", "name_effect", "ring", "smoke",
  "notification_sound", "chat_reaction",
];
const RARITIES: CosmeticRarity[] = ["comum", "raro", "epico", "lendario", "imortal"];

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
  const [preview, setPreview] = useState<{ id: string; cycle: number }>();
  const { busy, equip } = useCollectionEquip();
  const ordered = (collection?.slots ?? [])
    .filter((group) => group.items.length > 0)
    .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
  const group = ordered.find((entry) => entry.slot === slot) ?? ordered[0];
  if (!collection || !group) {
    return <p className="py-16 text-center font-display text-sm text-text-faded">{t("empty")}</p>;
  }
  const items = group.items.filter((item) => !rarity || item.rarity === rarity);
  const isAdminTest = collection.slots.some((entry) => entry.items.some((item) => item.adminTest));
  return (
    <div className={styles.collection}>
      <header className={styles.header}>
        <Palette size={22} aria-hidden="true" />
        <h1 className="font-display text-2xl uppercase tracking-tight text-text-display">{t("title")}</h1>
        {isAdminTest && <p className={styles.note}>{t("adminSubtitle")}</p>}
      </header>
      <nav className={styles.categories} aria-label={t("categories")}>
        {ordered.map((entry) => (
          <button type="button" key={entry.slot} aria-pressed={entry.slot === group.slot}
            onClick={() => { if (entry.slot !== group.slot) { setSlot(entry.slot); setRarity(undefined); setPreview(undefined); } }}>
            {t(`slots.${entry.slot}`)}
          </button>
        ))}
      </nav>
      <section className={styles.inventory} aria-label={t(`slots.${group.slot}`)}>
        <div className={styles.toolbar}>
          <label className={styles.filter}>
            {t("rarity")}
            <select value={rarity ?? ""} onChange={(event) => {
              setRarity(event.target.value ? event.target.value as CosmeticRarity : undefined);
              setPreview(undefined);
            }}>
              <option value="">{t("allRarities")}</option>
              {RARITIES.filter((grade) => group.items.some((item) => item.rarity === grade)).map((grade) => (
                <option key={grade} value={grade}>{t(`rarities.${grade}`)}</option>
              ))}
            </select>
          </label>
          <p role="status" className={styles.count}>{t("itemCount", { count: items.length })}</p>
        </div>
        <ul className={styles.grid}>
          {items.map((item) => (
            <li key={item.id} className={styles.item}>
              <CosmeticCard item={item} level={collection.level} busy={busy} onEquip={() => equip(item)}
                previewCycle={preview?.id === item.id ? preview.cycle : undefined}
                onPreview={() => setPreview((previous) => (
                  item.slot === "smoke" && previous?.id === item.id
                    ? undefined
                    : { id: item.id, cycle: (previous?.cycle ?? 0) + 1 }
                ))} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
