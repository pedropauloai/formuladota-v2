import { useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { BackgroundPicker } from "@/components/profile/background-picker";
import { ProfilePage } from "@/components/profile/profile-page";
import { PremiumBackdrop } from "@/components/layout/premium-backdrop";
import { LogoPlate, topBarSkin } from "@/components/client-shell/top-bar-chrome";
import { DEFAULT_LAYOUT } from "@/lib/queries/dashboard-layout";
import type { ProfileForMe } from "@/lib/queries/profile";
import type { CareerStats } from "@/lib/dota/career";
import { backgroundFor, readTheme, subscribeTheme } from "./fixture";

// A estrutura e os widgets são os do perfil; não há conta, login ou dados reais.
const user = {
  userId: "previa-local",
  username: "Vigia",
  statusMessage: null,
  avatarUrl: "/brand/formuladota-mark.png",
  heroPortraitSlug: null,
  favoriteHeroes: [],
  heroPortraitData: null,
  behaviorStatus: null,
  doctrineAcceptedAt: null,
  lastSeenAt: null,
  steamPersona: null,
  steamId64: null,
  mmr: null,
  partidas: null,
  vitorias: null,
  derrotas: null,
  mvps: null,
  officialNickSet: false,
  dashboardLayout: DEFAULT_LAYOUT,
  socialLinks: {},
} satisfies ProfileForMe;
const general = { matches: 1240, wins: 673, losses: 567, avgKDA: 3.7, avgGPM: 477, avgXPM: 717, avgLastHits: 193, avgHeroDamage: 20453 };
const fdota = { matches: 89, wins: 47, losses: 42, avgKDA: 4.1, avgGPM: 519, avgXPM: 648, avgLastHits: 231, avgHeroDamage: 26834 };
const career: CareerStats = {
  wins: 673, losses: 567, leaderboardRank: null, rankTier: null, topHeroes: [],
  lastMatchAt: null, syncedAt: "2026-12-15T00:00:00Z",
  totals: { kills: 0, deaths: 0, assists: 0, lastHits: 0, denies: 0 },
};
declare const __SCRIM__: string;

function App() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, readTheme);
  const bg = backgroundFor(theme?.id ?? null);
  // Reinstancia o picker ao aplicar. A UI real relê a opção selecionada ao abrir.
  return (
    <div id="oficina">
      <PremiumBackdrop />
      <div
        id="fundo"
        data-fundo={theme?.id ?? "limpo"}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{ backgroundImage: bg ? `${__SCRIM__}, ${bg}` : undefined }}
      />
      <header id="barra" className={topBarSkin}>
        <LogoPlate label="FORMULADOTA" />
        <h1>Fundos de perfil</h1>
        <div id="abrir"><BackgroundPicker key={theme?.id ?? "limpo"} /></div>
      </header>
      <main id="painel" className="z-[var(--z-elevated)] lg:pl-[320px] xl:pl-[360px] 2xl:pl-[380px] lg:pr-10">
        <ProfilePage
          profile={user} activeTab="perfil" valveMedal={null} level={19} xpPct={0.67}
          editing={false} career={career} coachingReviews={[]} isOwn={false}
          ownerUserId="previa-local" general={general} fdota={fdota}
        />
      </main>
      <footer id="legenda">
        <span>Prévia · Não altera sua conta</span>
        <strong aria-live="polite">{theme?.name ?? "Sem fundo"}</strong>
      </footer>
    </div>
  );
}

const mount = document.getElementById("raiz");
if (mount) createRoot(mount).render(<App />);
