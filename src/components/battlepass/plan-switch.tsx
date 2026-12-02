"use client";

// A escolha entre o plano mensal e o anual no painel do Battlepass: dois botões de metal do kit 2.0, o anual com o
// selo dos meses grátis (calculado da configuração). O preço e as formas de pagar abaixo seguem o plano escolhido.

import { useTranslations } from "next-intl";
import { PLANOS, annualFreeMonths, type Plano } from "@/lib/battlepass/plano";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";

export function PlanSwitch({ plano, onChange }: { plano: Plano; onChange: (plano: Plano) => void }) {
  const t = useTranslations("battlepass");
  const free = annualFreeMonths();
  return (
    <div role="group" aria-label={t("planLabel")} data-bp-planos={plano} className="grid grid-cols-2 gap-2 pt-2.5">
      {PLANOS.map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={plano === p}
          data-bp-plano={p}
          onClick={() => onChange(p)}
          className={cn(plate({ kind: "tab" }), "relative min-h-12 w-full")}
        >
          {t(`plans.${p}`)}
          {p === "anual" && free > 0 && (
            <span className={cn(plate({ kind: "tag", tone: "gold" }), "pointer-events-none absolute -top-2.5 right-1.5 whitespace-nowrap")}>
              {t("freeMonths", { count: free })}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
