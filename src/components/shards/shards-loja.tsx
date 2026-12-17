// A loja de /planos/shards e o saldo autorizado de quem a visita.
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { ShardIcon } from "./shard-icon";
import { Link } from "@/i18n/navigation";
import { formatarNumero } from "@/lib/progresso/extrato";
import type { LojaDeShards } from "@/lib/loja/shards/pagina";
import { Panel, textLink } from "@/components/v2";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { cn } from "@/lib/utils";
import styles from "./vitrine.module.css";
import { Pacotes } from "./pacotes";
import { Trocas } from "./trocas";
import { Devolucoes } from "./devolucoes";
import { ComoGanhar } from "./como-ganhar";

function Saldo({ saldo }: { saldo: number }) {
  const t = useTranslations("shards");
  return (
    <Panel tone="neutral" className="flex flex-wrap items-center gap-5 px-5 py-4" data-shards-saldo={saldo}>
      <div className="space-y-1">
        <p className="text-sm font-medium uppercase tracking-wide text-text-muted">{t("balanceLabel")}</p>
        <p className="flex items-center gap-2 font-display-condensed text-[2.8rem] leading-none tabular-nums text-gold">
          <ShardIcon size={24} />
          {formatarNumero(saldo)}
        </p>
      </div>
      <Link href="/progresso" className={textLink}>
        {t("statementLink")} <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </Panel>
  );
}

/** battlepassAVenda: o bônus do Battlepass aparece como "quando o Battlepass voltar" enquanto ele está fora de venda. */
export function ShardsLoja({ loja, battlepassAVenda }: { loja: LojaDeShards; battlepassAVenda: boolean }) {
  const t = useTranslations("shards");
  return (
    <div className={styles.shop}>
      <section id="shards" aria-labelledby="shards-titulo" data-shards-loja className={cn(WRAP, "space-y-6 pt-6 md:pt-8")}>
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <h1 id="shards-titulo" className={SECTION_TITLE}>
              {t.rich("title", { gold: (chunks) => <span className="text-gold [text-shadow:0_0_28px_var(--fd-raw-gold-glow)]">{chunks}</span> })}
            </h1>
            <p className={SECTION_LEAD}>{t("lead")}</p>
          </div>
          {loja.saldo !== null && <Saldo saldo={loja.saldo} />}
        </header>
        <nav aria-labelledby="shards-titulo" className={styles.shortcuts}>
          <a href="#shards-comprar">{t("earnPacks")}</a>
          <a href="#shards-trocar">{t("tradeTitle")}</a>
          {loja.comoGanhar && <a href="#shards-ganhar">{t("earnTitle")}</a>}
          {loja.devolucoes.length > 0 && <a href="#shards-devolver">{t("refundTitle")}</a>}
        </nav>
        <Pacotes pacotes={loja.pacotes} logado={loja.logado} pendente={loja.pendente} mpPublicKey={loja.mpPublicKey} />
        <Devolucoes pacotes={loja.devolucoes} />
        <Trocas saldo={loja.saldo} temSteam={loja.temSteam} cosmeticos={loja.cosmeticos} />
        {loja.comoGanhar && <ComoGanhar regras={loja.comoGanhar} battlepassAVenda={battlepassAVenda} />}
      </section>
    </div>
  );
}
