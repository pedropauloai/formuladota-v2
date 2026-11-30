"use client";

// O extrato de quem comprou (decisão 30), embaixo da vez da pessoa na /party: abre num toque e só aí lê o
// banco, porque muda pouco e a página já se atualiza sozinha para a fila.

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { plate } from "@/components/v2";
import type { StatementEvent } from "@/lib/loja/fila/statement";
import { cn } from "@/lib/utils";
import { meuExtrato } from "@/app/party/actions";
import { StatementList } from "./statement-list";

export function MyStatement() {
  const t = useTranslations("fila");
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<StatementEvent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, startLoading] = useTransition();
  const load = () =>
    startLoading(async () => {
      setFailed(false);
      const result = await meuExtrato().catch(() => null);
      if (result?.ok) setEvents(result.events);
      else setFailed(true);
    });
  const toggle = () => {
    setOpen(!open);
    if (!open && !events) load();
  };
  return (
    <section className="border-t border-border-subtle pt-3">
      <button type="button" onClick={toggle} aria-expanded={open} className={plate({ kind: "ghost", small: true })} data-fila-ver-extrato>
        {t(open ? "statementClose" : "statementOpen")}
        <ChevronDown size={14} aria-hidden="true" className={cn("transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="pt-2">
          {loading && !events && <p className="text-sm text-text-muted">{t("statementLoading")}</p>}
          {failed && (
            <p role="alert" className="text-sm text-error">
              {t("statementError")}
            </p>
          )}
          {events && <StatementList events={events} />}
        </div>
      )}
    </section>
  );
}
