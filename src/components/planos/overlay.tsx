// O FORMULADOTA Overlay como benefício do Battle Pass na /planos: o que ele faz dentro do
// jogo, com a ilustração da página dele e o caminho para o download.

import { getTranslations } from "next-intl/server";
import { BellRing } from "lucide-react";
import { HexBadge, plate } from "@/components/v2";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { Tela } from "./tela";

const CTA_TEXT = "font-display text-sm font-bold uppercase tracking-[0.12em]";

export async function BeneficioOverlay() {
  const t = await getTranslations("overlay");
  return (
    <section aria-labelledby="bp-overlay" className={WRAP}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-10">
        <div className="flex min-w-0 gap-4">
          <HexBadge size={52}>
            <BellRing size={22} className="text-gold" aria-hidden="true" />
          </HexBadge>
          <header className="min-w-0 space-y-3 pt-1">
            <h2 id="bp-overlay" className={SECTION_TITLE}>
              {t("benefitTitle")}
            </h2>
            <p className={SECTION_LEAD}>{t("benefitText")}</p>
            <Link href="/overlay" className={cn(plate({ kind: "cta" }), CTA_TEXT)}>
              <BellRing size={16} aria-hidden="true" />
              <span>{t("benefitCta")}</span>
            </Link>
          </header>
        </div>
        <Tela captura={{ src: "/overlay/hero.svg", largura: 2240, altura: 1120 }} alt={t("heroAlt")} legenda={t("heroCaption")} tamanhos="(min-width: 1024px) 45vw, 100vw" />
      </div>
    </section>
  );
}
