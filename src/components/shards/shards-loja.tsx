// A loja de Shards no fim da /planos, depois do Battlepass (spec: docs/loja/shards.md): o nome e o saldo, os pacotes,
// as trocas, os pacotes que ainda se devolvem e como ganhar Shards. Os dados vêm lidos do servidor (lerLojaDeShards);
// cada parte que age é um componente do navegador e recarrega a página depois de cada ação. O id "shards" é a âncora
// do atalho de quem assina, no alto da página.

import { useTranslations } from "next-intl";
import { ArrowRight, Gem } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { formatarNumero } from "@/lib/progresso/extrato";
import type { LojaDeShards } from "@/lib/loja/shards/pagina";
import { Panel, textLink } from "@/components/v2";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { cn } from "@/lib/utils";
import { Pacotes } from "./pacotes";
import { Trocas } from "./trocas";
import { Devolucoes } from "./devolucoes";
import { ComoGanhar } from "./como-ganhar";

function Saldo({ saldo }: { saldo: number }) {
  const t = useTranslations("shards");
  return (
    <Panel tone="neutral" className="flex items-center gap-5 px-5 py-4" data-shards-saldo={saldo}>
      <div className="space-y-1">
        <p className="text-sm font-medium uppercase tracking-wide text-text-muted">{t("balanceLabel")}</p>
        <p className="flex items-center gap-2 font-display-condensed text-[2.8rem] leading-none tabular-nums text-gold">
          <Gem size={24} className="text-info" aria-hidden="true" />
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
    <section id="shards" aria-labelledby="shards-titulo" data-shards-loja className={cn(WRAP, "relative scroll-mt-6 space-y-10")}>
      <header className="flex flex-wrap items-end justify-between gap-5 border-t border-border-subtle pt-12 md:pt-16">
        <div className="max-w-2xl space-y-3">
          <h2 id="shards-titulo" className={SECTION_TITLE}>
            {t.rich("title", { gold: (chunks) => <span className="text-gold [text-shadow:0_0_28px_var(--fd-raw-gold-glow)]">{chunks}</span> })}
          </h2>
          <p className={SECTION_LEAD}>{t("lead")}</p>
        </div>
        {loja.saldo !== null && <Saldo saldo={loja.saldo} />}
      </header>
      <Pacotes pacotes={loja.pacotes} logado={loja.logado} pendente={loja.pendente} mpPublicKey={loja.mpPublicKey} />
      <Trocas saldo={loja.saldo} temSteam={loja.temSteam} cosmeticos={loja.cosmeticos} />
      <Devolucoes pacotes={loja.devolucoes} />
      {loja.comoGanhar && <ComoGanhar regras={loja.comoGanhar} battlepassAVenda={battlepassAVenda} />}
    </section>
  );
}
