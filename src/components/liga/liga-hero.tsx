// Primeira dobra da Liga: a proposta, o estado da fila e um atalho para a demonstração.

import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { Embers, Panel, plate } from "@/components/v2";
import { CAPTURAS } from "./capturas";
import { Tela } from "./tela";
import { WRAP } from "./layout";

export async function LigaHero() {
  const t = await getTranslations("liga");
  return (
    <section aria-labelledby="liga-titulo" className={cn(WRAP, "relative pt-6 md:pt-10")}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-2 lg:gap-10">
        <div className="min-w-0 space-y-6">
          <header className="space-y-4">
            <h1
              id="liga-titulo"
              className="text-balance font-display-condensed text-[3rem] uppercase leading-[0.86] text-text-display md:text-[4.25rem]"
            >
              {t.rich("heroTitle", {
                gold: (chunks) => <span className="text-gold [text-shadow:0_0_28px_var(--fd-raw-gold-glow)]">{chunks}</span>,
              })}
            </h1>
            <p className="max-w-xl font-display text-lg font-medium leading-snug text-text-display md:text-[1.3rem]">
              {t("heroLead")}
            </p>
          </header>
          <Panel tone="gold" shadow="gold" className="relative overflow-hidden p-5 md:p-6">
            <Embers count={5} />
            <div className="relative space-y-3">
              <p className="font-display text-base font-semibold text-gold-cream">{t("queuePausedTitle")}</p>
              <p className="font-body text-sm text-text-body">{t("queuePausedBody")}</p>
              <a href="#liga-simulador" className={cn(plate({ kind: "ghost" }), "max-w-full whitespace-normal text-center")}>
                {t("queueDemoCta")}
              </a>
            </div>
          </Panel>
        </div>
        <div className="min-w-0 space-y-6">
          <Tela
            captura={CAPTURAS.partidaEncontrada}
            alt={t("heroShotAlt")}
            legenda={t("heroShotCaption")}
            prioridade
            tamanhos="(min-width: 1024px) 45vw, 100vw"
          />
        </div>
      </div>
    </section>
  );
}
