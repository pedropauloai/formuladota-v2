import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { plate } from "@/components/v2/plate";
import { POSITION_ICON } from "@/lib/dota/hero-assets";
import { DashboardBottomBar } from "./bottom-bar";
import type { PlayMenuState } from "@/lib/play-menu-preference";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => ({
    searchMatch: "Buscar Partida", partyCta: "Jogar com PPA", inQueue: "Na fila",
    queuePausedTitle: "Busca pausada", backToRoom: "Voltar à sala",
  })[key] ?? key,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...attrs }: { href: string; children: React.ReactNode }) =>
    createElement("a", { href, ...attrs }, children),
}));
vi.mock("@/app/login/actions", () => ({}));
vi.mock("@/app/queue/actions", () => ({}));
vi.mock("@/actions/party", () => ({}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/realtime/use-queue-status-realtime", () => ({ useQueueStatusRealtime: vi.fn() }));
vi.mock("@/lib/play-menu-preference", () => ({ setPlayMenuState: vi.fn() }));
vi.mock("@/components/landing/queue-status-modal", () => ({ QueueStatusModal: () => null }));
vi.mock("@/components/queue/ready-check-overlay", () => ({ ReadyCheckOverlay: () => null }));
vi.mock("@/components/queue/queue-searchers-panel", () => ({ QueueSearchersPanel: () => null }));
vi.mock("@/components/ui/shader-smoke", () => ({ ShaderSmoke: () => null }));
vi.mock("@/components/quiz/permission-quiz-modal", () => ({ PermissionQuizModal: () => null }));
vi.mock("@/app/lobbies/fetch-actions", () => ({}));
vi.mock("@/app/lobbies/[id]/lobby-room", () => ({ LobbyRoom: () => null }));
vi.mock("@/app/lobbies/lobbies-content", () => ({ LobbiesContent: () => null }));
vi.mock("@/app/criar-lobby/criar-lobby-form", () => ({ CriarLobbyForm: () => null }));

const initial: PlayMenuState = { s: "button", v: "menu", l: null, a: "competitiva" };
function render(state: Partial<PlayMenuState> = {}, showLoja = true) {
  return renderToStaticMarkup(createElement(DashboardBottomBar, {
    isVisitor: true, fichaBalance: 0, fichaPackageId: null, prosOnline: [], myQueues: [],
    initialPlayMenu: { ...initial, ...state }, inParty: false, showRankedComPro: false,
    queuePaused: true, roomsPaused: true, showLoja, liveOnAir: false,
  }));
}

describe("menu de buscar partida restaurado", () => {
  it("mostra Buscar Partida no dock, sem atalho direto para a PT", () => {
    const html = render();
    expect(html).toMatch(/data-cta="jogar-dota"[^>]*>.*Buscar Partida/);
    expect(html.match(/data-home-primary=""/g)).toHaveLength(1);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain(plate({ kind: "cta" }));
    expect(html).not.toContain('href="/fila"');
  });

  it("usa os cinco ícones do Meta e mantém a seleção da busca", () => {
    const html = render({ s: "expanded", r: ["offlane"] });
    const buttons = (html.match(/<button\b.*?<\/button>/g) ?? [])
      .filter((button) => button.includes("/dota/positions/"));
    expect(buttons).toHaveLength(5);
    Object.values(POSITION_ICON).forEach((icon, i) => {
      expect(buttons[i]).toContain(`src="${icon}"`);
      expect(buttons[i]).toContain(`aria-pressed="${i === 2}"`);
    });
  });

  it("mantém as ações competitivas desabilitadas durante a pausa", () => {
    const html = render({ s: "expanded" });
    expect(html).toContain("Busca pausada");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Buscar Partida/);
  });

  it("deixa Jogar com PPA dentro do menu se e somente se a loja está aberta", () => {
    const aberta = render({ s: "expanded", a: "party" });
    expect(aberta).toContain('href="/fila"');
    expect(aberta).toContain("Jogar com PPA");
    expect(render({ s: "expanded" }, false)).not.toContain('href="/fila"');
  });
});
