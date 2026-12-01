"use client";

// As linhas do extrato (decisão 30), as mesmas para quem comprou (/fila) e para o PPA (mesa da fila):
// a data e o que aconteceu. Na mesa, a partida jogada leva o ID dela, para conferir na OpenDota.

import { useLocale, useTranslations } from "next-intl";
import { STATEMENT_LIMIT, type StatementEvent } from "@/lib/loja/fila/statement";
import { statementText } from "@/lib/loja/fila/statement-text";
import { cn } from "@/lib/utils";

function useEventText() {
  const t = useTranslations("fila");
  const locale = useLocale();
  const day = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
  return (event: StatementEvent): string => statementText(event, (key, values) => t(key, values), (iso) => day.format(new Date(iso)));
}

interface StatementListProps {
  events: StatementEvent[];
  /** Mesa: o ID da partida jogada em texto, para conferir. */
  showMatchId?: boolean;
  /** Quem comprou: o ID da partida jogada vira link para ver a partida. */
  matchHref?: (id: string) => string;
  className?: string;
}

export function StatementList({ events, showMatchId = false, matchHref, className }: StatementListProps) {
  const t = useTranslations("fila");
  const locale = useLocale();
  const text = useEventText();
  const when = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  if (events.length === 0) return <p className={cn("text-sm text-text-muted", className)}>{t("statementEmpty")}</p>;
  return (
    <div className={className}>
      <ol className="divide-y divide-white/[0.06]" data-fila-extrato>
        {events.map((event, i) => (
          <li key={`${event.kind}-${event.at}-${i}`} className="flex items-baseline gap-3 py-2 text-sm" data-fila-extrato-linha={event.kind}>
            <time dateTime={event.at} className="w-[6.5rem] shrink-0 tabular-nums text-text-muted" suppressHydrationWarning>
              {when.format(new Date(event.at))}
            </time>
            <span className="min-w-0 text-text-body">
              {text(event)}
              {showMatchId && !matchHref && event.kind === "jogou" && event.matchId && <span className="ml-1.5 tabular-nums text-text-muted">· {event.matchId}</span>}
              {matchHref && event.kind === "jogou" && event.matchId && (
                <a
                  href={matchHref(event.matchId)}
                  // O placar do site abre na mesma aba; um endereço de fora, em outra.
                  target={matchHref(event.matchId).startsWith("http") ? "_blank" : undefined}
                  rel={matchHref(event.matchId).startsWith("http") ? "noreferrer" : undefined}
                  aria-label={t("matchLinkAria", { id: event.matchId })}
                  className="ml-1.5 tabular-nums text-gold underline-offset-2 hover:underline"
                >
                  {event.matchId}
                </a>
              )}
            </span>
          </li>
        ))}
      </ol>
      {events.length >= STATEMENT_LIMIT && <p className="pt-2 text-xs text-text-muted">{t("statementCapped", { count: STATEMENT_LIMIT })}</p>}
    </div>
  );
}
