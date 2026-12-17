// Atalhos para o relatório disponível nesta conta e para os recursos de assinantes.

import { useTranslations } from "next-intl";
import { ArrowRight, FileSearch, ListChecks } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { BP_HEX } from "@/components/battlepass/layout";
import { cn } from "@/lib/utils";
import { HexBadge, Panel, plate } from "@/components/v2";
import type { AcaoRelatorioGratis } from "@/lib/analise/acao-planos";

export function LinkRelatorioGratis({ acao, className }: { acao: AcaoRelatorioGratis; className: string }) {
  const t = useTranslations("battlepass");
  const m = useTranslations("minhasPartidas");
  const label = acao.tipo === "testar" ? t("freeReportCta") : acao.tipo === "abrir" ? m("gratisVer") : m("vincularSteam");
  return (
    <Link href={acao.href} prefetch={false} className={cn(className, "min-w-0 max-w-full whitespace-normal")} data-bp-testar-relatorio={acao.tipo}>
      <span className="min-w-0 break-words">{label}</span>
      <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
    </Link>
  );
}

export function AtalhoGratis({ acao }: { acao: AcaoRelatorioGratis }) {
  const t = useTranslations("battlepass");
  return (
    <Panel className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4" data-bp-atalho="gratis">
      <div className="flex min-w-0 flex-[1_1_18rem] gap-3">
        <HexBadge size={38} className={BP_HEX}>
          <FileSearch size={18} className="text-gold" aria-hidden="true" />
        </HexBadge>
        <div className="min-w-0 space-y-1">
          <h3 className="font-display-condensed text-[1.4rem] uppercase leading-none text-text-display">{t("freeReportTitle")}</h3>
          {acao.tipo === "testar" && <p className="font-body text-sm leading-snug text-text-muted">{t("freeReportText")}</p>}
        </div>
      </div>
      <LinkRelatorioGratis acao={acao} className={plate({ kind: "ghost" })} />
    </Panel>
  );
}

export function AtalhoAssinante() {
  const t = useTranslations("battlepass");
  return (
    <Link href="/me?tab=conta" data-bp-atalho="assinante" className={cn(plate({ kind: "ghost", block: true }), "justify-between")}>
      <span className="flex items-center gap-2">
        <ListChecks size={16} aria-hidden="true" />
        {t("memberMatches")}
      </span>
      <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );
}
