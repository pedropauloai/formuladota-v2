"use client";

// Quem está na party do PPA agora e a fila, a coluna da esquerda da /fila, num painel só: a barra de grupo do
// cliente (o PPA, quem joga e as vagas), quem está na party com a partida do dia e a fila com a vez de cada um.
// A fila rola por dentro, para a página caber na tela sem rolar. Nome e avatar públicos (a página recebe só
// isso do servidor); a linha de quem está olhando ganha a marca "você".

import { useTranslations } from "next-intl";
import { Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import { Panel, PartyLineup, plate } from "@/components/v2";
import { OWNER } from "@/lib/loja/owner";
import { partySeatsView, type PublicEntry, type PublicQueue, type PublicQueuedEntry } from "@/lib/loja/fila/model";

function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

/** Avatar e nome com a linha de detalhe embaixo: o nome fica com a largura toda da linha. */
function Who({ entry, mine, detail }: { entry: PublicEntry; mine: boolean; detail: React.ReactNode }) {
  const t = useTranslations("fila");
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <UserAvatar src={entry.avatarUrl ?? undefined} alt={entry.name} fallback={initials(entry.name)} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium text-text-display">{entry.name}</span>
          {entry.battlepass && (
            <span data-fila-selo className={cn(plate({ kind: "tag", tone: "neutral" }), "shrink-0 gap-1")} title={t("battlepass.badgeTitle")}>
              <Crown size={11} className="text-gold" aria-hidden="true" /> Battlepass
            </span>
          )}
          {mine && <span className={cn(plate({ kind: "tag", tone: "gold" }), "shrink-0")}>{t("you")}</span>}
        </span>
        <span className="block truncate text-xs text-text-muted">{detail}</span>
      </span>
    </span>
  );
}

function QueueRow({ entry, mine }: { entry: PublicQueuedEntry; mine: boolean }) {
  const t = useTranslations("fila");
  const turn = entry.matchesUntilTurn === 0 ? t("queueNext") : t("queueIn", { count: entry.matchesUntilTurn });
  // Só diz quantas jogou hoje quando já jogou: "ainda não jogou hoje" é o normal e alongaria a linha.
  const matches = entry.playedToday > 0 ? t("queuePlayedToday", { count: entry.playedToday }) : null;
  return (
    <li className={cn("flex items-center gap-3 py-2", mine && "-mx-2 rounded-sm bg-gold/5 px-2")}>
      <span className="w-7 shrink-0 text-right font-display-condensed text-[1.6rem] leading-none text-gold">{entry.position}</span>
      <Who entry={entry} mine={mine} detail={matches ? `${turn} · ${matches}` : turn} />
    </li>
  );
}

function Lineup({ queue, mine }: { queue: PublicQueue; mine: ReadonlySet<string> }) {
  const t = useTranslations("fila");
  const tl = useTranslations("loja");
  const onAir = queue.live?.status === "ao_vivo";
  const seats = Math.min(4, Math.max(1, queue.live?.seatsPerMatch ?? 4));
  // Lugar livre que já é de quem está com a vez não aparece como vaga: o mesmo número dos overlays da live.
  const view = queue.live ? partySeatsView(queue) : null;
  const held = view ? [...Array<string>(view.reserved).fill(t("queueNext")), ...Array<string>(view.closed).fill(t("partySeatClosed"))] : [];
  // Convida só com live no ar, vaga à venda na party e quem olha ainda fora da fila.
  const viewerIn = [...queue.party, ...queue.queue].some((e) => mine.has(e.id));
  const invite = onAir && (view?.forSale ?? 0) > 0 && !viewerIn;
  return (
    <PartyLineup
      owner={{ avatarUrl: OWNER.avatar, label: OWNER.short }}
      members={queue.party.map((e) => ({ label: e.name, avatarUrl: e.avatarUrl }))}
      youLabel={tl("partyYou")}
      openLabel={tl("partyOpen")}
      ariaLabel={tl("partyAria", { nick: OWNER.nick })}
      seats={seats}
      invite={invite}
      held={held}
      size={44}
    />
  );
}

interface PartyRosterProps {
  queue: PublicQueue;
  mine: ReadonlySet<string>;
  /** Visitante: a fila rola mais cedo, para o como funciona caber embaixo sem rolar a página. */
  compact?: boolean;
  className?: string;
}

export function PartyRoster({ queue, mine, compact = false, className }: PartyRosterProps) {
  const t = useTranslations("fila");
  return (
    <Panel as="section" className="flex h-full min-h-0 flex-col gap-3 p-5" wrapperClassName={className}>
      <h2 className="font-display-condensed text-[1.9rem] uppercase leading-none text-text-display">{t("partyTitle")}</h2>
      <Lineup queue={queue} mine={mine} />
      {queue.party.length > 0 && (
        <ul className="divide-y divide-border-subtle">
          {queue.party.map((entry) => (
            <li key={entry.id} className="flex items-center gap-3 py-2">
              <Who entry={entry} mine={mine.has(entry.id)} detail={<span className="text-play-primary">{t("partyMatchDay", { count: entry.playedToday + 1 })}</span>} />
            </li>
          ))}
        </ul>
      )}
      <section className="flex min-h-0 flex-1 flex-col border-t border-border-subtle pt-3">
        <header className="flex items-baseline justify-between gap-3">
          <h3 className="font-display-condensed text-[1.6rem] uppercase leading-none text-text-display">{t("queueTitle")}</h3>
          <span className="text-xs text-text-muted">{t("queueCount", { count: queue.queue.length })}</span>
        </header>
        {queue.queue.length === 0 ? (
          <p className="pt-2 text-sm text-text-muted">{t("queueEmpty")}</p>
        ) : (
          <ol className={cn("mt-1 min-h-0 flex-1 divide-y divide-border-subtle overflow-y-auto pr-1", compact ? "lg:max-h-[340px]" : "lg:max-h-[540px]")}>
            {queue.queue.map((entry) => (
              <QueueRow key={entry.id} entry={entry} mine={mine.has(entry.id)} />
            ))}
          </ol>
        )}
      </section>
    </Panel>
  );
}
