// "Como funciona" da fila: os três passos e as regras que respondem o medo de quem paga (não estar na hora, a
// live acabar antes da vez). Sem moldura: na coluna do saldo de quem entrou e ainda não comprou, um embaixo do
// outro; para o visitante, numa faixa embaixo das colunas, lado a lado. Desenhado no servidor.

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function HowItWorks({ layout = "stack" }: { layout?: "stack" | "row" }) {
  const t = useTranslations("fila");
  const steps = [t("how1"), t("how2"), t("how3")];
  const row = layout === "row";
  return (
    <section className="space-y-3" data-fila-como-funciona={layout}>
      <ol className={cn(row ? "grid gap-4 md:grid-cols-3" : "space-y-3")}>
        {steps.map((step, i) => (
          <li key={step} className="flex items-start gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-sm border border-gold/50 font-display text-base leading-none text-gold">
              {i + 1}
            </span>
            <span className="pt-1 text-sm leading-relaxed text-text-body">{step}</span>
          </li>
        ))}
      </ol>
      <ul className={cn("border-t border-border-subtle pt-3 text-sm leading-relaxed text-text-muted", row ? "grid gap-x-4 gap-y-2 md:grid-cols-2" : "space-y-2")}>
        <li>{t("rulesNoShow")}</li>
        <li>{t("rulesCarry")}</li>
      </ul>
    </section>
  );
}
