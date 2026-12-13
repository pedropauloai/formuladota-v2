// O coração do Battlepass (spec: docs/battlepass/analise.md): o Relatório FORMULADOTA de cada partida e Minhas partidas.
// À esquerda as partes do relatório, cada uma com o ícone, e embaixo delas os acertos e a tarefa do mesmo relatório da
// primeira dobra; à direita Minhas partidas de verdade, com a tendência e a lista.

import { useTranslations } from "next-intl";
import { ArrowDown, ArrowRight, ChartLine, Play, CircleCheck, Crosshair, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { HexBadge, Panel, plate } from "@/components/v2";
import { CARD_TITLE, SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { Link } from "@/i18n/navigation";
import { replayUrl } from "@/lib/dota/timeline/replay-links";
import { CAPTURAS } from "./capturas";
import { Tela } from "./tela";

const PARTES: readonly { chave: "Errors" | "Wins" | "Task" | "Trend"; icon: LucideIcon; cor: string }[] = [
  { chave: "Errors", icon: TriangleAlert, cor: "text-brand-text" },
  { chave: "Wins", icon: CircleCheck, cor: "text-play-primary" },
  { chave: "Task", icon: Crosshair, cor: "text-gold" },
  { chave: "Trend", icon: ChartLine, cor: "text-gold" },
];

// O replay público da mesma partida usada na captura do relatório.
const PARTIDA_EXEMPLO = "9112676726";

export function AtalhoRelatorio() {
  const t = useTranslations("planos.report");
  return (
    <a href="#bp-relatorio" className={cn(plate({ kind: "ghost" }), "gap-2 whitespace-normal")}>
      {t("shortcut")}
      <ArrowDown size={16} className="shrink-0" aria-hidden="true" />
    </a>
  );
}

export function BeneficioRelatorio({ mostrarRelatorioGratis }: { mostrarRelatorioGratis: boolean }) {
  const t = useTranslations("battlepass");
  const rt = useTranslations("planos.report");
  return (
    <section aria-labelledby="bp-relatorio" className={cn(WRAP, "space-y-6")}>
      <header className="space-y-3">
        <h2 id="bp-relatorio" className={cn(SECTION_TITLE, "scroll-mt-28")}>
          {t("reportTitle")}
        </h2>
        <p className={SECTION_LEAD}>{t("reportLead")}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {mostrarRelatorioGratis && (
            <Link href="/minhas-partidas" prefetch={false} className={cn(plate({ kind: "cta" }), "gap-2 whitespace-normal")} data-bp-testar-relatorio>
              {t("freeReportCta")}
              <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
            </Link>
          )}
          <Link href={replayUrl(PARTIDA_EXEMPLO)} className={cn(plate({ kind: "ghost" }), "gap-2 whitespace-normal")} data-bp-replay-exemplo>
            <Play size={16} className="shrink-0" aria-hidden="true" />
            {rt("replay")}
            <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
          </Link>
          <p className="max-w-md font-body text-sm leading-relaxed text-text-muted">{rt("caption")}</p>
        </div>
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start lg:gap-8">
        <div className="min-w-0 space-y-6">
          <ul className="space-y-4">
            {PARTES.map(({ chave, icon: Icon, cor }) => (
              <li key={chave} className="flex gap-4">
                <HexBadge size={44}>
                  <Icon size={18} className={cor} aria-hidden="true" />
                </HexBadge>
                <div className="min-w-0 space-y-1 pt-1">
                  <h3 className={CARD_TITLE}>{t(`report${chave}Title`)}</h3>
                  <p className="font-body text-sm leading-relaxed text-text-body md:text-[0.95rem]">{t(`report${chave}Text`)}</p>
                </div>
              </li>
            ))}
          </ul>
          <Tela captura={CAPTURAS.acertosETarefa} alt={t("tasksShotAlt")} legenda={t("tasksShotCaption")} tamanhos="(min-width: 1024px) 40vw, 100vw" />
        </div>
        <Tela
          captura={CAPTURAS.minhasPartidas}
          alt={t("reportShotAlt")}
          legenda={t("reportShotCaption")}
          janela="aspect-[16/15]"
          tamanhos="(min-width: 1024px) 55vw, 100vw"
        />
      </div>
      <Panel className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6">
        <div className="max-w-xl space-y-1">
          <h3 className={CARD_TITLE}>{rt("metaTitle")}</h3>
          <p className="font-body text-sm leading-relaxed text-text-muted">{rt("metaBody")}</p>
        </div>
        <Link href="/meta" className={cn(plate({ kind: "ghost" }), "gap-2 whitespace-normal")} data-bp-meta-7000>
          {rt("metaCta")}
          <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
        </Link>
      </Panel>
    </section>
  );
}
