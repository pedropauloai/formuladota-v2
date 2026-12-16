// O placar pós-jogo que já existe: as capturas reais da visão geral e da aba Gráficos (com o minimapa) de uma partida
// com a galera do PPA, e o link para abrir a mesma partida no site, viva.

import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import { partyMatchHref } from "@/lib/dota/match-href";
import { CAPTURAS, PARTIDA_DO_PLACAR } from "./capturas";
import { Tela } from "./tela";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "./layout";

export async function LigaPlacar() {
  const [t, locale] = await Promise.all([getTranslations("liga"), getLocale()]);
  const data = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${PARTIDA_DO_PLACAR.data}T12:00:00Z`)
  );
  return (
    <section aria-labelledby="liga-placar" className={cn(WRAP, "space-y-6")}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-start">
        <header className="space-y-4">
          <h2 id="liga-placar" className={SECTION_TITLE}>{t("placarTitulo")}</h2>
          <p className={SECTION_LEAD}>{t("placarTexto")}</p>
          <Link
            href={partyMatchHref(PARTIDA_DO_PLACAR.dotaMatchId)}
            data-liga-abrir-placar
            className={cn(plate({ kind: "ghost", block: true }), "w-fit max-w-full")}
          >
            {t("placarLink")}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </header>
        <Tela captura={CAPTURAS.placar} alt={t("placarShotAlt")} legenda={t("placarCaption", { data })} tamanhos="(min-width: 1024px) 60vw, 100vw" />
      </div>
      <div className="space-y-3">
        <Tela captura={CAPTURAS.graficos} alt={t("graficosShotAlt")} tamanhos="(min-width: 1024px) 80vw, 100vw" />
        <p className="max-w-3xl font-body text-sm leading-relaxed text-text-body md:text-base">{t("placarGraficos")}</p>
      </div>
    </section>
  );
}
