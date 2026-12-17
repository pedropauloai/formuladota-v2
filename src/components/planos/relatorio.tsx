// Resumo independente do relatório de qualquer jogador. O replay público continua opcional.
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, ChartLine, Play, CircleCheck, Crosshair, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { HexBadge, plate, textLink } from "@/components/v2";
import { BP_HEX, CARD_TITLE, SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { Link } from "@/i18n/navigation";
import { EXEMPLO_PUBLICO_RELATORIO } from "@/lib/analise/relatorio/exemplo-publico";
import { replayUrl } from "@/lib/dota/timeline/replay-links";

const PARTES: readonly { chave: "Errors" | "Wins" | "Task" | "Trend"; icon: LucideIcon; cor: string }[] = [
  { chave: "Errors", icon: TriangleAlert, cor: "text-brand-text" },
  { chave: "Wins", icon: CircleCheck, cor: "text-play-primary" },
  { chave: "Task", icon: Crosshair, cor: "text-gold" },
  { chave: "Trend", icon: ChartLine, cor: "text-gold" },
];

export function BeneficioRelatorio({ acesso }: { acesso: ReactNode }) {
  const t = useTranslations("battlepass");
  const rt = useTranslations("planos.report");
  return (
    <section aria-labelledby="bp-relatorio" className={cn(WRAP, "space-y-5")}>
      <header className="space-y-1.5">
        <h2 id="bp-relatorio" className={SECTION_TITLE}>{t("reportTitle")}</h2>
        <p className={SECTION_LEAD}>{t("reportLead")}</p>
      </header>
      <ul className="grid gap-5 @xl:grid-cols-2">
        {PARTES.map(({ chave, icon: Icon, cor }) => (
          <li key={chave} className="flex gap-3">
            <HexBadge size={42} className={BP_HEX}>
              <Icon size={19} className={cor} aria-hidden="true" />
            </HexBadge>
            <div className="min-w-0 space-y-1">
              <h3 className={CARD_TITLE}>{t(`report${chave}Title`)}</h3>
              <p className="font-body text-base leading-snug text-text-body">{t(`report${chave}Text`)}</p>
            </div>
          </li>
        ))}
      </ul>
      {acesso}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={replayUrl(EXEMPLO_PUBLICO_RELATORIO.id, { origem: "planos" })} className={cn(plate({ kind: "ghost" }), "max-w-full gap-2 whitespace-normal")} data-bp-replay-exemplo>
          <Play size={16} className="shrink-0" aria-hidden="true" />
          {rt("replay")}
          <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
        </Link>
        <p className="font-body text-sm leading-snug text-text-muted">{rt("caption")}</p>
      </div>
      <Link href="/meta" className={cn(textLink, "inline-flex min-h-11 items-center gap-2")} data-bp-meta-7000>
        {rt("metaCta")}
        <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}
