// /planos (EN /plans, ES /planes): a página do Battlepass FORMULADOTA, a mensalidade de R$ 120 (spec:
// docs/battlepass/spec.md). Aberta a todos. O Battlepass dá as salas do site e só se vende com elas no
// ar (flag fila_competitiva, decisão do PPA em 30/11/2026): com as salas pausadas, quem não assina vê o
// estado fora de venda, com a chamada para a party do PPA, que se vende por partida na /party, e quem
// assina continua com o painel. O painel compra (cartão ou Pix), espera o pagamento e mostra o estado
// de quem assina; a volta do checkout do cartão chega com ?assinatura=<id>. O link curto /battlepass
// (next.config.ts) traz para cá.

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ClientShell } from "@/components/client-shell/shell";
import { getCurrentUser } from "@/lib/supabase/server";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { getMyBattlepass, type MyBattlepass } from "@/lib/battlepass/server";
import { getActiveProduct } from "@/lib/loja/catalog";
import { PARTY_PRODUCT_SLUG, getViewerSteam } from "@/lib/loja/fila/server";
import { lerEnqueteLiga } from "@/lib/enquete/server";
import { languageAlternates, pagePreview } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { v2Page } from "@/components/v2";
import { BattlepassHero, BattlepassOffSale } from "@/components/battlepass/battlepass-hero";
import { BattlepassPanel } from "@/components/battlepass/battlepass-panel";
import { BattlepassIncludes } from "@/components/battlepass/battlepass-includes";
import { BattlepassClosing, BattlepassFaq, BattlepassFree } from "@/components/battlepass/battlepass-more";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const [t, flags] = await Promise.all([getTranslations("battlepass"), getFeatureFlags()]);
  const description = flags.fila_competitiva ? t("metaDescription") : t("offSaleMeta");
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
  const [user, flags, params] = await Promise.all([getCurrentUser(), getFeatureFlags(), searchParams]);
  const roomsOn = flags.fila_competitiva;
  // Enquete só com a flag dela ligada e as salas ainda pausadas: é a régua da volta das salas.
  const showPoll = flags.enquete_liga && !roomsOn;
  const [mine, steam, seatCents, poll] = await Promise.all([
    user ? readMine(user.id) : Promise.resolve<Mine>({ me: null, failed: false }),
    user ? getViewerSteam(user.id).catch(() => null) : Promise.resolve(null),
    seatPrice(),
    showPoll ? lerEnqueteLiga({ userId: null, aparelhoId: null }, false) : Promise.resolve(null),
  ]);
  const state = mine.me?.view.state ?? "nenhum";
  const pollYes = poll?.sim ?? null;
  // Salas pausadas: o Battlepass não se vende. O painel fica só para quem assina e para a leitura que
  // falhou (sem saber o estado, ninguém vê a assinatura sumir).
  if (!roomsOn && !mine.failed && state !== "ativo") {
    return (
      <PlanosFrame>
        <BattlepassOffSale seatCents={seatCents} pollYes={pollYes} />
      </PlanosFrame>
    );
  }
  const returning = user && typeof params.assinatura === "string" && UUID.test(params.assinatura) ? params.assinatura : null;
  const buying = !mine.failed && (state === "nenhum" || state === "encerrado");
  return (
    <PlanosFrame>
      <BattlepassHero
        panel={<BattlepassPanel initial={mine.me} hasSteam={!!steam} returningSubscription={returning} readFailed={mine.failed} onSale={roomsOn} />}
        includes={<BattlepassIncludes roomsOn={roomsOn} pollYes={pollYes} />}
      />
      <BattlepassFree seatCents={seatCents} doctrineOn={flags.doctrine_quiz} />
      <BattlepassFaq />
      {buying && <BattlepassClosing />}
    </PlanosFrame>
  );
}
