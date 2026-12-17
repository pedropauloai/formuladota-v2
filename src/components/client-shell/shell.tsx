// ClientShell — Sistema CANÔNICO da plataforma (2026-05-24).
//
// Fiel ao client do Dota 2 REAL: 3 colunas (sidebar esquerda com amigos +
// centro + sidebar direita contextual com matchmaking + bottom-bar com
// [JOGAR DOTA] verde). Referências visuais na raiz do projeto:
//   - docs/assets/referencias-dota2/dota 2 menu.png             (Dota 2 real)
//   - dashboard-current.png       (FormulaDota /dashboard já fiel)
//   - docs/assets/referencias-dota2/menu lateral - competitiva.png       (sidebar direita matchmaking)
//   - docs/assets/referencias-dota2/menu lateral - salas personalizadas.png
//
// Server Component que fetcha dados do user (profile, steam) + MVP (saldo
// fichas, PROs online, package ficha) e passa pra top-bar + sidebars +
// bottom-bar.
//
// Histórico: Sistema B (templates/client-shell.tsx — sem sidebars, estilo
// Riot/Valorant) foi @deprecated 2026-05-24 e deletado após migração das
// 6 páginas órfãs (/me, /perfil, /partidas, /pacotes, /codigo-de-conduta,
// /metodologia). Tasks #50-#54 + #57 concluídas.
//
// VISITANTE DESLOGADO (task #63 — 2026-05-24): shell NÃO redireciona mais
// pra /login. Visitante sem sessão (user === null) consome o shell normalmente
// com dados privados zerados/null. Filosofia "tudo é client" — base das
// tasks #64-#68 (HUB visitante, /coaches, /login deletado, Header global morre).
//
// 2 modos:
// - default (grid): layout 3-col, sidebars com bg sólido cortando o background
// - immersive: background fullscreen, sidebars como overlays flutuantes
//   (espelha cliente Dota 2 — usado em /dashboard)

import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { getMyFichaBalance } from "@/lib/queries/fichas";
import { getProsWithQueues } from "@/lib/queries/pros";
import { getFichaPackage } from "@/lib/queries/packages";
import { getMyQueueStatus, getSearchingCount } from "@/lib/queries/queue";
import { getPreviewModeActive } from "@/lib/auth/preview-mode";
import { getSidebarExpanded } from "@/lib/auth/sidebar-preference";
import { getFriendsPanel } from "@/lib/queries/friends";
import { friendsStartOpen } from "./friends-start";
import { getMyOpenLobby, getMyLobbyInvites } from "@/lib/queries/lobby-social";
import { getDmInbox } from "@/lib/queries/messages";
import { getMyParty, getPartyInvitesDetailed } from "@/lib/queries/party";
import { getOwnEquippedWithAdminTest } from "@/lib/queries/cosmetics";
import { xpProgress } from "@/lib/levels";
import { getPlayMenuState } from "@/lib/play-menu-preference";
import { valveMedal } from "@/lib/dota/rank-badges";
import { lerMeuProgresso } from "@/lib/progresso/server";
import { DashboardTopBar } from "./top-bar";
import { getCommunityCounters } from "@/actions/community";
import { getFeatureFlags } from "@/lib/queries/feature-flags";
import { minhasPartidasOn } from "@/lib/analise/flag";
import { lojaShardsOn } from "@/lib/loja/shards/flag";
import { battlepassVendaOn } from "@/lib/battlepass/flag";
import { condutaLigaOn } from "@/lib/conduta/flag";
import { paginasRotuladas } from "@/lib/busca/paginas-server";
import { chatGlobalEmTeste, chatGlobalOn } from "@/lib/chat-global/flag";
import { topicoDoChat } from "@/lib/chat-global/flag-chave";
import { avisoFilaAtivo } from "@/lib/conduta/aviso-fila-server";
import { getChangelogPreview, getUnreadChangelogCount } from "@/lib/queries/changelog";
import { isLiveOnAir } from "@/lib/loja/fila/server";
import { displayName, displayAvatar } from "@/lib/identity";
import { OwnCosmeticPreviewProvider } from "@/components/profile/own-cosmetic-preview";
import { MiniProfilePanel } from "./mini-profile-panel";
import { LobbyInviteListener } from "./lobby-invite-listener";
import { PartyInvitePopup } from "@/components/party/party-invite-popup";
import { DashboardRightSidebar } from "./right-sidebar";
import { DashboardBottomBar } from "./bottom-bar";
import { rolagemCentral } from "./rolagem-central";
import { PainelVoz } from "@/components/sala/painel-voz";
import { ChatBar } from "@/components/chat/chat-bar";

interface ClientShellProps {
  /** Conteúdo do center panel — área entre top-bar e bottom-bar. */
  children: React.ReactNode;
  /** Rota atual — destaca tab ativa no top-bar. */
  currentRoute?: string;
  /** Só nas telas que transferem o retorno da área rolável para a barra fixa. */
  backHref?: string;
  /** Override do right sidebar (raro — quando page tem widget próprio). */
  rightSidebar?: React.ReactNode;
  /** A capa divide a mesma prévia de partidas entre a lateral e o centro no celular. */
  matchHistory?: React.ReactNode;
  /** Esconde left sidebar (admin tem sidebar interna). */
  hideLeftSidebar?: boolean;
  /** Right sidebar largo (~520px). */
  wideRightSidebar?: boolean;
  /**
   * Esconde a right-sidebar por completo — o main ocupa a largura toda, então
   * o conteúdo centraliza no centro REAL da tela. Usado em páginas institucionais
   * full-width (metodologia, conduta) onde a leitura/marketing domina e a
   * sidebar de PROs/comunidade deslocaria o eixo visual.
   */
  hideRightSidebar?: boolean;
  /** Modo immersive: background fullscreen + sidebars overlay (default /dashboard). */
  immersive?: boolean;
  /** Imagem hero de background. */
  centerHero?: string;
  /**
   * Esconde a bottom-bar (botão Jogar Dota). Usado em /dashboard onde o
   * HeroState já tem CTA dominante — bottom-bar duplicaria ação.
   * Em outras rotas (admin, perfil) mantém bottom-bar como atalho persistente.
   */
  hideBottomBar?: boolean;
  /** O replay guiado precisa de espaço para rolar seus controles acima do dock. */
  reserveReportControls?: boolean;
  /** A página já tem a chamada da vaga (a loja): o JOGAR COM O PPA do canto some ali, para não haver
   *  duas chamadas iguais levando à fila. A barra continua (o aviso de partida encontrada mora nela). */
  partyCtaInPage?: boolean;
}

export async function ClientShell({
  children,
  currentRoute,
  backHref,
  rightSidebar,
  matchHistory,
  hideLeftSidebar,
  wideRightSidebar,
  hideRightSidebar,
  immersive,
  centerHero,
  hideBottomBar,
  reserveReportControls = false,
  partyCtaInPage = false,
}: ClientShellProps) {
  const supabase = await createClient();
  // getCurrentUser é deduplicado por request (React.cache) — se a page já
  // validou o user, o shell reaproveita sem novo round-trip ao Auth.
  const user = await getCurrentUser();

  // Visitante deslogado: shell tolera user === null sem redirect (task #63).
  // Fetches privados (profile, steam, fichas, fila, etc.) ficam null/0/[].
  // Fetches públicos (PROs online + package) sempre rodam.
  const isVisitor = user === null;

  const [
    privateData,
    prosWithQueues,
    fichaPackage,
    previewActive,
    sidebarExpanded,
    friendsPanel,
    searchingCount,
    playMenuState,
    myOpenLobby,
    lobbyInvites,
    dmInbox,
    myParty,
    partyInvites,
    equipped,
    communityCounters,
    featureFlags,
    changelogUnread,
    changelogPreview,
    liveOnAir,
    avisoFila,
  ] = await Promise.all([
    isVisitor ? Promise.resolve(null) : fetchPrivateData(supabase, user.id),
    getProsWithQueues(),
    getFichaPackage(),
    // Preview mode só faz sentido pra admin logado — pra visitante retorna false.
    isVisitor ? Promise.resolve(false) : getPreviewModeActive(),
    // Cookie sidebar_expanded lido no SSR — sem flash no hydration (Pitfall 1 RESEARCH).
    getSidebarExpanded(),
    // Amigos aceitos + pedidos pendentes — visitante não tem amigos.
    isVisitor
      ? Promise.resolve({ friends: [], pending: [] })
      : getFriendsPanel(),
    getSearchingCount(),
    // Estado do menu Jogar Dota (cookie) — persiste expand/collapse + sala entre rotas.
    getPlayMenuState(),
    // Sala ABERTA em que o user está (habilita "Convidar pra sala" nos amigos).
    isVisitor ? Promise.resolve(null) : getMyOpenLobby(supabase, user.id),
    // Convites de sala recebidos — banner global (LobbyInviteListener).
    isVisitor ? Promise.resolve([]) : getMyLobbyInvites(supabase, user.id),
    // Caixa de entrada de mensagens (ChatBar).
    isVisitor ? Promise.resolve([]) : getDmInbox(supabase),
    // Minha party (frame no mini-perfil) + convites de grupo (popup central).
    isVisitor ? Promise.resolve(null) : getMyParty(supabase, user.id),
    isVisitor ? Promise.resolve([]) : getPartyInvitesDetailed(supabase),
    // Cosméticos equipados (ring/frame no mini-perfil, smoke no card de busca).
    isVisitor ? Promise.resolve(null) : getOwnEquippedWithAdminTest(supabase, user.id),
    // Contadores públicos do topbar (online + banidos) — estilo GamersClub.
    getCommunityCounters(),
    // Feature flags (ex.: ranked_com_pro) — liga/desliga entradas da feature.
    getFeatureFlags(),
    // Novidades não-lidas (badge do sino no topbar) — 0 pra visitante.
    isVisitor ? Promise.resolve(0) : getUnreadChangelogCount(),
    // O hover não faz chamadas. Envie só metadados das cinco notas públicas.
    isVisitor ? Promise.resolve([]) : getChangelogPreview(),
    // Live do Pedro no ar (fila da party): ponto na aba Loja e no botão verde.
    isLiveOnAir(),
    // Fila da liga quase cheia (chave conduta_liga): o aviso na barra de cima, só para quem está logado.
    isVisitor ? Promise.resolve(null) : avisoFilaAtivo(),
  ]);

  const profile = privateData?.profile ?? null;
  const steamLink = privateData?.steamLink ?? null;
  const proPromotion = privateData?.proPromotion ?? null;
  const fichaBalance = privateData?.fichaBalance ?? 0;
  const myQueues = privateData?.myQueues ?? [];
  // Nível + barra de XP (mini-perfil e anel do avatar) e o saldo de Shards (alto da coluna da direita).
  const userLevel = privateData?.level ?? 1;
  const userXpPct = privateData?.xpPct ?? 0;
  const userShards = privateData?.shards ?? null;
  // Cosméticos equipados — ring/frame no avatar, smoke no card de busca (fallback null).
  const ringVariant = equipped?.ring ?? null;
  const ownPreview = !isVisitor && equipped?.adminIdentity ? { viewerId: user.id, cosmetics: equipped } : null;
  const frameCosmetic = equipped?.frame ?? null;
  const smokeTheme = equipped?.smoke ?? null;

  // Medalha do mini-perfil: a real da Valve (rank_tier público), a mesma do /me e do cartão do mouse.
  const miniValve = valveMedal(privateData?.careerRankTier ?? null, privateData?.careerLeaderboardRank ?? null);

  const prosOnline = prosWithQueues.map((p) => p.coach);
  // Pedro 2026-05-26: StickyQueueBanner antigo foi REMOVIDO. Status "Na fila"
  // agora vive como pílula DENTRO da topbar (QueueStatusPill substitui o
  // indicador "X PROs online"). Shell sempre h-screen — zero scroll de página.
  const shellHeightCls = backHref ? "h-dvh" : "h-screen";
  // Reserva espaço de bottom-bar (~80-96px). Sem bottom-bar, sidebars/main vão
  // até o fim da viewport.
  // Na /sala (canais) e no /meta (tabela) a faixa da esquerda é da página: os amigos começam fechados (abrem no botão).
  const friendsOpenAtStart = !backHref && friendsStartOpen(currentRoute, sidebarExpanded);
  const bottomReserveCls = hideBottomBar ? "bottom-0" : "bottom-[80px] xl:bottom-[96px]";
  const { reserva: mainPbCls, altura: mainContentHeight } = rolagemCentral(currentRoute, !hideBottomBar, reserveReportControls);

  // Os cards da lateral direita (últimas partidas do PPA, ranking/enquete,
  // Mural, comunidade) só vivem na página inicial — nas demais rotas a coluna
  // some e o conteúdo usa a largura toda (Pedro 2026-12-06). O botão
  // "Jogar com o PPA" não mora aqui: ele é da bottom-bar, então continua em
  // todas as páginas. Páginas com rightSidebar próprio (ex.: /meta) mantêm o
  // widget delas. Sem currentRoute, mantém o comportamento antigo.
  const hideRightSidebarEffective =
    hideRightSidebar ||
    (rightSidebar === undefined && currentRoute !== undefined && currentRoute !== "/");

  // Flags derivados — todos `false` pra visitante (sem acesso a admin/PRO).
  const realIsAdmin = !isVisitor && profile?.is_admin === true;
  // effectiveIsAdmin: false se admin ativou preview mode (ver como user comum)
  const adminFlag = realIsAdmin && !previewActive;
  // Preview mode também oculta tab PRO contextual (admin vendo como user comum).
  const isPro = !isVisitor && proPromotion != null && !previewActive;
  // Feature flag: "Subir MMR / Ranked com PRO". A flag é AUTORITATIVA — off esconde
  // pra TODOS, inclusive admin (Pedro 2026-07-02: "desativei e o CTA continuou").
  // Pra testar, o admin reativa no painel de flags. Controla topbar, sidebar, menu
  // Jogar e a rota /ranked-com-pro.
  const showRankedComPro = featureFlags.ranked_com_pro;
  // Flag loja: mesma regra autoritativa. Desligada, a aba "Loja" some do topbar para todos.
  const showLoja = featureFlags.loja;
  // Flag fila_competitiva: desligada, o menu Jogar avisa que a busca está pausada (sem bot no ar).
  const queuePaused = !featureFlags.fila_competitiva;
  // Flag salas_manuais: criar e entrar em sala criada pelo jogador têm chave própria, separada da busca.
  const roomsPaused = !featureFlags.salas_manuais;
  // O Find e os elementos da Liga seguem a flag competitiva; as duas abas têm controle próprio.
  const showLiga = featureFlags.fila_competitiva;
  const showTimesTorneios = featureFlags.times_torneios_nav;
  // Flag sala_voz: a aba da sala de voz pública da live entra na barra ao lado da Fila.
  const showSala = featureFlags.sala_voz;
  // Flag battlepass_venda: a aba do Battlepass entra no menu junto com a venda (a mesma leitura da /planos).
  const showBattlepass = await battlepassVendaOn();
  // Chave minhas_partidas: o atalho de Minhas partidas entra nos atalhos do jogador (o servidor local do e2e lê a linha de teste).
  const showMinhasPartidas = !isVisitor && (await minhasPartidasOn());
  // Chave chat_global: a aba Global no chat de baixo, e o chat aparece também para o visitante, que lê.
  const globalTopico = (await chatGlobalOn()) ? topicoDoChat(chatGlobalEmTeste()) : null;
  // As páginas da busca do site (Ctrl+K), com as mesmas chaves das abas; a conduta do admin pela chave dela, só para o admin.
  const paginasBusca = await paginasRotuladas({
    logado: !isVisitor,
    admin: adminFlag,
    loja: showLoja,
    lojaShards: await lojaShardsOn(),
    sala: showSala,
    liga: showLiga,
    rankedComPro: showRankedComPro,
    minhasPartidas: showMinhasPartidas,
    condutaLiga: adminFlag && (await condutaLigaOn()),
    chatGlobal: adminFlag && globalTopico !== null,
  });
  // Live no ar só conta com a loja aberta: a fila da party mora nela.
  const lojaLive = showLoja && liveOnAir;
  // Persona/avatar: null pra visitante (LeftSidebar mostra VisitorCard).
  // Identidade canônica via lib/identity (anti-anonimato: Steam > Discord, nunca vazio).
  const identitySrc = {
    steamPersona: steamLink?.persona,
    steamAvatar: steamLink?.avatar_url,
    discordUsername: profile?.username,
    discordAvatar: profile?.avatar_url,
  };
  const persona = isVisitor ? null : displayName(identitySrc);
  const avatar = isVisitor ? null : displayAvatar(identitySrc);
  const userTag = adminFlag ? "ADMIN" : "MEMBER";

  const prosOnlineCount = prosOnline.filter((p) => p.filaAberta).length;

  // ============== Modo IMMERSIVE — overlays sobre background fullscreen ==============
  if (immersive) {
    return (
      // Pedro 2026-05-25: removido bg-black do wrapper (cobria o centerHero
      // que ficava em z=-10 atrás do bg-bg-deep do body). Wrapper agora
      // transparente — centerHero promovido a z-0 renderiza por cima do body.
      <OwnCosmeticPreviewProvider value={ownPreview}>
      <div className={`relative ${shellHeightCls} overflow-hidden`}>
        {centerHero && (
          <div
            className="pointer-events-none fixed inset-0 z-0"
            style={{
              backgroundImage: `linear-gradient(to bottom, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0.2) 30%, rgba(0,0,0,0.4) 70%, rgba(0,0,0,0.85) 100%), ${centerHero}`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
            aria-hidden="true"
          />
        )}

        {/* A prévia de Novidades desce na mesma coluna da lateral, mas fica acima dela. */}
        <div className="absolute top-0 inset-x-0 z-[calc(var(--z-overlay)+1)]">
          <DashboardTopBar
            currentRoute={currentRoute}
            backHref={backHref}
            isVisitor={isVisitor}
            isAdmin={adminFlag}
            realIsAdmin={realIsAdmin}
            previewActive={previewActive}
            isPro={isPro}
            prosOnlineCount={prosOnlineCount}
            searchingCount={searchingCount}
            myQueues={myQueues}
            communityCounters={communityCounters}
            showRankedComPro={showRankedComPro}
            showLoja={showLoja}
            showLiga={showLiga}
            showTimesTorneios={showTimesTorneios}
            showSala={showSala}
            showBattlepass={showBattlepass}
            showMinhasPartidas={showMinhasPartidas}
            lojaLive={lojaLive}
            changelogUnread={changelogUnread}
            changelogPreview={changelogPreview}
            shards={userShards}
            avisoFila={avisoFila}
            paginasBusca={paginasBusca}
          />
        </div>

        {/* Sem a coluna da direita (perfil, decisão do PPA de 01/12/2026): o conteúdo usa a largura até a
            margem do botão Jogar. */}
        {hideRightSidebarEffective ? null : rightSidebar !== undefined ? (
          <div
            className={`hidden lg:flex absolute right-0 top-[96px] xl:top-[104px] ${bottomReserveCls} z-[var(--z-overlay)] ${
              wideRightSidebar
                ? "w-[480px] xl:w-[520px] 2xl:w-[560px]"
                : "w-[320px] xl:w-[360px] 2xl:w-[380px]"
            }`}
          >
            <aside className="flex w-full flex-col bg-gradient-to-l from-black/80 via-black/60 to-black/30 backdrop-blur-sm overflow-y-auto">
              {rightSidebar}
            </aside>
          </div>
        ) : (
          <div className={`hidden lg:flex absolute right-0 top-[96px] xl:top-[104px] ${bottomReserveCls} z-[var(--z-overlay)] w-[320px] xl:w-[360px] 2xl:w-[380px]`}>
            <DashboardRightSidebar
              floating
              matchHistory={matchHistory}
              showRankedComPro={showRankedComPro}
              showLiga={showLiga}
            />
          </div>
        )}

        {/* Main:
            - top-[64px] continua (logo abaixo topbar). Submenu /me é fixed top-12
              e o spacer h-9 dentro de profile-page.tsx compensa.
            - Padding HORIZONTAL SIMÉTRICO em lg+ (Pedro 2026-05-26): o conteúdo
              fica verdadeiramente centralizado no viewport, não deslocado pra
              esquerda pela right-sidebar. O lado esquerdo livre passa por baixo
              do mini-profile-panel (fixed left-4 bottom-4) — sem sobreposição
              porque o mini só ocupa o canto INFERIOR. */}
        <main
          className={`absolute inset-0 top-[64px] xl:top-[72px] ${bottomReserveCls} z-[var(--z-elevated)] overflow-x-hidden overflow-y-auto lg:pl-[320px] xl:pl-[360px] 2xl:pl-[380px] ${
            hideRightSidebarEffective ? "lg:pr-10" : "lg:pr-[320px] xl:pr-[360px] 2xl:pr-[380px]"
          }`}
        >
          {children}
        </main>

        {/* Mini-Profile Panel — overlay ancorado bottom-left (estilo Dota 2) */}
        {!hideLeftSidebar && (
          <MiniProfilePanel
            isVisitor={isVisitor}
            persona={persona}
            avatar={avatar}
            tag={userTag}
            isAdmin={adminFlag}
            level={userLevel}
            xpPct={userXpPct}
            valveMedal={miniValve}
            initialExpanded={friendsOpenAtStart}
            lockedExpanded={currentRoute === "/"}
            currentUserId={user?.id ?? null}
            initialFriends={friendsPanel.friends}
            initialPending={friendsPanel.pending}
            currentLobbyId={myOpenLobby?.id ?? null}
            party={myParty}
            friends={friendsPanel.friends}
            ringVariant={ringVariant}
            frame={frameCosmetic}
            badge={equipped?.badge}
            profileTheme={equipped?.profileTheme}
          />
        )}

        {/* Convite de sala (banner), convite de grupo (popup central) e o painel de voz */}
        {!isVisitor && user && (
          <>
            <LobbyInviteListener userId={user.id} initialInvites={lobbyInvites} />
            <PartyInvitePopup userId={user.id} initialInvites={partyInvites} />
            <PainelVoz />
          </>
        )}
        {/* Chat de baixo: quem está logado sempre; o visitante só com o chat global ligado, para ler. */}
        {(user || globalTopico) && (
          <ChatBar
            currentUserId={user?.id ?? null}
            currentUserAvatar={avatar}
            party={myParty}
            lobbyId={myOpenLobby?.id ?? null}
            initialInbox={dmInbox}
            friends={friendsPanel.friends}
            globalTopico={globalTopico}
            isAdmin={adminFlag}
          />
        )}

        {!hideBottomBar && (
          // pointer-events-none no wrapper full-width pra deixar mini-perfil clicável atrás.
          // O DashboardBottomBar deve usar pointer-events-auto nos botões reais.
          <div className="absolute bottom-0 inset-x-0 z-[var(--z-overlay)] pointer-events-none">
            <DashboardBottomBar
              isVisitor={isVisitor}
              fichaBalance={fichaBalance}
              fichaPackageId={fichaPackage?.id ?? null}
              prosOnline={prosOnline}
              myQueues={myQueues}
              initialPlayMenu={playMenuState}
              inParty={myParty !== null}
            smokeTheme={smokeTheme}
              showRankedComPro={showRankedComPro}
              queuePaused={queuePaused}
              roomsPaused={roomsPaused}
              showLoja={showLoja}
              liveOnAir={lojaLive}
              hidePartyCta={partyCtaInPage}
            />
          </div>
        )}
      </div>
      </OwnCosmeticPreviewProvider>
    );
  }

  // ============== Modo DEFAULT — grid 3-col ==============
  return (
    // Sem bg-black: o PremiumBackdrop global (root layout) é o fundo — evita o preto
    // chapado e vale pra todas as rotas. Pedro 2026-07-01.
    <OwnCosmeticPreviewProvider value={ownPreview}>
    <div className={`relative flex ${shellHeightCls} flex-col overflow-hidden`}>

      <DashboardTopBar
        currentRoute={currentRoute}
        backHref={backHref}
        isVisitor={isVisitor}
        isAdmin={adminFlag}
        realIsAdmin={realIsAdmin}
        previewActive={previewActive}
        isPro={isPro}
        prosOnlineCount={prosOnlineCount}
        searchingCount={searchingCount}
        myQueues={myQueues}
        communityCounters={communityCounters}
        showRankedComPro={showRankedComPro}
        showLoja={showLoja}
        showLiga={showLiga}
        showTimesTorneios={showTimesTorneios}
        showSala={showSala}
        showBattlepass={showBattlepass}
        showMinhasPartidas={showMinhasPartidas}
        lojaLive={lojaLive}
        changelogUnread={changelogUnread}
        changelogPreview={changelogPreview}
        shards={userShards}
        avisoFila={avisoFila}
        paginasBusca={paginasBusca}
      />

      {/* Grid columns — sidebar lateral REMOVIDA 2026-05-26 (refator pra fidelidade Dota 2).
          Mini-profile + amigos agora é overlay ancorado bottom-left (MiniProfilePanel),
          não coluna. Layout reduzido a main + right-sidebar. */}
      <div
        className={`grid flex-1 min-h-0 grid-cols-1 ${
          hideRightSidebarEffective
            ? "" // sem coluna lateral — main full-width, centraliza no centro real da tela
            : wideRightSidebar
              ? "lg:grid-cols-[1fr_480px] xl:grid-cols-[1fr_520px] 2xl:grid-cols-[1fr_560px]"
              : "lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_360px] 2xl:grid-cols-[1fr_380px]"
        }`}
      >
        <main className={`relative overflow-x-hidden overflow-y-auto ${mainPbCls}`}>
          {centerHero && (
            <div
              className="pointer-events-none absolute inset-0 z-[var(--z-content)]"
              style={{
                backgroundImage: `linear-gradient(to right, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.4) 30%, rgba(0,0,0,0.2) 70%, rgba(0,0,0,0.85) 100%), ${centerHero}`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
              aria-hidden="true"
            />
          )}
          <div className={`relative z-[var(--z-elevated)] ${mainContentHeight}`}>{children}</div>
        </main>

        {/* Right-sidebar: omitida quando hideRightSidebar (páginas full-width). */}
        {hideRightSidebarEffective ? null : rightSidebar !== undefined ? (
          <aside className="hidden lg:flex flex-col bg-gradient-to-l from-black/80 via-black/60 to-black/30 backdrop-blur-sm overflow-y-auto">
            {rightSidebar}
          </aside>
        ) : (
          <DashboardRightSidebar
            matchHistory={matchHistory}
            showRankedComPro={showRankedComPro}
            showLiga={showLiga}
          />
        )}
      </div>

      {/* Mini-Profile Panel — overlay ancorado bottom-left (estilo Dota 2) */}
      {!hideLeftSidebar && (
        <MiniProfilePanel
          isVisitor={isVisitor}
          persona={persona}
          avatar={avatar}
          tag={userTag}
          isAdmin={adminFlag}
          level={userLevel}
          xpPct={userXpPct}
          valveMedal={miniValve}
          initialExpanded={friendsOpenAtStart}
          lockedExpanded={currentRoute === "/"}
          currentUserId={user?.id ?? null}
          initialFriends={friendsPanel.friends}
          initialPending={friendsPanel.pending}
          currentLobbyId={myOpenLobby?.id ?? null}
          party={myParty}
          friends={friendsPanel.friends}
          ringVariant={ringVariant}
          frame={frameCosmetic}
          badge={equipped?.badge}
          profileTheme={equipped?.profileTheme}
        />
      )}

      {/* Convite de sala (banner), convite de grupo (popup central) e o painel de voz */}
      {!isVisitor && user && (
        <>
          <LobbyInviteListener userId={user.id} initialInvites={lobbyInvites} />
          <PartyInvitePopup userId={user.id} initialInvites={partyInvites} />
          <PainelVoz />
        </>
      )}
      {/* Chat de baixo: quem está logado sempre; o visitante só com o chat global ligado, para ler. */}
      {(user || globalTopico) && (
        <ChatBar
          currentUserId={user?.id ?? null}
          currentUserAvatar={avatar}
          party={myParty}
          lobbyId={myOpenLobby?.id ?? null}
          initialInbox={dmInbox}
          friends={friendsPanel.friends}
          globalTopico={globalTopico}
          isAdmin={adminFlag}
        />
      )}

      {!hideBottomBar && (
        <div className="absolute bottom-0 inset-x-0 z-[var(--z-overlay)] pointer-events-none">
          <DashboardBottomBar
            isVisitor={isVisitor}
            fichaBalance={fichaBalance}
            fichaPackageId={fichaPackage?.id ?? null}
            prosOnline={prosOnline}
            myQueues={myQueues}
            initialPlayMenu={playMenuState}
            inParty={myParty !== null}
            smokeTheme={smokeTheme}
            showRankedComPro={showRankedComPro}
            queuePaused={queuePaused}
            roomsPaused={roomsPaused}
            showLoja={showLoja}
            liveOnAir={lojaLive}
            hidePartyCta={partyCtaInPage}
          />
        </div>
      )}
    </div>
    </OwnCosmeticPreviewProvider>
  );
}

// Fetcher helper — só roda quando há sessão. Mantém shell legível e isola
// queries privadas em um único Promise.all (latência total ≈ slowest query).
async function fetchPrivateData(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  const [
    { data: profile },
    { data: steamLink },
    { data: proPromotion },
    fichaBalance,
    myQueues,
    { data: levelRow },
    { data: careerRow },
    progresso,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("username, avatar_url, role, is_admin, mmr_atual")
      .eq("id", userId)
      .single(),
    supabase
      .from("steam_links")
      .select("steam_id_64, persona, avatar_url")
      .eq("user_id", userId)
      .single(),
    // Tab contextual PRO no top-bar — visível se user tem promoção ativa/pausada.
    supabase
      .from("pro_promotions")
      .select("id")
      .eq("user_id", userId)
      .in("status", ["active", "paused"])
      .maybeSingle(),
    getMyFichaBalance(userId),
    getMyQueueStatus(userId),
    supabase
      .from("user_levels")
      .select("total_xp_earned")
      .eq("user_id", userId)
      .maybeSingle(),
    // Cache de carreira (STRATZ/OpenDota) — pra medalha SKILL = rank Valve REAL,
    // igual ao /me e ao hover-card. Leitura barata do cache (sem network/sync).
    supabase
      .from("user_stats_extended")
      .select("career")
      .eq("user_id", userId)
      .maybeSingle(),
    // Saldo de Shards: só o próprio, pela meu_progresso (a coluna não abre para leitura direta).
    lerMeuProgresso(),
  ]);

  // Nível + barra de XP derivados do XP total (espelho da curva no client).
  const { level, pct: xpPct } = xpProgress(levelRow?.total_xp_earned ?? 0);

  // Rank Valve real do cache de carreira (jsonb). Leitura defensiva — mesmo cache
  // que /me popula; se vazio/antigo, rankTier null → cai pro MMR (igual ao /me).
  const career = careerRow?.career as
    | { rankTier?: number | null; leaderboardRank?: number | null }
    | null;
  const careerRankTier = typeof career?.rankTier === "number" ? career.rankTier : null;
  const careerLeaderboardRank =
    typeof career?.leaderboardRank === "number" ? career.leaderboardRank : null;

  return {
    profile,
    steamLink,
    proPromotion,
    fichaBalance,
    myQueues,
    level,
    xpPct,
    shards: progresso?.shards ?? null,
    careerRankTier,
    careerLeaderboardRank,
  };
}
