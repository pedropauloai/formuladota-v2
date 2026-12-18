import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { getMyCollection } from "@/lib/queries/cosmetics";
import { ClientShell } from "@/components/client-shell/shell";
import { CollectionView } from "@/components/cosmetics/collection-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("colecao");
  return { title: t("metaTitle") };
}

// Biblioteca de cosméticos (Compendium Fase 0). Rota protegida (middleware barra
// visitante). Equipar reflete no perfil/mini-perfil via revalidate.
export default async function ColecaoPage() {
  const collection = await getMyCollection();
  const admin = collection?.slots.some(group => group.items.some(item => item.adminTest));
  const locale = admin ? await getLocale() : "pt";
  const workshop = locale === "en" ? "Theme workshop" : locale === "es" ? "Temas en prueba" : "Temas em teste";
  return (
    <ClientShell currentRoute="/colecao">
      <div className="px-3 py-4 sm:px-6 xl:px-10">
        {admin && <Link className="inline-flex min-h-11 items-center text-sm text-text-faded underline underline-offset-4" href="/colecao/laboratorio-temas">{workshop}</Link>}
        <CollectionView collection={collection} />
      </div>
    </ClientShell>
  );
}
