import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PublicMiniProfile } from "@/actions/public-profile";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { MiniProfilePanel } from "@/components/client-shell/mini-profile-panel";
import { PublicMiniProfileContent } from "./user-hover-card";
import { CosmeticPreview } from "@/components/cosmetics/cosmetic-card";
import { FRAME_MODELS, asFrameAsset, miniProfileThemeCss } from "@/lib/cosmetics";

vi.mock("@/actions/admin-collection", () => ({ toggleAdminCosmetic: vi.fn() }));
vi.mock("@/actions/cosmetics", () => ({}));

vi.mock("@/lib/supabase/client", () => ({}));
vi.mock("@/lib/auth/sidebar-preference", () => ({}));
vi.mock("@/actions/party", () => ({}));
vi.mock("@/actions/public-profile", () => ({}));
vi.mock("@/app/login/actions", () => ({ signInWithDiscord: "/" }));
vi.mock("@/components/profile/friends-list", () => ({ FriendsList: () => null }));
vi.mock("@/components/party/party-frame", () => ({ PartyFrame: () => null }));
vi.mock("./person-menu", () => ({}));
vi.mock("@/components/v2", () => ({ plate: () => "" }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string, params?: { tier: string }) => params?.tier ?? key }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...attrs }: { href: string; children: ReactNode }) => h("a", { href, ...attrs }, children),
}));

const visual = {
  frame: { kind: "solid", color: "gold" }, ring: { kind: "effect", effect: "ember" },
  badge: { icon: "GraduationCap", color: "bronze" }, profileTheme: 'url("/dota/backgrounds/bg-10.jpg")',
} as const;
const jogador: PublicMiniProfile = {
  userId: "dono", name: "Vigia", avatar: null, level: 14, xpPct: 0.25, cosmetics: visual,
  steamId64: null, mmr: null, rankTier: null, leaderboardRank: null, careerWins: null, careerLosses: null,
  statusMessage: null, lastSeenAt: null, favoriteHeroes: [], friendStatus: "none", seasonMvps: 0,
  seasonMatches: 0, predominantPos: null, socialLinks: {}, seasonPosition: null,
};

const painel = {
  isVisitor: false, persona: "Vigia", avatar: null, tag: "VGA", isAdmin: false, level: 14, xpPct: 0.25,
  valveMedal: null, initialExpanded: true, currentUserId: "dono", initialFriends: [],
  ...visual, ringVariant: visual.ring,
};

describe("miniperfil equipado", () => {
  it.each([32, 48])("não move a barra nem o avatar ao trocar de moldura (%d px)", (size) => {
    const avatar = { alt: "Vigia", fallback: "VG", level: 14, pct: .25, size };
    const com = render(h(XpAvatarRing, { ...avatar, frame: visual.frame }));
    const sem = render(h(XpAvatarRing, { ...avatar, frame: { kind: "none" } }));
    expect(com).toContain('data-aro="dourada"');
    expect(sem).not.toMatch(/data-aro|data-avatar-cosmetico/);
    for (const html of [com, sem]) {
      expect(html).toContain(`width:${size + 12}px;height:${size + 12}px`);
      expect(html).toContain('stroke-dashoffset="0.75"');
    }
  });

  it("mostra o mesmo equipamento no cartão do mouse e no painel do dono, sem trocar a barra de XP", () => {
    const publico = render(h(PublicMiniProfileContent, { data: jogador, online: true }));
    const proprio = render(h(MiniProfilePanel, painel));
    for (const html of [publico, proprio]) {
      expect(html).toContain('data-aro="dourada"');
      expect(html).toContain('data-anel-acabamento="ember"');
      expect(html).toContain('data-selo-colecao="doutrinado"');
      expect(html).toContain("bg-10-thumb.jpg");
      expect(html).toContain('stroke-dashoffset="0.75"');
      expect(html).not.toMatch(/<canvas|bg-10\.jpg|data-aro-movimento="loop"/);
    }
    expect(proprio.match(/data-aro="dourada"/g)).toHaveLength(2);
    expect(proprio).toContain('href="/me"');
    expect(publico).toContain('aria-label="online"');
  });

  it("mantém o painel recolhido leve; visitante nunca herda os itens", () => {
    const fechado = render(h(MiniProfilePanel, { ...painel, initialExpanded: false }));
    expect(fechado.match(/data-aro="dourada"/g)).toHaveLength(1);
    expect(fechado).not.toContain("bg-10-thumb");
    const visitante = render(h(MiniProfilePanel, { ...painel, isVisitor: true, currentUserId: null }));
    expect(visitante).not.toMatch(/data-aro|data-anel-acabamento|data-selo-colecao|bg-10/);
  });

  it("não empresta itens de outro jogador na ausência de equipamento", () => {
    const cosmetics = { ring: null, frame: null, badge: null, profileTheme: null };
    const html = render(h(PublicMiniProfileContent, { data: { ...jogador, cosmetics, userId: "outro" } }));
    expect(html).not.toMatch(/data-aro|data-selo-colecao|data-anel-acabamento|background-image/);
    expect(html).toContain('stroke-dashoffset="0.75"');
  });

  it.each(FRAME_MODELS)("o modelo %s acompanha o dono na coleção, painel e cartão público", (model) => {
    const assetRef = { kind: "aro", model };
    const frame = asFrameAsset(assetRef);
    expect(frame).toEqual(assetRef);
    const cosmetics = { ...visual, frame };
    const vitrine = render(h(CosmeticPreview, { item: { slot: "frame", name: model, assetRef }, level: 14 }));
    const publico = render(h(PublicMiniProfileContent, { data: { ...jogador, cosmetics } }));
    const proprio = render(h(MiniProfilePanel, { ...painel, frame }));
    for (const html of [vitrine, proprio, publico]) {
      expect(html).toContain(`data-aro="${model}"`);
      expect(html).toContain('data-aro-movimento="uma-volta"');
      expect(html).toContain("data-tracado-faisca");
      expect(html).not.toMatch(/data-aro-movimento="loop"|<canvas/);
    }
    for (const html of [proprio, publico]) {
      expect(html).toContain('stroke-dashoffset="0.75"');
      expect(html).toContain('data-anel-acabamento="ember"');
      expect(html).toContain('data-selo-colecao="doutrinado"');
    }
    const lista = render(h(XpAvatarRing, { alt: "Teste", fallback: "LX", size: 24, level: 14, pct: .25, frame }));
    expect(lista).toContain(`data-aro="${model}"`);
    expect(lista).not.toMatch(/data-aro-movimento|data-tracado-faisca/);
  });

  it.each([null, "", {}, ["aco"], "mistica", "forja", "dourada", "inexistente"])(
    "não aceita valor inválido ou peça de mérito no formato novo: %j",
    (model) => expect(asFrameAsset({ kind: "aro", model })).toEqual({ kind: "none" })
  );

  it.each(["vigilia-do-rio", "estandarte-da-forja", "orrerio-do-eclipse", "portal-das-mares", "bosque-do-ocaso"])(
    "mostra só a arte vetorial instalada de %s nos dois miniperfis", (id) => {
      const path = `/cosmeticos/fundos/${id}.svg`;
      const profileTheme = miniProfileThemeCss(`url("${path}")`);
      expect(profileTheme).toBe(`url("${path}")`);
      const publico = render(h(PublicMiniProfileContent, { data: { ...jogador, cosmetics: { ...visual, profileTheme } } }));
      const proprio = render(h(MiniProfilePanel, { ...painel, profileTheme }));
      for (const html of [proprio, publico]) {
        expect(html).toContain(path);
        expect(html).not.toContain("bg-10");
      }
      expect(miniProfileThemeCss(`url("${path}?v=2")`)).toBeNull();
      expect(miniProfileThemeCss(`url("${path}"),url("/segunda.svg")`)).toBeNull();
    }
  );

  it.each([null, 'url("/dota/backgrounds/bg-11.jpg")', 'url("//externo.invalid/x.jpg")', 'url("/antigo.jpg")', 'url("/dota/backgrounds/bg-01.jpg"), url("/segunda.jpg")'])(
    "dispensa capa desconhecida (%s)", (css) => expect(miniProfileThemeCss(css)).toBeNull()
  );
});
