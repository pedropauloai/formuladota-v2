"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Bell, ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { changelogDay } from "@/lib/changelog/dates";
import type { ChangelogEntry } from "@/lib/queries/changelog";
import { cn } from "@/lib/utils";
import { plateClass } from "./top-bar-chrome";
import styles from "./top-bar.module.css";

export type NewsPreviewEntry = Omit<ChangelogEntry, "bodyMd">;

const focus = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-bright";

export function NewsPreviewEntries({ entries, close }: { entries: NewsPreviewEntry[]; close?: () => void }) {
  const t = useTranslations("novidades");
  const locale = useLocale();
  return entries.length === 0 ? (
    <p className="px-3 py-4 font-body text-sm text-text-muted">{t("empty")}</p>
  ) : (
    <ol className="divide-y divide-border-subtle">
      {entries.map((entry) => (
        <li key={entry.id}>
          <Link
            href={`/novidades#nota-${entry.id}`}
            prefetch={false}
            onClick={close}
            className={cn("block min-h-11 break-words px-3 py-2.5 font-body text-sm text-text-display hover:bg-bg-elevated", focus)}
          >
            <span className="mb-0.5 block font-display text-xs text-text-muted">
              {t(`cat.${entry.category}`)} · <time dateTime={entry.publishedAt}>{changelogDay(entry.publishedAt, locale)}</time>
            </span>
            {entry.title}
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function NewsPopover({ unread, entries }: { unread: number; entries: NewsPreviewEntry[] }) {
  const t = useTranslations("shell");
  const [mode, setMode] = useState<"hover" | "press" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const id = useId();
  const open = mode !== null;
  const label = t("news");

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setMode(null);
      if (panel.current?.contains(document.activeElement)) trigger.current?.focus();
    }
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setMode(null);
    }
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="relative hidden h-full sm:flex"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setMode((current) => current ?? "hover");
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !root.current?.contains(document.activeElement)) {
          setMode((current) => current === "hover" ? null : current);
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setMode(null);
      }}
    >
      <Link
        href="/novidades"
        aria-label={unread > 0 ? `${label} (${unread})` : label}
        className={plateClass("icon")}
        data-popup-open={open ? "" : undefined}
        onClick={() => setMode(null)}
      >
        <Bell size={16} aria-hidden="true" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute right-0 top-1 min-w-4 bg-brand-primary px-1 font-display text-[0.6rem] font-bold leading-4 text-text-display xl:top-1.5">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
      <button
        ref={trigger}
        type="button"
        aria-label={t("newsPreview")}
        aria-expanded={open}
        aria-controls={id}
        className={cn(plateClass("icon"), styles.newsToggle)}
        data-popup-open={open ? "" : undefined}
        // A primeira pressão após hover fixa a prévia; a próxima fecha.
        onClick={() => setMode((current) => current === "press" ? null : "press")}
      >
        <ChevronDown size={13} aria-hidden="true" />
      </button>
      {/* Encostado na placa (sem gap): a superfície também faz parte do hover. */}
      <section
        ref={panel}
        id={id}
        aria-label={t("newsPreview")}
        hidden={!open}
        className={cn(styles.newsPanel, "border border-border-strong border-t-gold bg-bg-deep shadow-[var(--shadow-cinematic)]")}
      >
        <header className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2">
          <h2 className="text-sm font-semibold text-text-display">{label}</h2>
          <Link href="/novidades" prefetch={false} onClick={() => setMode(null)} className={cn("px-1 py-1 text-xs text-gold-bright hover:underline", focus)}>
            {t("newsAll")}
          </Link>
        </header>
        <div className={styles.newsScroll}>
          <NewsPreviewEntries entries={entries} close={() => setMode(null)} />
        </div>
      </section>
    </div>
  );
}
