// "Do clique ao placar": os cinco passos de uma partida da liga, a prévia interativa do find por função e a sala real de uma partida da liga de julho, com a prova de que já rodou assim.

import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { ROLES } from "@/lib/queue/constants";
import { HexBadge, panel } from "@/components/v2";
import { CAPTURAS } from "./capturas";
import { FindDemo } from "./find-demo";
import { Tela } from "./tela";
import { CARD_TITLE, SECTION_LEAD, SECTION_TITLE, WRAP } from "./layout";

const PASSOS = [1, 2, 3, 4, 5] as const;

export async function LigaPassos() {
  const [t, roleText] = await Promise.all([getTranslations("liga"), getTranslations("playMenu")]);
  const funcoes = ROLES.map(({ id, key, pos }) => {
    const funcao = roleText(key);
    return { role: id, pos: Number(pos), label: funcao,
      selected: t("findDemoSelected", { funcao }), searching: t("findDemoSearching", { funcao }) };
  });
  return (
    <section aria-labelledby="liga-passos" className={cn(WRAP, "space-y-6")}>
      <header className="space-y-3">
        <h2 id="liga-passos" className={SECTION_TITLE}>{t("passosTitulo")}</h2>
        <p className={SECTION_LEAD}>{t("passosLead")}</p>
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <ol className="relative space-y-1">
          {/* A linha que liga os passos, atrás dos hexágonos. */}
          <span aria-hidden="true" className="absolute bottom-6 left-[1.3rem] top-6 w-px bg-gradient-to-b from-gold/60 via-border-strong to-play-primary/60" />
          {PASSOS.map((n) => (
            <li key={n} data-liga-passo={n} className="relative flex gap-4 py-2.5">
              <HexBadge size={42}>
                <span className="font-display-condensed text-xl leading-none text-gold-cream">{n}</span>
              </HexBadge>
              <div className="min-w-0 space-y-1 pt-1">
                <h3 className={CARD_TITLE}>{t(`passo${n}Titulo`)}</h3>
                <p className="font-body text-sm leading-relaxed text-text-body md:text-[0.95rem]">{t(`passo${n}Texto`)}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="min-w-0 space-y-5">
          <div id="liga-simulador" tabIndex={-1} className={cn(panel("neutral"), "scroll-mt-28 p-4")}>
            <FindDemo funcoes={funcoes} textos={{
              title: t("findDemoTitle"), notice: t("findDemoNotice"), roles: t("findDemoRoles"),
              start: t("findDemoStart"), stop: t("findDemoStop"),
            }} />
          </div>
          <Tela captura={CAPTURAS.sala} alt={t("salaShotAlt")} legenda={t("salaCaption")} tamanhos="(min-width: 1024px) 55vw, 100vw" />
        </div>
      </div>
      <p data-liga-prova className="max-w-4xl border-l-2 border-gold pl-3 font-body text-sm leading-relaxed text-text-body md:text-base">
        {t("provaJulho")}
      </p>
    </section>
  );
}
