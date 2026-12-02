// "O que vem no Battlepass", ao lado do painel na primeira dobra: a análise das partidas (as ranked e as da liga, com
// o Relatório FORMULADOTA), os Shards do mês, uma análise ao vivo por mês na live do PPA, as salas próprias e a liga de
// assinantes quando chegarem, o selo e a garantia. A party com o PPA não entra: ela se vende por partida na /fila
// (decisão do PPA, 30/11/2026). Desenhado no servidor.

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { BadgeCheck, Gem, LineChart, MonitorPlay, ShieldCheck, Swords, User } from "lucide-react";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { formatarNumero } from "@/lib/progresso/extrato";
import { cn } from "@/lib/utils";
import { HexBadge, Panel, plate } from "@/components/v2";
import { CARD_TITLE, SECTION_TITLE } from "./layout";

function SmallBenefit({ icon, title, children, data }: { icon: ReactNode; title: string; children: ReactNode; data?: Record<`data-${string}`, string> }) {
  return (
    <Panel as="article" className="flex h-full items-start gap-4 p-5" {...data}>
      <HexBadge size={46}>{icon}</HexBadge>
      <div className="min-w-0 flex-1 space-y-2">
        <h3 className={CARD_TITLE}>{title}</h3>
        {children}
      </div>
    </Panel>
  );
}

/** A análise das partidas: o conteúdo principal do Battlepass (decisão do PPA, 02/12/2026). */
function AnalysisBenefit() {
  const t = useTranslations("battlepass");
  return (
    <SmallBenefit icon={<LineChart size={20} className="text-gold" aria-hidden="true" />} title={t("analysisTitle")}>
      <p className="text-sm leading-relaxed text-text-body">{t("analysisText")}</p>
    </SmallBenefit>
  );
}

/** O bônus de Shards de quem assina (decisão do PPA, 02/12/2026): o valor vem da configuração, a mesma do crédito. */
function ShardsBenefit() {
  const t = useTranslations("battlepass");
  return (
    <SmallBenefit
      icon={<Gem size={20} className="text-info" aria-hidden="true" />}
      title={t("bonusTitle", { shards: formatarNumero(BATTLEPASS.bonusShards) })}
      data={{ "data-bp-bonus": String(BATTLEPASS.bonusShards) }}
    >
      <p className="text-sm leading-relaxed text-text-body">{t("bonusText")}</p>
    </SmallBenefit>
  );
}

/** Uma análise de partida por mês, ao vivo na live do PPA, a pedido de quem assina (decisão do PPA, 02/12/2026). */
function LiveAnalysisBenefit() {
  const t = useTranslations("battlepass");
  return (
    <SmallBenefit icon={<MonitorPlay size={20} className="text-gold" aria-hidden="true" />} title={t("liveTitle")} data={{ "data-bp-analise-ao-vivo": "" }}>
      <p className="text-sm leading-relaxed text-text-body">{t("liveText")}</p>
    </SmallBenefit>
  );
}

function RoomsBenefit({ roomsOn }: { roomsOn: boolean }) {
  const t = useTranslations("battlepass");
  return (
    <SmallBenefit icon={<Swords size={20} className="text-gold" aria-hidden="true" />} title={roomsOn ? t("roomsTitleOn") : t("roomsTitle")}>
      <p className="text-sm leading-relaxed text-text-body">{roomsOn ? t("roomsText") : t("roomsSoonText")}</p>
    </SmallBenefit>
  );
}

function BadgeBenefit() {
  const t = useTranslations("battlepass");
  return (
    <SmallBenefit icon={<BadgeCheck size={20} className="text-gold" aria-hidden="true" />} title={t("badgeTitle")}>
      <p className="text-sm leading-relaxed text-text-body">{t("badgeText")}</p>
      <div aria-hidden="true" className="flex items-center gap-2.5 rounded-sm border border-border-subtle bg-bg-deep/60 px-3 py-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-bg-elevated text-text-muted">
          <User size={16} />
        </span>
        <span className="truncate text-sm font-medium text-text-display">{t("badgeSample")}</span>
        <span className={cn(plate({ kind: "tag", tone: "gold" }), "shrink-0")}>{t("badgeLabel")}</span>
      </div>
    </SmallBenefit>
  );
}

function GuaranteeBenefit() {
  const t = useTranslations("battlepass");
  return (
    <SmallBenefit icon={<ShieldCheck size={20} className="text-gold" aria-hidden="true" />} title={t("guaranteeCardTitle")}>
      <p className="text-sm leading-relaxed text-text-body">{t("guaranteeCardText")}</p>
    </SmallBenefit>
  );
}

interface IncludesProps {
  /** Salas criadas pelo jogador no ar (flag salas_manuais): o item deixa de dizer "quando chegarem". */
  roomsOn: boolean;
}

export function BattlepassIncludes({ roomsOn }: IncludesProps) {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-leva" className="space-y-4 2xl:space-y-5">
      <h2 id="bp-leva" className={SECTION_TITLE}>
        {t("includesTitle")}
      </h2>
      <div className="grid gap-4 2xl:gap-5">
        <AnalysisBenefit />
        <ShardsBenefit />
        <LiveAnalysisBenefit />
        <RoomsBenefit roomsOn={roomsOn} />
        <BadgeBenefit />
        <GuaranteeBenefit />
      </div>
    </section>
  );
}
