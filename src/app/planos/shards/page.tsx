// A loja usa a própria chave, independente da venda do Battlepass. Não há
// cópia de catálogo no cliente nem valores de compra na URL.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ClientShell } from "@/components/client-shell/shell";
import { ShardsLoja } from "@/components/shards/shards-loja";
import { v2Page, textLink } from "@/components/v2";
import { Link } from "@/i18n/navigation";
import { battlepassVendaOn } from "@/lib/battlepass/flag";
import { lojaShardsOn } from "@/lib/loja/shards/flag";
import { lerLojaDeShards } from "@/lib/loja/shards/pagina";
import { getCurrentUser } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shards");
  return { title: t("metaTitle"), description: t("metaDescription"), robots: { index: false } };
}

export default async function ShardsPage() {
  if (!(await lojaShardsOn())) notFound();
  const [viewer, onSale, t] = await Promise.all([getCurrentUser(), battlepassVendaOn(), getTranslations("shards")]);
  const loja = await lerLojaDeShards(viewer?.id ?? null).catch(() => null);
  return (
    <ClientShell currentRoute="/planos/shards" hideRightSidebar>
      <div className={cn(v2Page, "overflow-x-clip pb-16")}>
        {loja ? <ShardsLoja loja={loja} battlepassAVenda={onSale} /> : (
          <section className="mx-auto max-w-6xl space-y-4 p-6">
            <h1 className="font-display-condensed text-4xl text-gold">{t("metaTitle")}</h1>
            <p role="status" className="text-text-body">{t("storeUnavailable")}</p>
            <Link href="/planos" className={textLink}>Battlepass</Link>
          </section>
        )}
      </div>
    </ClientShell>
  );
}
