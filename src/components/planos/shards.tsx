// O bônus de Shards do Battlepass: quanto cai a cada 30 dias pagos (src/lib/battlepass/config.ts) e o que ele compra
// pela tabela de trocas da loja (src/lib/planos/oferta.ts), com o extrato real de um assinante de teste ao lado. O
// data-bp-bonus é contrato do teste do anual (scripts/battlepass/e2e-anual.mjs): o valor e "Shards todo mês" no texto.

import { useTranslations } from "next-intl";
import { Gem, Sparkles, Swords } from "lucide-react";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { RARITY_META } from "@/lib/cosmetics";
import { formatPrice } from "@/lib/loja/money";
import { formatarNumero } from "@/lib/progresso/extrato";
import { oQueOBonusCompra, type TrocaDoBonus } from "@/lib/planos/oferta";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/v2";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";
import { CAPTURAS } from "./capturas";
import { Tela } from "./tela";

function Linha({ troca }: { troca: TrocaDoBonus }) {
  const t = useTranslations("battlepass");
  const { chave } = troca;
  const partida = chave === "partida";
  const raridade = chave === "partida" ? null : RARITY_META[chave];
  return (
    <li
      data-bp-troca={troca.chave}
      className={cn("flex items-center gap-2 py-2.5 sm:gap-3", partida && "-mx-3 rounded-sm bg-gold/[0.07] px-3 py-3.5")}
    >
      {partida ? <Swords size={18} className="shrink-0 text-gold" aria-hidden="true" /> : <Sparkles size={16} className={cn("shrink-0", raridade?.text)} aria-hidden="true" />}
      <span className={cn("min-w-0 flex-1 text-sm", partida ? "font-semibold text-text-display" : "text-text-body")}>
        {partida ? t("bonusMatch") : t("bonusCosmetic")} {raridade && <span className={cn("font-semibold", raridade.text)}>{raridade.label}</span>}
      </span>
      <span className="flex items-center gap-1.5 font-display-condensed text-[1.35rem] leading-none tabular-nums text-gold">
        {formatarNumero(troca.shards)}
        <Gem size={13} className="text-info" aria-hidden="true" />
      </span>
      <span className="w-[4.5rem] shrink-0 text-right text-xs sm:w-[6.5rem] text-text-muted">{t("bonusMonths", { count: troca.meses })}</span>
    </li>
  );
}

/** seatCents: o preço da partida na fila, do catálogo da loja; null sem catálogo, e a linha some. */
export function BeneficioShards({ seatCents }: { seatCents: number | null }) {
  const t = useTranslations("battlepass");
  const shards = formatarNumero(BATTLEPASS.bonusShards);
  return (
    <section aria-labelledby="bp-shards" data-bp-bonus={BATTLEPASS.bonusShards} className={cn(WRAP, "space-y-6")}>
      <header className="space-y-3">
        <h2 id="bp-shards" className={SECTION_TITLE}>
          {t("bonusTitle", { shards })}
        </h2>
        <p className={SECTION_LEAD}>{t("bonusText")}</p>
      </header>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-8">
        <Panel className="min-w-0 space-y-2 px-3 pb-3 pt-4 sm:px-5">
          <h3 className="font-display-condensed text-[1.35rem] uppercase leading-none text-text-muted">{t("bonusBuysTitle", { shards })}</h3>
          <ul className="divide-y divide-border-subtle">
            {oQueOBonusCompra().map((troca) => (
              <Linha key={troca.chave} troca={troca} />
            ))}
          </ul>
        </Panel>
        <div className="min-w-0 space-y-4">
          <Tela captura={CAPTURAS.bonusNoExtrato} alt={t("bonusShotAlt")} legenda={t("bonusShotCaption")} tamanhos="(min-width: 1024px) 55vw, 100vw" />
          {seatCents !== null && (
            <p className="border-l-2 border-gold pl-3 font-body text-sm leading-relaxed text-text-body md:text-base">
              {t("bonusSeat", { price: formatPrice(seatCents), shards })}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
