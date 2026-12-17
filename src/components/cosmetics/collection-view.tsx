"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, Palette } from "lucide-react";
import { useTranslations } from "next-intl";
import { CosmeticCard, CosmeticPreview } from "./cosmetic-card";
import { Raridade } from "./raridade";
import type { MyCollection } from "@/lib/queries/cosmetics";
import type { CosmeticRarity, CosmeticSlot } from "@/lib/cosmetics";
import styles from "./collection-view.module.css";

const SLOT_ORDER: CosmeticSlot[] = [
  "frame", "profile_theme", "badge", "name_effect", "ring", "smoke",
  "notification_sound", "chat_reaction",
];

const RARITIES: CosmeticRarity[] = ["comum", "raro", "epico", "lendario", "imortal"];

export function CollectionView({ collection }: { collection: MyCollection | null }) {
  const t = useTranslations("colecao");
  const [slot, setSlot] = useState<CosmeticSlot>();
  const [rarity, setRarity] = useState<CosmeticRarity>();
  const [itemId, setItemId] = useState<string>();
  const galleryRef = useRef<HTMLDivElement>(null);
  const galleryId = useId();
  const [edges, setEdges] = useState({ prev: false, next: false });

  const ordered = [...(collection?.slots ?? [])]
    .filter((group) => group.items.length > 0)
    .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
  const group = ordered.find((entry) => entry.slot === slot) ?? ordered[0];
  const items = (group?.items ?? []).filter((item) => !rarity || item.rarity === rarity);
  const selected = items.find((item) => item.id === itemId) ??
    items.find((item) => item.equipped) ?? items[0];

  useEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery) return;
    const update = () => setEdges({
      prev: gallery.scrollLeft > 1,
      next: gallery.scrollLeft + gallery.clientWidth < gallery.scrollWidth - 1,
    });
    const observer = new ResizeObserver(update);
    observer.observe(gallery);
    if (gallery.firstElementChild) observer.observe(gallery.firstElementChild);
    gallery.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      gallery.removeEventListener("scroll", update);
    };
  }, [group?.slot, items.length, rarity]);

  function selectSlot(next: CosmeticSlot) {
    if (next === group?.slot) return;
    galleryRef.current?.scrollTo({ left: 0, behavior: "instant" });
    setSlot(next);
    setRarity(undefined);
    setItemId(undefined);
  }

  function move(direction: -1 | 1) {
    const gallery = galleryRef.current;
    if (!gallery) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gallery.scrollBy({ left: Math.max(160, gallery.clientWidth - 40) * direction, behavior: reduced ? "instant" : "smooth" });
  }

  if (!collection || !group) {
    return <p className="py-16 text-center font-display text-sm text-text-faded">{t("empty")}</p>;
  }

  return (
    <div className={styles.collection}>
      <header className={styles.header}>
        <Palette size={22} aria-hidden="true" />
        <h1 className="font-display text-2xl uppercase tracking-tight text-text-display">{t("title")}</h1>
        {collection.slots.some(entry => entry.items.some(item => item.adminTest)) && (
          <p className="ms-auto text-xs text-text-muted">{t("adminSubtitle")}</p>
        )}
      </header>

      <nav className={styles.categories} aria-label={t("categories")}>
        {ordered.map((entry) => (
          <button type="button" key={entry.slot} aria-pressed={entry.slot === group.slot}
            onClick={() => selectSlot(entry.slot)}>
            {t(`slots.${entry.slot}`)}
          </button>
        ))}
      </nav>

      <div className={styles.stage}>
        <section className={styles.inventory} aria-label={t(`slots.${group.slot}`)}>
          <div className={styles.toolbar}>
            <label className={styles.filter}>
              {t("rarity")}
              <select value={rarity ?? ""} onChange={(event) => {
                galleryRef.current?.scrollTo({ left: 0, behavior: "instant" });
                setRarity(event.target.value ? event.target.value as CosmeticRarity : undefined);
                setItemId(undefined);
              }}>
                <option value="">{t("allRarities")}</option>
                {RARITIES.filter((grade) => group.items.some((item) => item.rarity === grade)).map((grade) => (
                  <option key={grade} value={grade}>{t(`rarities.${grade}`)}</option>
                ))}
              </select>
            </label>
            <div className={styles.arrows}>
              <button type="button" onClick={() => move(-1)} aria-controls={galleryId} aria-label={t("previousItems")} disabled={!edges.prev}>
                <ChevronLeft aria-hidden size={18} />
              </button>
              <button type="button" onClick={() => move(1)} aria-controls={galleryId} aria-label={t("nextItems")} disabled={!edges.next}>
                <ChevronRight aria-hidden size={18} />
              </button>
            </div>
          </div>
          <div id={galleryId} ref={galleryRef} className={styles.gallery}>
            <ul className={styles.rail}>
              {items.map((item) => (
                <li key={item.id}>
                  <button type="button" className={styles.tile} aria-pressed={selected?.id === item.id}
                    onClick={() => setItemId(item.id)}>
                    {(item.slot === "profile_theme" || item.slot === "badge") && (
                      <span className={styles.thumb} aria-hidden="true">
                        <CosmeticPreview item={item} level={collection.level} />
                      </span>
                    )}
                    <span className={styles.tileName}>{item.name}</span>
                    <Raridade grau={item.rarity} rotulo={t(`rarities.${item.rarity}`)} />
                    {item.equipped ? <span className={styles.status}>{t("equipped")}</span> : !item.owned ?
                      <span className={styles.status}><Lock size={12} aria-hidden />{t("locked")}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
        {selected && (
          <section className={styles.preview} aria-label={t("preview")}>
            <h2>{t("preview")}</h2>
            <CosmeticCard key={selected.id} item={selected} level={collection.level} />
            {selected.description && <p className={styles.description}>{selected.description}</p>}
          </section>
        )}
      </div>
    </div>
  );
}
