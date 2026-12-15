// O selo Battlepass ao lado do nick (src/components/battlepass/battlepass-seal.tsx): no perfil e na fila da party. A tela
// é o perfil real de um assinante de teste, "Seu nick".

import { useTranslations } from "next-intl";
import { BadgeCheck } from "lucide-react";
import { HexBadge } from "@/components/v2";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { CAPTURAS } from "./capturas";
import { Tela } from "./tela";
import { AtalhoCosmeticos } from "./atalho-cosmeticos";

export function BeneficioSelo() {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-selo" className={WRAP}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-10">
        <div className="flex min-w-0 gap-4">
          <HexBadge size={52}>
            <BadgeCheck size={22} className="text-gold" aria-hidden="true" />
          </HexBadge>
          <header className="min-w-0 space-y-3 pt-1">
            <h2 id="bp-selo" className={SECTION_TITLE}>
              {t("badgeTitle")}
            </h2>
            <p className={SECTION_LEAD}>{t("badgeText")}</p>
            <AtalhoCosmeticos />
          </header>
        </div>
        <Tela captura={CAPTURAS.seloNoPerfil} alt={t("badgeShotAlt")} legenda={t("badgeShotCaption")} tamanhos="(min-width: 1024px) 45vw, 100vw" />
      </div>
    </section>
  );
}
