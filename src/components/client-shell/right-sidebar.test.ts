import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "next-intl";
import { getHeroById } from "@/lib/queries/heroes";
import { beforeEach, describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import { DashboardRightSidebar } from "./right-sidebar";
import { RecentMatchesCard, lerUltimosPlacares } from "./recent-matches-card";

const { rpc, mural } = vi.hoisted(() => ({ rpc: vi.fn(), mural: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));
vi.mock("@/lib/queries/wall-of-shame", () => ({ getWallOfShame: mural }));
vi.mock("@/components/ui/avatar", () => ({ UserAvatar: () => null }));
vi.mock("next-intl", async (original) => ({
  ...await original<typeof import("next-intl")>(),
  useLocale: () => "pt",
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: "shell" | "shell.sidebar") => createTranslator({ locale: "pt", messages: pt, namespace }),
  getLocale: async () => "pt",
}));

async function render(showLiga = false) {
  const scores = lerUltimosPlacares();
  const desktopHistory = await RecentMatchesCard({ scores, showHeroes: true });
  return renderToStaticMarkup(await DashboardRightSidebar({ floating: true, showLiga, matchHistory: desktopHistory }));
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

  it("mostra cinco heróis por equipe, na ordem do histórico, sem expor o ID nem os nicks", async () => {
    // Os dados chegam como no RPC, com a ordem interna de slots preservada.
    const radiant = [34, 8, 2, 57, 5];
    const dire = [1, 35, 26, 14, 29];
    rpc.mockResolvedValue({ data: [{
      dota_match_id: "9000000001",
      radiant_win: true,
      radiant_score: 33,
      dire_score: 27,
      duration_min: 40,
      players: [
        ...radiant.map((hero_id) => ({ team: "radiant", hero_id, name: "Nick_do_jogador", user_id: "uuid_privado" })),
        { team: "spectator", hero_id: 6, name: "Nick_do_espectador" },
        ...dire.map((hero_id) => ({ team: "dire", hero_id, name: "Nick_do_adversario" })),
      ],
    }] });
    const html = await render();
    const names = [...radiant, ...dire].map((id) => getHeroById(id)?.name_pt);
    expect([...html.matchAll(/<img[^>]*alt="([^"]*)"/g)].map(([, name]) => name)).toEqual(names);
    expect(html).toContain('href="/partida/historico/9000000001"');
    expect(html.match(/9000000001/g)).toHaveLength(1);
    expect(html).toContain("Ver placar. Iluminados: 33, Tinker");
    expect(html).toContain("Temidos: 27, Anti-Mage");
    expect(html).toContain(">33<");
    expect(html).toContain(">27<");
    expect(html).not.toMatch(/Nick_|uuid_privado|espectador/);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("recent_matches", { p_limit: 3, p_offset: 0 });
  });

  it("retém o placar quando faltam heróis sem fabricar imagem, apelido ou ID", async () => {
    rpc.mockResolvedValue({ data: [{
      dota_match_id: "9000000001",
      radiant_win: false,
      radiant_score: 0,
      dire_score: 14,
      players: [
        { team: "radiant", hero_id: null, name: "Pseudonimo" },
        { team: "dire", hero_id: 9999, name: "Nao_fallback" },
      ],
    }] });
    const html = await render();
    expect(html).not.toMatch(/<img|Pseudonimo|Nao_fallback|9999|#9000000001/);
    expect(html).toContain('href="/partida/historico/9000000001"');
    expect(html).toContain(">0<");
    expect(html).toContain(">14<");
  });

  it("reusa o mesmo placar entre a coluna desktop e o centro no celular", async () => {
    rpc.mockResolvedValue({ data: [{
      dota_match_id: "9000000002", radiant_win: true, radiant_score: 40, dire_score: 34,
      players: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((hero_id, slot) => ({
        team: slot < 5 ? "radiant" : "dire", hero_id,
      })),
    }] });
    const scores = lerUltimosPlacares();
    const [desktop, mobile] = await Promise.all([
      RecentMatchesCard({ scores, showHeroes: true }),
      RecentMatchesCard({ scores, showHeroes: true }),
    ]);
    const desktopHtml = renderToStaticMarkup(desktop);
    expect(renderToStaticMarkup(mobile)).toBe(desktopHtml);
    expect(desktopHtml.match(/<img /g)).toHaveLength(10);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("recent_matches", { p_limit: 3, p_offset: 0 });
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
