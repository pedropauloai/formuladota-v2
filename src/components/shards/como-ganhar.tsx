// "Como ganhar Shards" na loja de Shards da /planos (pedido do PPA, 02/12/2026): cada fonte e quanto dá, e o XP que sobe
// o nível. Os números vêm prontos de lerComoGanhar (src/lib/progresso/regras.ts), cada um de onde é creditado; os
// atributos data-* são o contrato do e2e, que confere a tela contra o banco. Desenhado no servidor.

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Crown, Package, Swords, Trophy } from "lucide-react";
import { ShardIcon } from "./shard-icon";
import { formatPrice } from "@/lib/loja/money";
import { formatarNumero } from "@/lib/progresso/extrato";
import type { ComoGanhar as Regras } from "@/lib/progresso/regras";
import { Panel } from "@/components/v2";
import { SECAO, TITULO_SECAO } from "./estilo";

const SUBTITULO = "font-display-condensed text-[1.6rem] uppercase leading-none text-text-display";

function Shards({ valor, mais = true }: { valor: number; mais?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 font-display-condensed text-[1.5rem] leading-none tabular-nums text-gold">
      <ShardIcon size={14} />
      {mais ? "+" : ""}
      {formatarNumero(valor)}
    </span>
  );
}

interface LinhaProps {
  icone: ReactNode;
  rotulo: string;
  valor: ReactNode;
  nota?: string;
  dados: Record<`data-${string}`, string>;
}

function Linha({ icone, rotulo, valor, nota, dados }: LinhaProps) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3" {...dados}>
      <span className="flex min-w-0 items-center gap-3 text-sm font-medium text-text-display">
        {icone}
        {rotulo}
      </span>
      <span className="flex items-baseline gap-2">
        {valor}
        {nota && <span className="text-xs text-text-muted">{nota}</span>}
      </span>
    </li>
  );
}

const ICONE = "size-4 shrink-0 text-text-muted";

function FontesDeShards({ regras, battlepassAVenda }: { regras: Regras; battlepassAVenda: boolean }) {
  const t = useTranslations("shards");
  const menorPacote = regras.pacotes.reduce<Regras["pacotes"][number] | null>((m, p) => (!m || p.precoCents < m.precoCents ? p : m), null);
  return (
    <ul className="divide-y divide-border-subtle">
      {regras.partida && regras.partida.shards > 0 && (
        <Linha
          icone={<Swords className={ICONE} aria-hidden="true" />}
          rotulo={t("earnMatch")}
          valor={<Shards valor={regras.partida.shards} />}
          nota={t("earnPerMatch")}
          dados={{ "data-ganho": "partida", "data-shards": String(regras.partida.shards) }}
        />
      )}
      {regras.marcos.map((m) => (
        <Linha
          key={m.partidas}
          icone={<Trophy className={ICONE} aria-hidden="true" />}
          rotulo={t("earnMilestone", { count: m.partidas })}
          valor={<Shards valor={m.shards} />}
          nota={t("earnOnce")}
          dados={{ "data-ganho": `marco-${m.partidas}`, "data-shards": String(m.shards) }}
        />
      ))}
      {regras.battlepass !== null && (
        <Linha
          icone={<Crown className={ICONE} aria-hidden="true" />}
          rotulo="Battlepass"
          valor={<Shards valor={regras.battlepass} />}
          nota={t(battlepassAVenda ? "earnPerMonth" : "earnPerMonthSoon")}
          dados={{ "data-ganho": "battlepass", "data-shards": String(regras.battlepass) }}
        />
      )}
      {menorPacote && (
        <Linha
          icone={<Package className={ICONE} aria-hidden="true" />}
          rotulo={t("earnPacks")}
          valor={<Shards valor={menorPacote.shards} mais={false} />}
          nota={t("earnPacksFrom", { price: formatPrice(menorPacote.precoCents) })}
          dados={{ "data-ganho": "pacotes", "data-shards": String(menorPacote.shards) }}
        />
      )}
    </ul>
  );
}

function FontesDeXp({ xp }: { xp: Regras["xp"] }) {
  const t = useTranslations("shards");
  const linhas = [
    xp.partida !== null && { chave: "partida", rotulo: t("earnMatch"), valor: t("earnXp", { xp: formatarNumero(xp.partida) }) },
    xp.porReal !== null && { chave: "compra", rotulo: t("earnXpBuy"), valor: t("earnXpPerReal", { xp: formatarNumero(xp.porReal) }) },
    xp.quiz !== null && { chave: "quiz", rotulo: t("earnXpQuiz"), valor: t("earnXp", { xp: formatarNumero(xp.quiz) }) },
  ].filter((l): l is { chave: string; rotulo: string; valor: string } => !!l);
  return (
    <ul className="divide-y divide-border-subtle">
      {linhas.map((l) => (
        <li key={l.chave} data-xp-de={l.chave} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
          <span className="font-medium text-text-display">{l.rotulo}</span>
          <span className="font-display-condensed text-[1.35rem] leading-none tabular-nums text-text-display">{l.valor}</span>
        </li>
      ))}
    </ul>
  );
}

function ShardsPorNivel({ niveis }: { niveis: Regras["niveis"] }) {
  const t = useTranslations("shards");
  return (
    <ol className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-10">
      {niveis.map((n) => (
        <li
          key={n.nivel}
          data-nivel={n.nivel}
          data-shards={n.shards}
          className="flex flex-col gap-1 rounded-sm border border-border-subtle bg-bg-deep/60 px-2.5 py-1.5"
        >
          <span className="whitespace-nowrap text-[0.7rem] font-medium uppercase tracking-wide text-text-muted">{t("earnLevel", { level: n.nivel })}</span>
          <span className="font-display-condensed text-[1.3rem] leading-none tabular-nums text-gold">{formatarNumero(n.shards)}</span>
        </li>
      ))}
    </ol>
  );
}

export function ComoGanhar({ regras, battlepassAVenda }: { regras: Regras; battlepassAVenda: boolean }) {
  const t = useTranslations("shards");
  return (
    <section aria-labelledby="shards-ganhar" data-shards-ganhar className={SECAO}>
      <h2 id="shards-ganhar" className={TITULO_SECAO}>
        {t("earnTitle")}
      </h2>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <Panel wrapperClassName="h-full" className="h-full px-5 py-2">
          <FontesDeShards regras={regras} battlepassAVenda={battlepassAVenda} />
        </Panel>
        <Panel wrapperClassName="h-full" className="h-full space-y-1 px-5 pb-2 pt-4">
          <h3 className={SUBTITULO}>{t("earnXpTitle")}</h3>
          <FontesDeXp xp={regras.xp} />
        </Panel>
      </div>
      {regras.niveis.length > 0 && (
        <Panel className="space-y-3 p-5">
          <h3 className={SUBTITULO}>{t("earnLevelsTitle")}</h3>
          <ShardsPorNivel niveis={regras.niveis} />
        </Panel>
      )}
    </section>
  );
}
