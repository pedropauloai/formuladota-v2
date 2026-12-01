"use client";

// Página da fila da party (pedido do PPA de 01/12/2026: aproveitar a largura e não rolar, como o cliente do
// Dota). No computador, uma faixa de status e três colunas que cabem em 1920x1080: a party e a fila à
// esquerda, a compra no meio e o saldo de quem entrou à direita, com o extrato aberto. O visitante, sem saldo,
// vê duas colunas iguais e o "como funciona" numa faixa embaixo. No celular, a compra vem primeiro. A posição
// anda sozinha (useQueueView), e a chamada do PPA abre o aviso "Chegou a sua vez".

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Panel, v2Page } from "@/components/v2";
import type { MyEntryState, QueueView } from "@/lib/loja/fila/model";
import type { StatementEvent } from "@/lib/loja/fila/statement";
import { useQueueView } from "./use-queue-view";
import { PartyRoster } from "./party-roster";
import { BuyBox, type FilaOffer, type FilaViewer } from "./buy-box";
import { MyBalance } from "./my-balance";
import type { BuyerPreview } from "@/lib/loja/fila/previa-comprador";
import { FilaStatus } from "./fila-status";
import { TurnAlert } from "./turn-alert";

function statesOf(view: QueueView): Map<string, MyEntryState> {
  return new Map((view.mine?.entries ?? []).map((e) => [e.id, e.state]));
}

const inParty = (states: Map<string, MyEntryState>): boolean => [...states.values()].includes("na_party");

interface Props {
  initial: QueueView;
  viewer: FilaViewer;
  offer: FilaOffer;
  /** Quantidade escolhida na vitrine da loja (?qtd=) ou o pacote. */
  initialQuantity: number;
  /** "Como funciona", desenhado no servidor. */
  howItWorks: React.ReactNode;
  /** Admin de verdade: mostra a prévia de comprador. */
  admin?: boolean;
  /** Prévia de comprador do admin: a vez e o extrato de exemplo, com a compra travada. */
  preview?: { scene: BuyerPreview; statement: StatementEvent[] } | null;
}

export function PartyQueuePage({ initial, viewer, offer, initialQuantity, howItWorks, admin = false, preview = null }: Props) {
  const { view: live, refresh } = useQueueView(initial, viewer.loggedIn);
  // Na prévia, a fila é a de verdade e a vez é a de exemplo.
  const view = useMemo(() => (preview ? { ...live, mine: initial.mine } : live), [live, preview, initial.mine]);
  const previous = useRef(statesOf(initial));
  const [alertId, setAlertId] = useState<string | null>(null);

  // Só a entrada na party dispara o aviso: recarregar a página já chamado mostra o cartão verde, e a
  // segunda compra que assume com a pessoa ainda na party (outro id) não toca de novo.
  useEffect(() => {
    if (preview) return;
    const was = inParty(previous.current);
    previous.current = statesOf(view);
    const called = view.mine?.entries.find((e) => e.state === "na_party");
    if (called && !was) setAlertId(called.id);
  }, [view, preview]);

  const closeAlert = useCallback(() => setAlertId(null), []);
  const mineIds = useMemo(() => new Set((view.mine?.entries ?? []).map((e) => e.id)), [view]);
  const onAir = view.queue.live?.status === "ao_vivo";
  const showAlert = !!alertId && view.mine?.entries.some((e) => e.id === alertId && e.state === "na_party");
  const visitor = !viewer.loggedIn;
  const t = useTranslations("fila");

  return (
    <div
      data-fila-live={view.queue.live?.status ?? "fechada"}
      className={cn(v2Page, "relative isolate mx-auto flex w-full max-w-6xl flex-col gap-4 overflow-x-clip px-4 py-4 md:px-8 md:py-5 min-[2600px]:max-w-[1500px]")}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(55%_65%_at_50%_0%,var(--color-brand-primary-glow),transparent_72%)]" />
      <FilaStatus live={view.queue.live} admin={admin} preview={preview?.scene ?? null} />
      {/* As colunas ocupam a altura da tela de 1080 (e de 1440, com a página 1,33x), sem rolar, todas da mesma altura. */}
      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] gap-4 lg:items-stretch",
          visitor ? "lg:grid-cols-2 lg:grid-rows-[minmax(560px,auto)]" : "lg:grid-cols-[minmax(0,1fr)_400px_minmax(0,1fr)] lg:grid-rows-[minmax(780px,auto)]"
        )}
      >
        <BuyBox
          view={view}
          viewer={viewer}
          offer={offer}
          initialQuantity={initialQuantity}
          onBought={refresh}
          preview={!!preview}
          className="lg:col-start-2 lg:row-start-1"
        />
        {!visitor && (
          <MyBalance
            mine={view.mine}
            loggedIn={viewer.loggedIn}
            onAir={onAir}
            dotaId={viewer.dotaId}
            statement={preview?.statement}
            howItWorks={howItWorks}
            className="lg:col-start-3 lg:row-start-1"
          />
        )}
        <PartyRoster queue={view.queue} mine={mineIds} compact={visitor} className="lg:col-start-1 lg:row-start-1" />
      </div>
      {visitor && (
        <Panel as="section" className="space-y-4 p-5">
          <h2 className="font-display-condensed text-[1.9rem] uppercase leading-none text-text-display">{t("howTitle")}</h2>
          {howItWorks}
        </Panel>
      )}
      {showAlert && <TurnAlert dotaId={viewer.dotaId} onClose={closeAlert} />}
    </div>
  );
}
