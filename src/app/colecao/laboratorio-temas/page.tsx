import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { ClientShell } from "@/components/client-shell/shell";
import { getAdminCollectionOwner } from "@/lib/admin/cosmetics-collection";
import { createClient } from "@/lib/supabase/server";
import { ThemeWorkshop } from "./workshop";

export const dynamic = "force-dynamic";

export default async function AdminThemeWorkshop() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || !await getAdminCollectionOwner(db, user.id)) notFound();
  const locale = await getLocale();
  return <ClientShell currentRoute="/colecao"><ThemeWorkshop locale={locale} /></ClientShell>;
}
