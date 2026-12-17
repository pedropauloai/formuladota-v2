// A assinatura inclui o bônus; pacotes, saldo e trocas pertencem à loja de Shards.
import { useTranslations } from "next-intl";
import { ShardIcon } from "@/components/shards/shard-icon";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { formatarNumero } from "@/lib/progresso/extrato";
import { cn } from "@/lib/utils";
import { SECTION_LEAD, SECTION_TITLE, WRAP } from "@/components/battlepass/layout";

export function BeneficioShards() {
  const t = useTranslations("battlepass");
  return (
    <section aria-labelledby="bp-shards" data-bp-bonus={BATTLEPASS.bonusShards} className={cn(WRAP, "flex gap-4")}>
      <ShardIcon size={46} className="shrink-0" />
      <div className="min-w-0 space-y-3">
        <h2 id="bp-shards" className={SECTION_TITLE}>
          {t("bonusTitle", { shards: formatarNumero(BATTLEPASS.bonusShards) })}
        </h2>
        <p className={SECTION_LEAD}>{t("bonusText")}</p>
        <p className="font-body text-sm leading-snug text-text-muted">{t.rich("ruleDay8", { b: (chunks) => <strong className="font-semibold text-text-display">{chunks}</strong> })}</p>
      </div>
    </section>
  );
}
