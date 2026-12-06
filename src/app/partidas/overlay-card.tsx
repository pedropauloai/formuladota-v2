// Atalho para o FORMULADOTA Overlay na /partidas, abaixo da seção da party: quem joga com
// a galera é quem mais usa o overlay dentro da partida.

import { getTranslations } from "next-intl/server";
import { BellRing } from "lucide-react";
import { HexBadge, lift, panel } from "@/components/v2";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { CARD_TITLE, SECTION_LEAD } from "@/components/battlepass/layout";

export async function OverlayCard() {
  const t = await getTranslations("overlay");
  return (
    <section aria-labelledby="partidas-overlay" className={cn(lift("gold"), "mb-6")}>
      <Link href="/overlay" className={cn(panel("gold"), "flex flex-wrap items-center gap-4 p-6 transition-colors hover:border-gold/70")}>
        <HexBadge size={52}>
          <BellRing size={22} className="text-gold" aria-hidden="true" />
        </HexBadge>
        <div className="min-w-0 flex-1 space-y-1">
          <h2 id="partidas-overlay" className={CARD_TITLE}>
            {t("cardTitle")}
          </h2>
          <p className={SECTION_LEAD}>{t("cardText")}</p>
        </div>
        <span className="font-display text-sm font-bold uppercase tracking-[0.12em] text-gold">{t("cardCta")} →</span>
      </Link>
    </section>
  );
}
