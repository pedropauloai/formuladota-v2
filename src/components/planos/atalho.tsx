// O atalho embaixo do painel da primeira dobra. Para quem nunca assinou, com Minhas partidas no ar (chave
// minhas_partidas): o relatório grátis da última ranked, que se pede na aba Histórico da conta do perfil (um por pessoa, spec em
// docs/battlepass/analise.md). Para quem assina: o caminho para as partidas e para a loja de Shards da própria página.

import { useTranslations } from "next-intl";
import { ArrowRight, FileSearch, Gem, ListChecks } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { HexBadge, Panel, plate } from "@/components/v2";

/** O relatório grátis, para quem ainda não assinou. */
export function AtalhoGratis() {
  const t = useTranslations("battlepass");
  return (
    <Panel className="flex items-start gap-4 p-5" data-bp-atalho="gratis">
      <HexBadge size={44}>
        <FileSearch size={18} className="text-gold" aria-hidden="true" />
      </HexBadge>
      <div className="min-w-0 space-y-3">
        <div className="space-y-1">
          <p className="font-display-condensed text-[1.45rem] uppercase leading-[0.95] text-text-display">{t("freeReportTitle")}</p>
          <p className="font-body text-sm leading-snug text-text-muted">{t("freeReportText")}</p>
        </div>
        <Link href="/minhas-partidas" className={plate({ kind: "ghost", small: true })}>
          {t("freeReportCta")}
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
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
