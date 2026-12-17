// Benefícios e assinatura ficam no mesmo client. A loja tem rota própria e só aparece com loja_shards.
// O cartão volta com ?assinatura=<id>; o login volta com ?plano=anual. Trocar a aba nunca desmonta a compra.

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
import { localizedPagePreview } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { BattlepassHero, BattlepassOffSale } from "@/components/battlepass/battlepass-hero";
import { BattlepassPanel } from "@/components/battlepass/battlepass-panel";
import { AtalhoAssinante, AtalhoGratis } from "@/components/planos/atalho";
import { BeneficioRelatorio } from "@/components/planos/relatorio";
import { BeneficioLive } from "@/components/planos/live";
import { BeneficioShards } from "@/components/planos/shards";
import { AtalhoCosmeticos } from "@/components/planos/atalho-cosmeticos";
import { BeneficioSelo } from "@/components/planos/selo";
import { AtalhoOverlay, BeneficioOverlay } from "@/components/planos/overlay";
import { WRAP } from "@/components/battlepass/layout";
import { RegrasEPerguntas } from "@/components/planos/regras";
import { AbasBeneficios, AtalhoLojaShards } from "@/components/planos/abas-beneficios";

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

/** Preço de uma partida com o PPA, do catálogo da loja (a /fila usa o mesmo); null se ele não responder. */
async function seatPrice(): Promise<number | null> {
  const product = await getActiveProduct(PARTY_PRODUCT_SLUG).catch(() => null);
  return product?.variants[0]?.priceCents ?? null;
}

function PlanosFrame({ children }: { children: ReactNode }) {
  return (
    <ClientShell currentRoute="/planos" hideRightSidebar>
      <div className={cn(v2Page, "h-full")}>{children}</div>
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
  const [mine, steam, t] = await Promise.all([
    user ? readMine(user.id) : Promise.resolve<Mine>({ me: null, failed: false }),
    user ? getViewerSteam(user.id).catch(() => null) : Promise.resolve(null),
    getTranslations("planos.workspace"),
  ]);
  const state = mine.me?.view.state ?? "nenhum";
  const loja = shardsOn && <AtalhoLojaShards />;
  // Fora de venda: o painel fica só para quem assina e para a leitura que falhou (sem saber o estado, ninguém vê a
  // assinatura sumir).
  if (!onSale && !mine.failed && state !== "ativo") {
    return (
      <PlanosFrame>
        <BattlepassOffSale seatCents={await seatPrice()} />
        <div className={cn(WRAP, "space-y-2 py-6 pb-24")}>
          {loja}
          <AtalhoOverlay />
          <AtalhoCosmeticos />
        </div>
      </PlanosFrame>
    );
  }
  const returning = user && typeof params.assinatura === "string" && UUID.test(params.assinatura) ? params.assinatura : null;
  const userId = user?.id ?? null;
  const acaoGratis = onSale && partidasOn && !mine.failed && state !== "ativo"
    ? await acaoRelatorioGratis((await acessoDe(userId)).estado, () => relatorioGratisDe(userId))
    : null;
  return (
    <PlanosFrame>
      <BattlepassHero
        loja={loja}
        panel={
          <>
            <BattlepassPanel
              initial={mine.me}
              hasSteam={!!steam}
              returningSubscription={returning}
              readFailed={mine.failed}
              onSale={onSale}
              initialPlan={initialPlan}
            />
            {state === "ativo" && partidasOn && <AtalhoAssinante />}
          </>
        }
      >
        <AbasBeneficios
          label={t("label")}
          tabs={[
            { id: "relatorio", label: t("report"), content: <BeneficioRelatorio acesso={acaoGratis && <AtalhoGratis acao={acaoGratis} />} /> },
            { id: "overlay", label: t("overlay"), content: <BeneficioOverlay /> },
            { id: "live", label: t("live"), content: <BeneficioLive /> },
            { id: "selo", label: t("collection"), content: <><BeneficioSelo /><BeneficioShards /></> },
            { id: "regras", label: t("rules"), content: <RegrasEPerguntas /> },
          ]}
        />
      </BattlepassHero>
    </PlanosFrame>
  );
}
