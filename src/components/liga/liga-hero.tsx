// Primeira dobra da /liga: o título, a frase do que a liga é e o voto (quantos já disseram Sim, as 50 casas e o
// botão); ao lado, a tela real de partida encontrada do site e, embaixo dela, quem quer jogar. No celular a ordem é
// título, voto, tela e lista: o botão fica na primeira tela.

import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { Embers, Panel } from "@/components/v2";
import { CAPTURAS } from "./capturas";
import { LigaVoto } from "./liga-voto";
import { ListaCurta } from "./liga-lista";
import { Tela } from "./tela";
import { WRAP } from "./layout";

export async function LigaHero({ comEnquete }: { comEnquete: boolean }) {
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
            <div className="relative">
              {comEnquete ? <LigaVoto /> : <p className="font-body text-sm text-text-muted">{t("enqueteFechada")}</p>}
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
          {comEnquete && <ListaCurta />}
        </div>
      </div>
    </section>
  );
}
