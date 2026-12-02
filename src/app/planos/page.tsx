// /planos (EN /plans, ES /planes): a página dos Shards e do Battlepass FORMULADOTA. Com a chave loja_shards ligada
// (autoritativa, spec em docs/loja/shards.md), a loja de Shards vem no alto (saldo, pacotes, trocas, arrependimento e
// como ganhar Shards) e o Battlepass vira seção embaixo; desligada, a página é só a do Battlepass, a assinatura mensal
// ou anual com o preço de src/lib/battlepass/config.ts (spec: docs/battlepass/spec.md). Aberta a todos. O Battlepass
// vende a análise das partidas e só abre com ela pronta (flag battlepass_venda): fora de venda, quem não assina vê o
// estado fora de venda, com a chamada para a party do PPA, que se vende por partida na /fila, e quem assina continua
// com o painel. O painel compra (cartão ou Pix, no plano escolhido), espera o pagamento e mostra o estado de quem
// assina; a volta do checkout do cartão chega com ?assinatura=<id>, e a do login com ?plano=anual. O link curto
// /battlepass (next.config.ts) traz para cá.

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ClientShell } from "@/components/client-shell/shell";
import { getCurrentUser } from "@/lib/supabase/server";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { getMyBattlepass, type MyBattlepass } from "@/lib/battlepass/server";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { battlepassVendaOn } from "@/lib/battlepass/flag";
import type { Plano } from "@/lib/battlepass/plano";
import { formatPrice } from "@/lib/loja/money";
import { getActiveProduct } from "@/lib/loja/catalog";
import { PARTY_PRODUCT_SLUG, getViewerSteam } from "@/lib/loja/fila/server";
import { languageAlternates, pagePreview } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { BattlepassHero, BattlepassOffSale } from "@/components/battlepass/battlepass-hero";
import { BattlepassPanel } from "@/components/battlepass/battlepass-panel";
import { BattlepassIncludes } from "@/components/battlepass/battlepass-includes";
import { BattlepassClosing, BattlepassFaq, BattlepassFree } from "@/components/battlepass/battlepass-more";
import { ShardsLoja } from "@/components/shards/shards-loja";
import { lojaShardsOn } from "@/lib/loja/shards/flag";
import { lerLojaDeShards, type LojaDeShards } from "@/lib/loja/shards/pagina";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const [t, ts, onSale, shardsOn] = await Promise.all([getTranslations("battlepass"), getTranslations("shards"), battlepassVendaOn(), lojaShardsOn()]);
  if (shardsOn) {
    return pagePreview({ title: ts("metaTitle"), description: ts("metaDescription"), path: "/planos", alternates: languageAlternates("/planos") });
  }
  const description = onSale
    ? t("metaDescription", { price: formatPrice(BATTLEPASS.priceCents), annualPrice: formatPrice(BATTLEPASS.annualCents) })
    : t("offSaleMeta");
  return pagePreview({ title: t("metaTitle"), description, path: "/planos", alternates: languageAlternates("/planos") });
}

interface Mine {
  me: MyBattlepass | null;
  failed: boolean;
}

async function readMine(userId: string): Promise<Mine> {
  try {
    return { me: await getMyBattlepass(userId), failed: false };
  } catch (err) {
    console.error("[battlepass] ler o Battlepass na /planos falhou:", err instanceof Error ? err.message : err);
    return { me: null, failed: true };
  }
}

/** A loja de Shards de quem vê; null com a chave desligada, sem pacote à venda ou se a leitura falhar (o Battlepass segue). */
async function readShards(on: boolean, userId: string | null): Promise<LojaDeShards | null> {
  if (!on) return null;
  try {
    return await lerLojaDeShards(userId);
  } catch (err) {
    console.error("[shards] ler a loja na /planos falhou:", err instanceof Error ? err.message : err);
    return null;
  }
}

/** Preço de uma partida com o PPA, do catálogo da loja (a /party usa o mesmo); null se ele não responder. */
async function seatPrice(): Promise<number | null> {
  const product = await getActiveProduct(PARTY_PRODUCT_SLUG).catch(() => null);
  return product?.variants[0]?.priceCents ?? null;
}

/** A moldura comum aos dois estados: o shell do site, o kit 2.0 e o brilho dourado do alto. */
function PlanosFrame({ children }: { children: ReactNode }) {
  return (
    <ClientShell currentRoute="/planos" hideRightSidebar>
      <div className={cn(v2Page, "relative overflow-x-clip pb-24")}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[680px] bg-[radial-gradient(50%_60%_at_72%_0%,color-mix(in_oklab,var(--color-gold)_16%,transparent),transparent_72%)]"
        />
        {children}
      </div>
    </ClientShell>
  );
}

export default async function PlanosPage({ searchParams }: { searchParams: SearchParams }) {
  const [user, flags, params, shardsOn, onSale] = await Promise.all([getCurrentUser(), getFeatureFlags(), searchParams, lojaShardsOn(), battlepassVendaOn()]);
  const roomsOn = flags.salas_manuais;
  const initialPlan: Plano = params.plano === "anual" ? "anual" : "mensal";
  const [mine, steam, seatCents, shards] = await Promise.all([
    user ? readMine(user.id) : Promise.resolve<Mine>({ me: null, failed: false }),
    user ? getViewerSteam(user.id).catch(() => null) : Promise.resolve(null),
    seatPrice(),
    readShards(shardsOn, user?.id ?? null),
  ]);
  const state = mine.me?.view.state ?? "nenhum";
  // Fora de venda: o painel fica só para quem assina e para a leitura que falhou (sem saber o estado, ninguém vê a
  // assinatura sumir). A loja de Shards abre a página e o Battlepass fica embaixo.
  if (!onSale && !mine.failed && state !== "ativo") {
    return (
      <PlanosFrame>
        {shards && <ShardsLoja loja={shards} battlepassAVenda={onSale} />}
        <BattlepassOffSale seatCents={seatCents} titleAs={shards ? "h2" : "h1"} />
      </PlanosFrame>
    );
  }
  const returning = user && typeof params.assinatura === "string" && UUID.test(params.assinatura) ? params.assinatura : null;
  const buying = !mine.failed && (state === "nenhum" || state === "encerrado");
  return (
    // À venda (ou para quem assina), o Battlepass abre a página, que é para onde a aba do menu leva; os Shards vêm no fim.
    <PlanosFrame>
      <BattlepassHero
        titleAs="h1"
        panel={
          <BattlepassPanel
            initial={mine.me}
            hasSteam={!!steam}
            returningSubscription={returning}
            readFailed={mine.failed}
            onSale={onSale}
            initialPlan={initialPlan}
          />
        }
        includes={<BattlepassIncludes roomsOn={roomsOn} />}
      />
      <BattlepassFree seatCents={seatCents} doctrineOn={flags.doctrine_quiz} />
      <BattlepassFaq />
      {buying && <BattlepassClosing />}
      {shards && <ShardsLoja loja={shards} battlepassAVenda={onSale} titleAs="h2" />}
    </PlanosFrame>
  );
}
