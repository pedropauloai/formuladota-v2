"use client";

// "Seu saldo", a coluna da direita da /fila (pedido do PPA de 01/12/2026: quem comprou vê o saldo, a vez e o
// histórico do que jogou com ele, para conferir sem perguntar). O saldo em partidas, a vez (na party, na fila
// com a posição, ou o saldo que acabou) e o extrato aberto, do mais novo para o mais antigo, com o link de cada
// partida jogada. O extrato muda pouco: lê o banco ao abrir a página e quando o saldo muda. Sem login, como funciona.

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Gamepad2, Hourglass, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { CtaWarp, Panel, plate } from "@/components/v2";
import { remainingMatches, type MyQueue, type MyQueueEntry } from "@/lib/loja/fila/model";
import type { StatementEvent } from "@/lib/loja/fila/statement";
import { meuExtrato } from "@/app/fila/actions";
import { partyMatchHref } from "@/lib/dota/match-href";
import { StatementList } from "./statement-list";

/** Abre o Dota pela Steam no computador; no celular o link não faz nada, por isso some lá. */
const OPEN_DOTA_URL = "steam://rungameid/570";
// A partida jogada abre no placar do site.
const matchHref = (id: string) => partyMatchHref(id);

function Called({ dotaId }: { dotaId: string | null }) {
  const t = useTranslations("fila");
  return (
    <div className="space-y-2.5 rounded-sm border-2 border-play-primary bg-play-primary/10 p-4">
      <p className="flex items-center gap-2 font-display-condensed text-[2rem] uppercase leading-none text-play-primary">
        <Gamepad2 size={24} aria-hidden="true" /> {t("calledTitle")}
      </p>
      <p className="text-sm text-text-body">{t("calledText")}</p>
      {dotaId && <p className="text-xs text-text-muted">{t("dotaId", { id: dotaId })}</p>}
      <a href={OPEN_DOTA_URL} className={cn(plate({ kind: "cta", block: true }), "hidden md:inline-flex")}>
        <CtaWarp />
        {t("openDota")}
      </a>
    </div>
  );
}

function Waiting({ entry, onAir }: { entry: MyQueueEntry; onAir: boolean }) {
  const t = useTranslations("fila");
  const next = entry.matchesUntilTurn === 0 || entry.position === 1;
  return (
    <div className="space-y-1.5 rounded-sm border border-gold/40 bg-bg-deep/50 p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-text-display">
        <Hourglass size={15} className="text-gold" aria-hidden="true" /> {t("waitingTitle")}
        {entry.position !== null && (
          <span data-fila-posicao={entry.position} className="ml-auto font-display-condensed text-[2.2rem] leading-none text-gold">
            {t("waitingPosition", { position: entry.position })}
          </span>
        )}
      </p>
      <p className="text-sm text-text-body">{next ? t("waitingNext") : t("waitingIn", { count: entry.matchesUntilTurn ?? 0 })}</p>
      {/* Comprou fora da live: a fila só anda quando a live começar. */}
      <p className="text-xs leading-relaxed text-text-muted">{t(onAir ? "waitingHint" : "waitingHintOffAir")}</p>
    </div>
  );
}

function Finished({ entry }: { entry: MyQueueEntry }) {
  const t = useTranslations("fila");
  const done = entry.state === "concluido";
  const Icon = done ? CheckCircle2 : XCircle;
  return (
    <p className="flex items-start gap-2.5 rounded-sm border border-border-strong bg-bg-deep/50 p-4 text-sm text-text-body">
      <Icon size={18} className={cn("mt-0.5 shrink-0", done ? "text-play-primary" : "text-text-muted")} aria-hidden="true" />
      <span>
        {done && <span className="block font-medium text-text-display">{t("doneTitle")}</span>}
        {done ? t("doneText", { count: entry.played }) : t("removedText")}
      </span>
    </p>
  );
}

/** O extrato da pessoa: o fixo da prévia ou o do banco, lido de novo só quando o saldo muda. */
function useStatement(enabled: boolean, version: string, fixed: StatementEvent[] | undefined) {
  const [events, setEvents] = useState<StatementEvent[] | null>(fixed ?? null);
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  useEffect(() => {
    if (fixed || !enabled) return;
    start(async () => {
      const result = await meuExtrato().catch(() => null);
      if (result?.ok) {
        setEvents(result.events);
        setFailed(false);
      } else setFailed(true);
    });
  }, [enabled, version, fixed]);
  return { events, failed };
}

function Statement({ events, failed }: { events: StatementEvent[] | null; failed: boolean }) {
  const t = useTranslations("fila");
  return (
    <section className="flex min-h-0 flex-1 flex-col border-t border-border-subtle pt-3">
      <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">{t("statementTitle")}</h3>
      <div className="mt-1 min-h-0 flex-1 overflow-y-auto pr-1 lg:max-h-[520px]">
        {events ? (
          <StatementList events={events} matchHref={matchHref} />
        ) : failed ? (
          <p role="alert" className="py-2 text-sm text-error">
            {t("statementError")}
          </p>
        ) : (
          <p className="py-2 text-sm text-text-muted">{t("statementLoading")}</p>
        )}
      </div>
    </section>
  );
}

interface MyBalanceProps {
  mine: MyQueue | null;
  loggedIn: boolean;
  onAir: boolean;
  dotaId: string | null;
  /** Prévia de comprador do admin: o extrato de exemplo, sem ler o banco. */
  statement?: StatementEvent[];
  /** Como funciona, desenhado no servidor: o lugar do extrato para quem ainda não comprou. */
  howItWorks: React.ReactNode;
  className?: string;
}

export function MyBalance({ mine, loggedIn, onAir, dotaId, statement, howItWorks, className }: MyBalanceProps) {
  const t = useTranslations("fila");
  const entries = mine?.entries ?? [];
  const called = entries.find((e) => e.state === "na_party");
  const waiting = entries.find((e) => e.state === "aguardando");
  const finished = entries.find((e) => e.state === "concluido" || e.state === "removido");
  const balance = [called, waiting].reduce((sum, e) => sum + (e ? remainingMatches(e) : 0), 0);
  const version = entries.map((e) => `${e.id}:${e.state}:${e.matches}:${e.played}`).join("|");
  const { events, failed } = useStatement(loggedIn, version, statement);
  // Quem já comprou vê o extrato, mesmo com o saldo acabado há dias; quem nunca comprou, como funciona.
  const showStatement = loggedIn && (entries.length > 0 || (events?.length ?? 0) > 0);
  const state = called ? "na_party" : waiting ? "aguardando" : (finished?.state ?? "sem_saldo");

  return (
    <Panel as="section" className="flex h-full min-h-0 flex-col gap-4 p-5" wrapperClassName={className}>
      <h2 className="font-display-condensed text-[1.9rem] uppercase leading-none text-text-display">{loggedIn ? t("balanceTitle") : t("howTitle")}</h2>
      {loggedIn && (
        <div data-fila-vez={state} className="space-y-3">
          <p data-fila-saldo={balance} className="flex items-end gap-2">
            <span className="font-display-condensed text-[4.4rem] leading-[0.8] tabular-nums text-gold [text-shadow:0_0_18px_var(--fd-raw-gold-glow)]">{balance}</span>{" "}
            <span className="pb-1 font-display text-sm uppercase tracking-[0.12em] text-text-muted">{t("balanceMatches", { count: balance })}</span>
          </p>
          {called ? <Called dotaId={dotaId} /> : waiting ? <Waiting entry={waiting} onAir={onAir} /> : finished ? <Finished entry={finished} /> : null}
        </div>
      )}
      {showStatement ? (
        <Statement events={events} failed={failed} />
      ) : loggedIn ? (
        <section className="space-y-3 border-t border-border-subtle pt-3">
          <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">{t("howTitle")}</h3>
          {howItWorks}
        </section>
      ) : (
        howItWorks
      )}
    </Panel>
  );
}
