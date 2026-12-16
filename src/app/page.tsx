// / — HUB CENTRAL do client (visitante e logado).
//
// Após task #63 (ClientShell tolera visitante), / é a URL canônica do HUB.
// Visitante deslogado vê HUB modo visitante (CTA Entrar via OAuth Discord).
// Logado vê HUB modo completo (stats pessoais, season banner, novidades).
//
// /dashboard fica como redirect pra / (task #65).
//
// Pedro 2026-05-24: filosofia "tudo é client" — não existe landing tradicional
// nem na rota raiz. Substituí 808 linhas de landing legacy (hero video,
// manifesto, princípios, footer custom) pelo HUB.

import { getTranslations } from "next-intl/server";
import { languageAlternates, pagePreview } from "@/lib/seo";
import { getCurrentUser } from "@/lib/supabase/server";
import { ClientShell } from "@/components/client-shell/shell";
import { HubCenter } from "@/components/client-shell/hub-center";
import { RecentMatchesCard, lerUltimosPlacares } from "@/components/client-shell/recent-matches-card";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { minhasPartidasOn } from "@/lib/analise/flag";
import { battlepassVendaOn } from "@/lib/battlepass/flag";

export async function generateMetadata() {
  const t = await getTranslations("misc2");
  return pagePreview({
    title: t("homeMetaTitle"),
    description: t("homeMetaDescription"),
    path: "/",
    alternates: languageAlternates("/"),
  });
}

// SEM `export const revalidate`: a rota lê cookies (getUser/shell), então o Next
// a marca como DINÂMICA e ignoraria o ISR declarado — o valor só enganava.

export default async function HomePage() {
  // Um pedido compartilhado pelas versões desktop e mobile, mesmo com duas renderizações.
  const matchHistory = <RecentMatchesCard scores={lerUltimosPlacares()} showHeroes />;
  const [user, flags, showRelatorio, showBattlepass] = await Promise.all([
    getCurrentUser(),
    getFeatureFlags(),
    minhasPartidasOn(),
    battlepassVendaOn(),
  ]);

  return (
    <ClientShell currentRoute="/" immersive matchHistory={matchHistory}>
      <HubCenter
        isVisitor={user === null}
        showRankedComPro={flags.ranked_com_pro}
        showLiga={flags.fila_competitiva}
        showRelatorio={showRelatorio}
        showBattlepass={showBattlepass}
        mobileHistory={matchHistory}
      />
    </ClientShell>
  );
}
