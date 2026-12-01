// /fila: a fila da party ao vivo. Quem está na party do PPA e a fila, a compra de partidas (o pacote de 10 vem
// escolhido) e o saldo de quem comprou, com o extrato. Aberta a todos com a flag "loja" ligada; comprar pede
// login com Discord e Steam vinculada. O admin abre a prévia de comprador com ?como=fila ou ?como=party.
// Spec: docs/loja/fila-da-party.md.

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { pagePreview } from "@/lib/seo";
import { ClientShell } from "@/components/client-shell/shell";
import { getCurrentUser } from "@/lib/supabase/server";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { lojaPreviaLocal } from "@/lib/loja/preview";
import { getActiveProduct } from "@/lib/loja/catalog";
import { PARTY_PRODUCT_SLUG, getQueueState, getViewerSteam } from "@/lib/loja/fila/server";
import { isAdminUser } from "@/lib/loja/fila/admin";
import { getPreviewModeActive } from "@/lib/auth/preview-mode";
import { parseBuyerPreview, previewMine, previewStatement } from "@/lib/loja/fila/previa-comprador";
import { PartyQueuePage } from "@/components/loja/fila/party-queue-page";
import { HowItWorks } from "@/components/loja/fila/how-it-works";
import type { FilaOffer, FilaViewer } from "@/components/loja/fila/buy-box";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("fila");
  return pagePreview({ title: t("metaTitle"), description: t("metaDescription"), path: "/fila" });
}

async function redirectHomeKeepingUtm(searchParams: SearchParams): Promise<never> {
  // Loja fechada: leva para a home sem perder a UTM do QR da live (a visita conta igual).
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (key.startsWith("utm_") && typeof value === "string") query.set(key, value);
  }
  redirect(query.size > 0 ? `/?${query}` : "/");
}

/** Quantidade escolhida na vitrine da loja (?qtd=2); sem ela, o pacote (pedido do PPA de 01/12/2026). */
function quantityFrom(raw: string | string[] | undefined, offer: FilaOffer): number {
  const n = typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;
  const pack = offer.volume && offer.volume.minQuantity <= offer.maxQuantity ? offer.volume.minQuantity : 1;
  return Math.min(Number.isFinite(n) && n > 0 ? n : pack, Math.max(1, offer.maxQuantity));
}

/** Admin de verdade, fora do "ver como usuário comum": só ele abre a prévia de comprador. */
async function realAdmin(loggedIn: boolean): Promise<boolean> {
  if (!loggedIn) return false;
  const [admin, commonView] = await Promise.all([isAdminUser(), getPreviewModeActive()]);
  return admin && !commonView;
}

export default async function PartyPage({ searchParams }: { searchParams: SearchParams }) {
  const { loja } = await getFeatureFlags();
  if (!loja && !lojaPreviaLocal()) await redirectHomeKeepingUtm(searchParams);
  const user = await getCurrentUser();
  const [view, product, steam] = await Promise.all([
    getQueueState(user?.id ?? null),
    getActiveProduct(PARTY_PRODUCT_SLUG),
    user ? getViewerSteam(user.id) : Promise.resolve(null),
  ]);
  const variant = product?.variants[0];
  const offer: FilaOffer = {
    priceCents: variant?.priceCents ?? 1500,
    volume: product?.volume ?? null,
    maxQuantity: product?.maxQuantity ?? 1,
    onSale: !!product && !!variant && product.liveSeat === "party",
  };
  const params = await searchParams;
  const initialQuantity = quantityFrom(params.qtd, offer);
  const viewer: FilaViewer = { loggedIn: !!user, hasSteam: !!steam, dotaId: steam?.dotaId ?? null, mpPublicKey: process.env.MP_PUBLIC_KEY ?? null };
  const admin = await realAdmin(!!user);
  const scene = admin ? parseBuyerPreview(params.como) : null;
  const now = new Date();
  const preview = scene ? { scene, statement: previewStatement(scene, now) } : null;
  const initial = scene ? { ...view, mine: previewMine(scene, now) } : view;

  return (
    <ClientShell currentRoute="/fila" hideRightSidebar hideBottomBar>
      <PartyQueuePage initial={initial} viewer={viewer} offer={offer} initialQuantity={initialQuantity} howItWorks={<HowItWorks layout={user ? "stack" : "row"} />} admin={admin} preview={preview} />
    </ClientShell>
  );
}
