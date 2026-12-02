// O MMR e o ranking da liga, só o que o motor faz hoje (src/lib/mmr.ts): começa na medalha da Valve, sobe e desce
// por resultado e desempenho, no máximo 30 por partida, posição acima do Imortal e o corte de 20% na virada da
// temporada. Ao lado, a aba MMR real de uma partida da liga de julho e a escala das 8 medalhas.

import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { panel, textLink } from "@/components/v2";
import { DotaRankMedal } from "@/components/ui/dota-rank-medal";
import { ESCADA_DE_MEDALHAS } from "@/lib/liga/escada";
import { CAPTURAS } from "./capturas";
import { Tela } from "./tela";
import { SECTION_TITLE, WRAP } from "./layout";

async function Escada() {
  const [t, tr, locale] = await Promise.all([getTranslations("liga"), getTranslations("ranks"), getLocale()]);
  const numero = new Intl.NumberFormat(locale);
  return (
    <div className={cn(panel("neutral"), "p-4")}>
      <p className="mb-3 font-display-condensed text-lg uppercase leading-none text-text-muted">{t("mmrEscada")}</p>
      <ol className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {ESCADA_DE_MEDALHAS.map((d) => (
          <li key={d.rank} className="flex flex-col items-center gap-1 text-center">
            <DotaRankMedal rank={d.rank} size="lg" variant="formuladota" glow={d.rank === "immortal"} tooltip={false} />
            <span className="font-display-condensed text-sm uppercase leading-none text-text-display">{tr(`dota.${d.rank}`)}</span>
            <span className="font-mono text-[0.68rem] leading-tight tabular-nums text-gold">
              {d.ate === null
                ? t("mmrFaixaTopo", { de: numero.format(d.de) })
                : t("mmrFaixa", { de: numero.format(d.de), ate: numero.format(d.ate) })}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export async function LigaMmr() {
  const t = await getTranslations("liga");
  const itens = [t("mmr1"), t("mmr2"), t("mmr3"), t("mmr4"), t("mmr5"), t("mmr6")];
  return (
    <section aria-labelledby="liga-mmr" className={cn(WRAP, "space-y-6")}>
      <h2 id="liga-mmr" className={SECTION_TITLE}>{t("mmrTitulo")}</h2>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="space-y-4">
          <ul className="space-y-2.5">
            {itens.map((item) => (
              <li key={item} className="flex gap-2.5 font-body text-base leading-relaxed text-text-body">
                <Check size={18} className="mt-1 shrink-0 text-gold" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <Link href="/mmr" className={textLink}>
            {t("mmrLink")}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <Tela captura={CAPTURAS.mmr} alt={t("mmrShotAlt")} legenda={t("mmrCaption")} tamanhos="(min-width: 1024px) 55vw, 100vw" />
      </div>
      <Escada />
    </section>
  );
}
