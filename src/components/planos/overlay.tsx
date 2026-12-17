// O Overlay aparece como bônus de assinante. A demonstração e o download ficam em /overlay.
import { useTranslations } from "next-intl";
import { ArrowRight, Layers2, Monitor } from "lucide-react";
import { HexBadge, Panel, plate } from "@/components/v2";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { BP_HEX, SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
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
      <Panel className="flex min-w-0 flex-col items-start justify-between gap-5 p-4 sm:p-6 @3xl:flex-row @3xl:items-center">
        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
          <HexBadge size={48} className={BP_HEX}>
            <Layers2 size={22} className="text-brand-text" aria-hidden="true" />
          </HexBadge>
          <div className="min-w-0 space-y-3">
            <p className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.13em] text-brand-text">
              <Monitor size={14} className="shrink-0" aria-hidden="true" />
              {t("eyebrow")}
            </p>
            <h2 id="bp-overlay" className={SECTION_TITLE}>{t("title")}</h2>
            <p className={SECTION_LEAD}>{t("description")}</p>
          </div>
        </div>
        <div className="min-w-0 max-w-full space-y-2 @3xl:max-w-[17rem] @3xl:shrink-0">
          <Link href="/overlay" className={cn(plate({ kind: "ghost" }), "max-w-full gap-2 whitespace-normal font-display text-sm font-bold")} data-bp-overlay-benefit>
            {t("cta")}
            <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
          </Link>
          <p className="font-body text-xs text-text-muted">{t("access")}</p>
        </div>
      </Panel>
      <Tela
        captura={CAPTURAS.overlay}
        alt={t("captureAlt")}
        legenda={t("captureCaption")}
        className="mx-auto mt-5 max-w-[40rem]"
      />
    </section>
  );
}
