// PROTÓTIPO descartável dos cosméticos 2.0: três direções de arte (?v=a|b|c) com a mesma amostra de 10 itens,
// para o PPA escolher. Vive só no branch proto/cosmeticos-2; nunca vai para a main.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin-page";
import { Prototipo } from "./prototipo";

export const metadata: Metadata = { title: "Cosméticos 2.0 (protótipo)", robots: { index: false, follow: false } };

export default async function CosmeticosPrototipoPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  // Só no servidor local: um merge por engano nunca publica o protótipo.
  if (process.env.NODE_ENV === "production") notFound();
  await requireAdminPage();
  const { v } = await searchParams;
  return <Prototipo direcao={v === "b" || v === "c" ? v : "a"} />;
}
