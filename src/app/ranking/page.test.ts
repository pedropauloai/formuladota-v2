import { createElement, type AnchorHTMLAttributes, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createClient as createSupabase } from "@supabase/supabase-js";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import RankingPage from "./page";
import type { FrameAsset, RingAsset } from "@/lib/cosmetics";

const h = vi.hoisted(() => ({ client: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: h.client }));
vi.mock("@/lib/seo", () => ({ pagePreview: (options: object) => options }));
vi.mock("next-intl", async (original) => ({
  ...await original<typeof import("next-intl")>(),
  useTranslations: (namespace: "ranking" | "hoverCard" | "matchesFeed") => createTranslator({ locale: "pt", messages: pt, namespace }),
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: "ranking") => createTranslator({ locale: "pt", messages: pt, namespace }),
}));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/i18n/navigation", () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => createElement("a", props),
}));
vi.mock("@/components/profile/user-hover-card", () => ({ UserHoverCard: () => "CONVITE" }));
vi.mock("@/components/ui/empty-state", () => ({
  EmptyState: ({ title, action }: { title: string; action?: ReactNode }) => createElement("div", null, title, action),
}));
vi.mock("@/components/ui/xp-avatar-ring", () => ({
  XpAvatarRing: ({ alt, size, frame, ringVariant }: {
    alt: string; size: number; frame?: FrameAsset; ringVariant?: RingAsset;
  }) => createElement("span", {
    "data-avatar": alt,
    "data-size": size,
    "data-frame": frame?.kind,
    "data-ring": ringVariant?.kind === "effect" ? ringVariant.effect : undefined,
  }),
}));
vi.mock("@/components/ui/season-rank-medal", () => ({ SeasonRankMedal: () => null }));
vi.mock("@/components/patterns/season-banner", () => ({ SeasonBanner: () => null }));
vi.mock("next/image", () => ({ default: () => null }));

// O cliente real monta os pedidos, mas o transporte é local e recusa operações
// fora da projeção pública. Nenhum login, Steam, serviço ou banco de verdade.
const columns: Record<string, string[]> = {
  seasons: ["id,name,ended_at"],
  steam_links: ["user_id", "user_id,persona,avatar_url"],
  user_stats_extended: ["user_id,rank_tier:career->rankTier"],
  player_season_mmr: ["user_id,mmr,vitorias,derrotas,partidas_total,mvps"],
  public_player_identities: ["id", "id,username,avatar_url,social_links"],
  user_levels: ["user_id,total_xp_earned"],
  user_equipped: ["user_id,slot,cosmetics!inner(slot,asset_ref)"],
};
let season = true;
let fail = false;
const requests: string[] = [];
const players = ["elegivel", "banido", "sem-medalha", "sem-steam", "escudeiro", "escudeiro-sem-item"];

function data(path: string, query: URLSearchParams): unknown {
  switch (path) {
    case "seasons":
      return season ? [{ id: 7, name: "Temporada de teste", ended_at: null }] : [];
    case "rpc/wall_of_shame":
      return [{ user_id: "banido", status: "banned", notes: "DADO_EXCLUIDO" }];
    case "player_season_mmr":
      return players.filter((id) =>
        (!query.has("user_id") || query.getAll("user_id").every((entry) =>
          entry.startsWith("not.in") ? !entry.includes(id) : entry.includes(id))),
      ).map((user_id, i) => ({ user_id, mmr: 3500 - i, vitorias: 3, derrotas: 1, partidas_total: 4, mvps: 2 }));
    case "steam_links":
      return players.filter((id) => id !== "sem-steam").map((user_id) => ({ user_id }));
    case "user_stats_extended":
      return players.map((user_id) => ({ user_id, rank_tier: user_id === "sem-medalha" ? null : 33 }));
    case "public_player_identities":
      return players.map((id) => ({ id, username: "Nick_" + id, avatar_url: null, social_links: {} }));
    case "user_levels":
      return [];
    case "user_equipped":
      if (query.get("cosmetics.active") !== "eq.true" || !query.get("user_id")?.startsWith("in.")) {
        requests.push("FORA_DA_PROJECAO");
        return [];
      }
      return [
        { user_id: "elegivel", slot: "frame", cosmetics: { slot: "frame", asset_ref: { kind: "tracado" } } },
        { user_id: "elegivel", slot: "badge", cosmetics: { slot: "badge", asset_ref: { icon: "DADO_NAO_RENDERIZADO" } } },
        { user_id: "escudeiro", slot: "ring", cosmetics: { slot: "ring", asset_ref: { kind: "effect", effect: "ember" } } },
      ];
  }
}

// É deliberado verificar também o verbo: a única RPC é de leitura (migration 098).
async function respond(url: string | URL | Request, init?: RequestInit): Promise<Response> {
  const request = new URL(String(url));
  const table = request.pathname.replace("/rest/v1/", "");
  const select = request.searchParams.get("select") ?? "";
  const method = init?.method ?? "GET";
  requests.push(method + " " + table + " " + select);
  if (table === "rpc/wall_of_shame") {
    if (fail) return Response.json({ message: "Mural indisponível" }, { status: 403 });
  } else if (method !== "GET" || !columns[table]?.includes(select)) {
    requests.push("FORA_DA_PROJECAO");
    return Response.json({ message: "leitura não autorizada" }, { status: 400 });
  }
  if (table === "player_season_mmr" && request.searchParams.get("season_id") !== "eq.7") {
    requests.push("FORA_DA_TEMPORADA");
  }
  return Response.json(data(table, request.searchParams));
}

async function render(viewer: string, q = "") {
  const client = createSupabase("https://teste.invalid", "chave-de-teste", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: respond, headers: { Authorization: "Bearer " + viewer } },
  });
  h.client.mockResolvedValue(client);
  return renderToStaticMarkup(await RankingPage({ searchParams: Promise.resolve({ q }) }));
}

describe("ranking público", () => {
  beforeEach(() => {
    h.client.mockReset();
    requests.length = 0;
    season = true;
    fail = false;
  });

  it("exibe a mesma tabela a visitante e conta sem Steam e só lê campos públicos", async () => {
    const html = await render("visitante");
    const projection = requests.splice(0);
    expect(await render("discord-sem-steam")).toBe(html);
    expect(requests).toEqual(projection);
    expect(requests.join("|")).not.toMatch(/FORA_DA|insert|update|invite|checkout|queue|matches/);
    expect(html).toContain("Nick_elegivel");
    expect(html).toContain("3500");
    expect(html).toContain('href="/mmr"');
    expect(html).not.toMatch(/banido|sem-medalha|sem-steam|CONVITE|DADO_EXCLUIDO/);
  });

  it("resolve os visuais do pódio e da busca em uma única consulta por render", async () => {
    const podium = await render("visitante");
    expect(podium).toContain('data-avatar="Nick_elegivel" data-size="56" data-frame="tracado"');
    expect(podium).toContain('data-avatar="Nick_escudeiro" data-size="56" data-ring="ember"');
    expect(requests.filter((line) => line.startsWith("GET user_equipped "))).toHaveLength(1);
    requests.length = 0;
    const search = await render("conta", "elegivel");
    expect(search).toContain('data-avatar="Nick_elegivel" data-size="40" data-frame="tracado"');
    expect(search).toContain('data-avatar="Nick_escudeiro" data-size="40" data-ring="ember"');
    expect(search).toContain('data-avatar="Nick_escudeiro-sem-item" data-size="40"></span>');
    expect(search).not.toContain("DADO_NAO_RENDERIZADO");
    expect(requests.filter((line) => line.startsWith("GET user_equipped "))).toHaveLength(1);
    expect(requests.join("|")).not.toMatch(/FORA_DA|cookies|user_cosmetics|service_role/);
  });

  it("o guia continua disponível sem temporada e não consulta a pontuação", async () => {
    season = false;
    const html = await render("visitante");
    expect(html).toContain("Sem temporada ativa");
    expect(html).toContain('href="/mmr"');
    expect(html).toContain('href="/partidas"');
    expect(requests.join("|")).not.toContain("player_season_mmr");
  });

  it("não divulga elenco se a consulta de banimentos falhar", async () => {
    fail = true;
    const html = await render("visitante");
    expect(html).toContain("Ranking indisponível");
    expect(html).not.toContain("Nick_");
    expect(html).toContain('href="/mmr"');
  });
});
