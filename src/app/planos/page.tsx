// /planos (EN /plans, ES /planes): o Battlepass FORMULADOTA e, depois dele, a loja de Shards. À venda (flag
// battlepass_venda) ou para quem assina: a primeira dobra com o nome, a tela real do Relatório FORMULADOTA e o painel
// (compra mensal ou anual no cartão ou no Pix, com o preço de src/lib/battlepass/config.ts; ou o estado de quem
// assina), e embaixo cada benefício com a tela real dele, as regras da compra e as perguntas. Fora de venda, quem não
// assina vê o Battlepass fechado, com a chamada para a party do PPA na /fila. A loja de Shards (chave loja_shards,
// autoritativa, spec em docs/loja/shards.md) vem no fim, nos dois estados. A volta do checkout do cartão chega com
// ?assinatura=<id>, e a do login com ?plano=anual. O link curto /battlepass (next.config.ts) e a placa dourada da
// barra superior trazem para cá.

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ClientShell } from "@/components/client-shell/shell";
import { getCurrentUser } from "@/lib/supabase/server";
import { getMyBattlepass, type MyBattlepass } from "@/lib/battlepass/server";
import { BATTLEPASS } from "@/lib/battlepass/config";
import { battlepassVendaOn } from "@/lib/battlepass/flag";
import type { Plano } from "@/lib/battlepass/plano";
import { minhasPartidasOn } from "@/lib/analise/flag";
import { acessoDe, relatorioGratisDe } from "@/lib/analise/pagina-server";
import { acaoRelatorioGratis } from "@/lib/analise/acao-planos";
import { formatPrice } from "@/lib/loja/money";
import { getActiveProduct } from "@/lib/loja/catalog";
import { PARTY_PRODUCT_SLUG, getViewerSteam } from "@/lib/loja/fila/server";
import { lojaShardsOn } from "@/lib/loja/shards/flag";
import { lerLojaDeShards, type LojaDeShards } from "@/lib/loja/shards/pagina";
import { localizedPagePreview } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { BattlepassHero, BattlepassOffSale } from "@/components/battlepass/battlepass-hero";
import { BattlepassPanel } from "@/components/battlepass/battlepass-panel";
import { AtalhoAssinante, AtalhoGratis } from "@/components/planos/atalho";
import { AtalhoRelatorio, BeneficioRelatorio } from "@/components/planos/relatorio";
import { BeneficioLive } from "@/components/planos/live";
import { BeneficioShards } from "@/components/planos/shards";
import { AtalhoCosmeticos } from "@/components/planos/atalho-cosmeticos";
import { BeneficioSelo } from "@/components/planos/selo";
import { AtalhoOverlay, BeneficioOverlay } from "@/components/planos/overlay";
import { WRAP } from "@/components/battlepass/layout";
import { RegrasEPerguntas } from "@/components/planos/regras";
import { Fechamento } from "@/components/planos/fechamento";
import { ShardsLoja } from "@/components/shards/shards-loja";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const [t, ts, onSale, shardsOn, locale] = await Promise.all([
    getTranslations("battlepass"), getTranslations("shards"), battlepassVendaOn(), lojaShardsOn(), getLocale(),
  ]);
  const path = "/planos";
  if (onSale) {
    const description = t("metaDescription", { price: formatPrice(BATTLEPASS.priceCents), annualPrice: formatPrice(BATTLEPASS.annualCents) });
    return localizedPagePreview({ title: t("metaTitle"), description, path }, locale);
  }
  if (shardsOn) return localizedPagePreview({ title: ts("metaTitle"), description: ts("metaDescription"), path }, locale);
  return localizedPagePreview({ title: t("metaTitle"), description: t("offSaleMeta"), path }, locale);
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

/** Preço de uma partida com o PPA, do catálogo da loja (a /fila usa o mesmo); null se ele não responder. */
async function seatPrice(): Promise<number | null> {
  const product = await getActiveProduct(PARTY_PRODUCT_SLUG).catch(() => null);
  return product?.variants[0]?.priceCents ?? null;
}

/** A moldura comum aos estados: o shell do site, o kit 2.0, o brilho dourado do alto e o respiro entre as seções. */
function PlanosFrame({ children }: { children: ReactNode }) {
  return (
    <ClientShell currentRoute="/planos" hideRightSidebar>
      <div className={cn(v2Page, "relative overflow-x-clip pb-24")}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[680px] bg-[radial-gradient(50%_60%_at_72%_0%,color-mix(in_oklab,var(--color-gold)_16%,transparent),transparent_72%)]"
        />
        <div className="relative space-y-20 md:space-y-28">{children}</div>
      </div>
    </ClientShell>
  );
}

export default async function PlanosPage({ searchParams }: { searchParams: SearchParams }) {
  const [user, params, shardsOn, onSale, partidasOn] = await Promise.all([
    getCurrentUser(),
    searchParams,
    lojaShardsOn(),
    battlepassVendaOn(),
    minhasPartidasOn(),
  ]);
  const initialPlan: Plano = params.plano === "anual" ? "anual" : "mensal";
  const [mine, steam, seatCents, shards] = await Promise.all([
    user ? readMine(user.id) : Promise.resolve<Mine>({ me: null, failed: false }),
    user ? getViewerSteam(user.id).catch(() => null) : Promise.resolve(null),
    seatPrice(),
    readShards(shardsOn, user?.id ?? null),
  ]);
  const state = mine.me?.view.state ?? "nenhum";
  const loja = shards && <ShardsLoja loja={shards} battlepassAVenda={onSale} />;
  // Fora de venda: o painel fica só para quem assina e para a leitura que falhou (sem saber o estado, ninguém vê a
  // assinatura sumir).
  if (!onSale && !mine.failed && state !== "ativo") {
    return (
      <PlanosFrame>
        <BattlepassOffSale seatCents={seatCents} />
        <div className={cn(WRAP, "space-y-2")}>
          <AtalhoOverlay />
          <AtalhoCosmeticos />
        </div>
        {loja}
      </PlanosFrame>
    );
  }
  const returning = user && typeof params.assinatura === "string" && UUID.test(params.assinatura) ? params.assinatura : null;
  const buying = !mine.failed && (state === "nenhum" || state === "encerrado");
  const userId = user?.id ?? null;
  const acaoGratis = onSale && partidasOn && !mine.failed && state !== "ativo"
    ? await acaoRelatorioGratis((await acessoDe(userId)).estado, () => relatorioGratisDe(userId))
    : null;
  const aside = (
    <>
      {state === "ativo" && <AtalhoAssinante partidas={partidasOn} shards={!!shards} />}
      {acaoGratis && <AtalhoGratis acao={acaoGratis} />}
    </>
  );
  return (
    <PlanosFrame>
      <BattlepassHero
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
        quickAccess={<AtalhoRelatorio />}
        aside={aside}
      />
      <BeneficioRelatorio acaoGratis={acaoGratis} />
      <BeneficioLive />
      <BeneficioShards seatCents={seatCents} />
      <BeneficioSelo />
      <BeneficioOverlay />
      <RegrasEPerguntas />
      {buying && onSale && <Fechamento />}
      {loja}
    </PlanosFrame>
  );
}
