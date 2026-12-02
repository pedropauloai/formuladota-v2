// O crédito no pé da ficha: "Fornecido por STRATZ", com link, e quando a build foi buscada (horário de Brasília).

import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import type { HeroPageData } from "@/lib/dota/hero-meta/page-data";
import { formatUpdatedAt } from "@/lib/dota/meta-period";
import { pageLocale } from "../meta-header";

export async function HeroCredit({ data }: { data: HeroPageData }) {
  const [t, locale] = await Promise.all([getTranslations("metaHero"), pageLocale()]);
  const link = (chunks: ReactNode) => (
    <a href="https://stratz.com" target="_blank" rel="noreferrer" className="font-semibold text-text-body underline decoration-gold/50 underline-offset-4 hover:decoration-gold">
      {chunks}
    </a>
  );
  return (
    <p className="flex flex-wrap gap-x-3 font-body text-xs text-text-faded">
      <span>{t.rich("credit", { stratz: link })}</span>
      {data.buildAt && <span>{t("updated", formatUpdatedAt(data.buildAt, locale))}</span>}
    </p>
  );
}
