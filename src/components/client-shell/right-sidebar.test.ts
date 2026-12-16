import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import { DashboardRightSidebar } from "./right-sidebar";

const { rpc, mural } = vi.hoisted(() => ({ rpc: vi.fn(), mural: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("@/lib/queries/wall-of-shame", () => ({ getWallOfShame: mural }));
vi.mock("@/components/ui/avatar", () => ({ UserAvatar: () => null }));
vi.mock("next-intl", () => ({ useLocale: () => "pt" }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => {
    if (key.startsWith("sidebar.")) return pt.shell.sidebar[key.slice(8) as keyof typeof pt.shell.sidebar];
    return pt.shell[key as keyof typeof pt.shell];
  },
}));

async function render(showLiga = false) {
  return renderToStaticMarkup(await DashboardRightSidebar({ floating: true, showLiga }));
}

beforeEach(() => {
  rpc.mockReset();
  mural.mockReset();
});

describe("lateral pública da capa", () => {
  it("usa os três placares do histórico, sem consultar a party, a enquete ou perfis", async () => {
    rpc.mockResolvedValue({ data: [
      { dota_match_id: "9000000001", radiant_win: true, radiant_score: 33, dire_score: 27, duration_min: 40 },
      { dota_match_id: "9000000002", radiant_win: false, radiant_score: 0, dire_score: 15, duration_min: 13 },
      { dota_match_id: "9000000003", radiant_win: null, radiant_score: null, dire_score: null, duration_min: null },
    ] });
    const html = await render();
    expect(rpc).toHaveBeenCalledExactlyOnceWith("recent_matches", { p_limit: 3, p_offset: 0 });
    expect(mural).not.toHaveBeenCalled();
    expect(html).toContain(pt.shell.sidebar.recentTitle);
    expect(html).toContain(pt.shell.sidebar.rankingBody);
    expect(html).toContain('href="/ranking"');
    expect(html).toContain('href="/mmr"');
    expect(html).toContain('href="/partidas"');
    expect(html.match(/href="\/partida\/historico\/900000000[123]"/g)).toHaveLength(3);
    expect(html).toContain(">0<");
    expect(html).toContain(">—<");
    expect(html).not.toMatch(/partidas com a galera|enquete|href="\/fila"|href="\/liga"/i);
  });

  it("não confunde falta de partidas com indisponibilidade da fonte", async () => {
    rpc.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: null, error: {} }).mockRejectedValueOnce(new Error("falha"));
    expect(await render()).toContain(pt.shell.sidebar.recentEmpty);
    expect(await render()).toContain(pt.shell.sidebar.recentFailure);
    expect(await render()).toContain(pt.shell.sidebar.recentFailure);
  });

  it("mantém o mural conforme a chave competitiva, sem dependência da busca para ler ranking", async () => {
    rpc.mockResolvedValueOnce({ data: [] });
    mural.mockResolvedValueOnce([]);
    const html = await render(true);
    expect(mural).toHaveBeenCalledOnce();
    expect(html).toContain('href="/mural"');
    expect(html).toContain('href="/ranking"');
  });
});
