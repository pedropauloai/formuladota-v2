"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, BookOpen, ChartNoAxesCombined, Layers2, Radio, Shield } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { localizePath } from "@/i18n/pathnames";
import { ShardIcon } from "@/components/shards/shard-icon";
import styles from "./beneficios.module.css";

const icons = { relatorio: ChartNoAxesCombined, overlay: Layers2, live: Radio, selo: Shield, regras: BookOpen };
type Tab = { id: keyof typeof icons; label: string; content: ReactNode };

/** Só é montado se a loja estiver ligada. Links antigos e retornos do login ainda chegam a #shards. */
export function AtalhoLojaShards() {
  const t = useTranslations("battlepass");
  const locale = useLocale();
  useEffect(() => {
    function redirect() {
      if (location.hash === "#shards" && !new URLSearchParams(location.search).has("assinatura")) {
        location.replace(localizePath("/planos/shards", locale));
      }
    }
    redirect();
    window.addEventListener("hashchange", redirect);
    return () => window.removeEventListener("hashchange", redirect);
  }, [locale]);
  return (
    <Link id="shards" href="/planos/shards" prefetch={false} className={styles.store}>
      <ShardIcon size={24} />
      {t("memberShards")}
      <ArrowUpRight size={16} aria-hidden="true" />
    </Link>
  );
}

/** O servidor fornece o conteúdo das abas. A seleção não navega nem altera o retorno do checkout. */
export function AbasBeneficios({ tabs, label }: { tabs: Tab[]; label: string }) {
  const [selected, setSelected] = useState(0);
  const group = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleAnchor() {
      const id = location.hash.slice(1);
      if (!id.startsWith("bp-")) return;
      const target = document.getElementById(id);
      const panel = target?.closest('[role="tabpanel"]');
      const index = tabs.findIndex((tab) => panel?.id === "beneficio-" + tab.id);
      if (index >= 0 && target) {
        setSelected(index);
        requestAnimationFrame(() => target.scrollIntoView({ block: "nearest" }));
      }
    }
    handleAnchor();
    window.addEventListener("hashchange", handleAnchor);
    return () => window.removeEventListener("hashchange", handleAnchor);
  }, [tabs]);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const { key } = event;
    const count = tabs.length;
    let next;
    if (key === "ArrowRight") next = (index + 1) % count;
    else if (key === "ArrowLeft") next = (index + count - 1) % count;
    else if (key === "Home") next = 0;
    else if (key === "End") next = count - 1;
    else return;
    event.preventDefault();
    setSelected(next);
    group.current?.querySelectorAll("button")[next]?.focus();
  }

  return (
    <div id="bp-beneficios" className={styles.details}>
      <div ref={group} className={styles.tabs} role="tablist" aria-label={label}>
        {tabs.map(({ id, label }, index) => {
          const Icon = icons[id];
          return (
            <button
              key={id}
              id={"aba-" + id}
              type="button"
              role="tab"
              aria-selected={index === selected}
              aria-controls={"beneficio-" + id}
              tabIndex={index === selected ? 0 : -1}
              onClick={() => setSelected(index)}
              onKeyDown={(event) => navigate(event, index)}
            >
              <Icon aria-hidden="true" size={18} />
              {label}
            </button>
          );
        })}
      </div>
      {tabs.map(({ id, content }, index) => (
        <div
          key={id}
          id={"beneficio-" + id}
          role="tabpanel"
          aria-labelledby={"aba-" + id}
          className={styles.detail}
          tabIndex={0}
          hidden={index !== selected}
        >
          {content}
        </div>
      ))}
    </div>
  );
}
