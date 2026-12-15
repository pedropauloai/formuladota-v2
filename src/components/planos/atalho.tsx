// Atalhos para o relatório disponível nesta conta e para os recursos de assinantes.

import { useTranslations } from "next-intl";
import { ArrowRight, FileSearch, Gem, ListChecks } from "lucide-react";
import { Link } from "@/i18n/navigation";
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
    <Panel className="flex items-start gap-4 p-5" data-bp-atalho="gratis">
      <HexBadge size={44}>
        <FileSearch size={18} className="text-gold" aria-hidden="true" />
      </HexBadge>
      <div className="min-w-0 space-y-3">
        <div className="space-y-1">
          <p className="font-display-condensed text-[1.45rem] uppercase leading-[0.95] text-text-display">{t("freeReportTitle")}</p>
          {acao.tipo === "testar" && <p className="font-body text-sm leading-snug text-text-muted">{t("freeReportText")}</p>}
        </div>
        <LinkRelatorioGratis acao={acao} className={plate({ kind: "ghost", small: true })} />
      </div>
    </Panel>
  );
}

const LINHA = cn(plate({ kind: "ghost", block: true }), "justify-between");

/** Para quem assina: Minhas partidas (com a chave ligada) e a loja de Shards (quando ela está na página). */
export function AtalhoAssinante({ partidas, shards }: { partidas: boolean; shards: boolean }) {
  const t = useTranslations("battlepass");
  if (!partidas && !shards) return null;
  return (
    <div className="grid gap-2" data-bp-atalho="assinante">
      {partidas && (
        <Link href="/me?tab=conta" className={LINHA}>
          <span className="flex items-center gap-2">
            <ListChecks size={16} aria-hidden="true" />
            {t("memberMatches")}
          </span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
      {shards && (
        <a href="#shards" className={LINHA}>
          <span className="flex items-center gap-2">
            <Gem size={16} aria-hidden="true" />
            {t("memberShards")}
          </span>
          <ArrowRight size={14} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
