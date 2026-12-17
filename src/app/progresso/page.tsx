// /progresso: o Nível com o XP até o próximo, o saldo de Shards e o extrato de XP e Shards de quem está logado
// (progressão nova, 01/12/2026). O conteúdo vive em TabProgresso, que também é a aba Progresso do perfil. Sem a
// coluna da direita, como a /fila: em 1152 px centralizados a coluna de amigos não cobre o começo, e o saldo,
// que o contador da coluna mostra nas outras páginas, aqui está em destaque.

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { ClientShell } from "@/components/client-shell/shell";
import { TabProgresso } from "@/components/profile/tab-progresso";
import { Link } from "@/i18n/navigation";
import { lojaShardsOn } from "@/lib/loja/shards/flag";
import { v2Page, plate } from "@/components/v2";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return {
    title: t("progressMetaTitle"),
    description: t("progressMetaDescription"),
  };
}

export default async function ProgressoPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const [t, ts, loja] = await Promise.all([getTranslations("account"), getTranslations("shards"), lojaShardsOn()]);

  return (
    <ClientShell currentRoute="/progresso" hideRightSidebar>
      <div className={cn(v2Page, "mx-auto w-full max-w-6xl space-y-5 overflow-x-clip px-4 py-6 md:px-8 md:py-8 min-[2600px]:max-w-[1500px]")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display-condensed text-[2.6rem] uppercase leading-none text-text-display">{t("progressTitle")}</h1>
          {loja && <Link href="/planos/shards" prefetch={false} className={plate({ kind: "ghost" })}>{ts("storeTitle")}</Link>}
        </div>
        <TabProgresso userId={user.id} isOwn />
      </div>
    </ClientShell>
  );
}
