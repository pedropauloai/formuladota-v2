"use client";

// O painel do Battlepass na primeira dobra da /planos: a compra para quem ainda não tem (mensal ou anual), o Pix
// pendente, a espera do cartão e o estado de quem assina. Os atributos data-bp-* são o contrato do teste de ponta a
// ponta (scripts/battlepass/): o estado, o plano, até quando vale e se renova.

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { MyBattlepass } from "@/lib/battlepass/server";
import type { Plano } from "@/lib/battlepass/plano";
import { Panel } from "@/components/v2";
import { useBattlepassSync } from "./use-battlepass-sync";
import { useBattlepassActions, type BattlepassActions } from "./use-battlepass-actions";
import { ActionError, GuaranteeLine, Offer, PlanPurchase } from "./panel-offer";
import { ActiveStatus } from "./panel-active";
import { CardWaiting, EndedHeader, PaymentHistory, PixPending, RefundDone } from "./panel-states";

export interface BattlepassPanelProps {
  /** null: visitante sem login (ou leitura que falhou, com readFailed). */
  initial: MyBattlepass | null;
  hasSteam: boolean;
  /** ?assinatura=<id> da volta do checkout do cartão. */
  returningSubscription: string | null;
  /** A leitura do servidor falhou: sem estado, sem compra (evita pagar duas vezes). */
  readFailed: boolean;
  /** Venda ligada (flag battlepass_venda): só então o Battlepass se vende, inclusive mais tempo no Pix. */
  onSale: boolean;
  /** O plano que a página abre escolhido (?plano=anual na volta do login). */
  initialPlan: Plano;
}

interface BodyProps {
  me: MyBattlepass;
  hasSteam: boolean;
  confirmed: boolean;
  cardSlow: boolean;
  actions: BattlepassActions;
  onSale: boolean;
  plano: Plano;
  onPlano: (plano: Plano) => void;
}

function MemberBody({ me, hasSteam, confirmed, cardSlow, actions, onSale, plano, onPlano }: BodyProps) {
  const { view, pendingPix } = me;
  const refunded = actions.refundedCents !== null && <RefundDone cents={actions.refundedCents} />;
  if (view.state === "ativo") {
    return (
      <>
        <ActiveStatus
          view={view}
          refund={me.refund}
          hasSteam={hasSteam}
          pixPending={!!pendingPix}
          confirmed={confirmed}
          canBuy={onSale}
          actions={actions}
          plano={plano}
          onPlano={onPlano}
        />
        {pendingPix && <PixPending pix={pendingPix} extendsFrom={view.via === "pix" ? view.until : null} />}
      </>
    );
  }
  if (pendingPix) {
    return (
      <>
        <PixPending pix={pendingPix} extendsFrom={null} />
        <ActionError error={actions.error} />
      </>
    );
  }
  if (view.state === "aguardando_cartao") return <CardWaiting actions={actions} slow={cardSlow} plano={view.plano} />;
  if (view.state === "encerrado") {
    return (
      <>
        <EndedHeader until={view.until} rebuy={onSale} />
        {refunded}
        {onSale && (
          <>
            <PlanPurchase actions={actions} plano={plano} onPlano={onPlano} />
            <GuaranteeLine />
          </>
        )}
      </>
    );
  }
  // Fora de venda: quem acabou de encerrar pela garantia vê só a devolução, sem a compra.
  if (!onSale) return refunded || null;
  // Se não há Battlepass valendo, a compra abre uma assinatura nova e tem garantia.
  return (
    <>
      {refunded}
      <Offer actions={actions} guarantee plano={plano} onPlano={onPlano} />
    </>
  );
}

export function BattlepassPanel({ initial, hasSteam, returningSubscription, readFailed, onSale, initialPlan }: BattlepassPanelProps) {
  const t = useTranslations("battlepass");
  const { me, setMe, confirmed, cardSlow } = useBattlepassSync(initial, returningSubscription);
  const actions = useBattlepassActions(setMe);
  const [plano, setPlano] = useState<Plano>(initialPlan);
  const view = me?.view ?? null;
  return (
    <Panel
      as="section"
      id="assinar"
      aria-label={t("panelLabel")}
      tone="shine"
      shadow="gold"
      wrapperClassName="h-full"
      className="flex h-full scroll-mt-24 flex-col gap-5 p-5 md:p-6"
      data-bp-estado={readFailed ? undefined : (view?.state ?? "nenhum")}
      data-bp-ate={view?.state === "ativo" ? view.until : undefined}
      data-bp-renova={view?.state === "ativo" ? String(view.renews) : undefined}
      data-bp-plano-ativo={view?.state === "ativo" ? view.plano : undefined}
    >
      {readFailed ? (
        <p role="alert" className="text-sm leading-relaxed text-text-body">
          {t("readFailed")}
        </p>
      ) : me ? (
        <>
          <MemberBody me={me} hasSteam={hasSteam} confirmed={confirmed} cardSlow={cardSlow} actions={actions} onSale={onSale} plano={plano} onPlano={setPlano} />
          {me.history.length > 0 && (
            <div className="mt-auto">
              <PaymentHistory history={me.history} />
            </div>
          )}
        </>
      ) : (
        <Offer actions={null} guarantee plano={plano} onPlano={setPlano} />
      )}
    </Panel>
  );
}
