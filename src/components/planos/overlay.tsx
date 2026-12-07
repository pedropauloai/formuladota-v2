// Acesso e demonstração do overlay na /planos. O acesso ao download é decidido em /overlay.
import { useTranslations } from "next-intl";
import { ArrowRight, Layers2, Monitor } from "lucide-react";
import { HexBadge, Panel, plate } from "@/components/v2";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { CAPTURAS } from "./capturas";
import { Tela } from "./tela";

export function AtalhoOverlay() {
  const t = useTranslations("planos.overlay");
  return (
    <Link href="/overlay" className={cn(plate({ kind: "ghost", block: true }), "justify-between text-left")} data-bp-overlay-atalho>
      <span className="flex min-w-0 items-center gap-2">
        <Layers2 size={16} className="shrink-0 text-brand-text" aria-hidden="true" />
        {t("shortcut")}
      </span>
      <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
    </Link>
  );
}

export function BeneficioOverlay() {
  const t = useTranslations("planos.overlay");
  return (
    <section aria-labelledby="bp-overlay" className={WRAP}>
      <Panel className="grid min-w-0 items-center gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-10 lg:p-7">
        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
          <HexBadge size={48}>
            <Layers2 size={22} className="text-brand-text" aria-hidden="true" />
          </HexBadge>
          <div className="min-w-0 space-y-3">
            <p className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.13em] text-brand-text">
              <Monitor size={14} className="shrink-0" aria-hidden="true" />
              {t("eyebrow")}
            </p>
            <h2 id="bp-overlay" className={SECTION_TITLE}>{t("title")}</h2>
            <p className={SECTION_LEAD}>{t("description")}</p>
            <Link href="/overlay" className={cn(plate({ kind: "cta" }), "gap-2 font-display text-sm font-bold")} data-bp-overlay-benefit>
              {t("cta")}
              <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
            </Link>
            <p className="font-body text-xs text-text-muted">{t("access")}</p>
          </div>
        </div>
        <Tela captura={CAPTURAS.overlay} alt={t("captureAlt")} legenda={t("captureCaption")} tamanhos="(min-width: 1024px) 630px, 100vw" />
      </Panel>
    </section>
  );
}
