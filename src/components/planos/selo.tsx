import { useTranslations } from "next-intl";
import { Crown } from "lucide-react";
import { HexBadge } from "@/components/v2";
import { BattlepassSeal } from "@/components/battlepass/battlepass-seal";
import { BP_HEX, SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { AtalhoCosmeticos } from "./atalho-cosmeticos";

export function BeneficioSelo() {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-selo" className={WRAP}>
      <div className="flex min-w-0 gap-4">
        <HexBadge size={46} className={BP_HEX}>
          <Crown size={22} className="text-gold" aria-hidden="true" />
        </HexBadge>
        <div className="min-w-0 space-y-3">
          <h2 id="bp-selo" className={SECTION_TITLE}>{t("badgeTitle")}</h2>
          <p className={SECTION_LEAD}>{t("badgeText")}</p>
          <div className="flex flex-wrap items-center gap-3 border-l-2 border-gold bg-linear-to-r from-gold/10 to-transparent py-5 pl-4">
            <span className="font-display text-xl font-bold text-text-display">{t("badgeSample")}</span>
            <BattlepassSeal />
          </div>
          <AtalhoCosmeticos />
        </div>
      </div>
    </section>
  );
}
