import { createElement as h, type ReactNode } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PublicMiniProfile } from "@/actions/public-profile";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { OwnCosmeticPreviewProvider } from "./own-cosmetic-preview";
import { FriendRow } from "./friend-row";
import { MiniProfilePanel } from "@/components/client-shell/mini-profile-panel";
import { PublicMiniProfileContent } from "./user-hover-card";
import { CosmeticPreview } from "@/components/cosmetics/cosmetic-card";
import { FRAME_MODELS, asFrameAsset, miniProfileThemeCss } from "@/lib/cosmetics";

vi.mock("@/actions/admin-collection", () => ({ toggleAdminCosmetic: vi.fn() }));
vi.mock("@/actions/cosmetics", () => ({}));

vi.mock("@/lib/supabase/client", () => ({}));
vi.mock("@/lib/auth/sidebar-preference", () => ({}));
vi.mock("@/actions/party", () => ({}));
vi.mock("@/actions/friends", () => ({}));
vi.mock("@/actions/lobby-invites", () => ({}));
vi.mock("./user-hover-card", async (original) => ({ ...await original<typeof import("./user-hover-card")>(), UserHoverCard: ({children}: {children: ReactNode}) => children }));
vi.mock("@/actions/public-profile", () => ({}));
vi.mock("@/app/login/actions", () => ({ signInWithDiscord: "/" }));
vi.mock("@/components/profile/friends-list", () => ({ FriendsList: () => null }));
vi.mock("@/components/party/party-frame", () => ({ PartyFrame: () => null }));
vi.mock("./person-menu", () => ({}));
vi.mock("@/components/v2", () => ({ plate: () => "" }));
vi.mock("next-intl", () => ({ useLocale: () => "pt", useTranslations: () => (key: string, params?: { tier: string }) => params?.tier ?? key }));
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
      expect(html).not.toMatch(/<canvas|bg-10\.jpg|data-aro-movimento/);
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

  it("anima a moldura legada só nos miniperfis abertos, sem hover ou foco adicional", () => {
    const frame = { kind: "animated", color: "brand" } as const;
    const publico = render(h(PublicMiniProfileContent, { data: { ...jogador, cosmetics: { ...visual, frame } } }));
    const aberto = render(h(MiniProfilePanel, { ...painel, frame }));
    const fechado = render(h(MiniProfilePanel, { ...painel, frame, initialExpanded: false }));
    for (const html of [publico, aberto]) {
      expect(html).toContain('data-aro="mistica"');
      expect(html.match(/data-aro-movimento="loop"/g)).toHaveLength(1);
    }
    expect(fechado).toContain('data-aro="mistica"');
    expect(fechado).not.toContain('data-aro-movimento');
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
    expect(vitrine).toContain('data-aro-movimento="loop"');
    for (const html of [vitrine, proprio, publico]) {
      expect(html).toContain(`data-aro="${model}"`);
      expect(html).toContain("data-tracado-faisca");
      expect(html).not.toContain("<canvas");
    }
    for (const html of [proprio, publico]) {
      expect(html.match(/data-aro-movimento="loop"/g)).toHaveLength(1);
      expect(html).not.toContain('data-aro-movimento="uma-volta"');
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


it("mostra os itens privados no próprio painel e hover, não em outro alvo", () => {
  const piece = (id: string, slot: "badge" | "name_effect", kind: string, modelo: string) => ({
    id, slug: id, name: id, slot, rarity: "comum" as const, sortOrder: 1,
    assetRef: { kind, modelo }, equipped: true, owned: true, adminTest: true as const,
    source: "merito" as const, requirement: {kind: "free" as const}, description: null,
  });
  const preview = { viewerId: "dono", cosmetics: { ...visual, smoke: null,
    frame: { kind: "aro" as const, model: "aco" as const }, adminIdentity: {
      seal: piece("Selo somente do dono", "badge", "admin-seal", "olho"),
      plate: piece("Placa", "name_effect", "admin-plate", "mare"),
    } } };
  const ownHover = h(PublicMiniProfileContent, {data: jogador});
  const otherHover = h(PublicMiniProfileContent, {data: {...jogador, userId: "outro"}});
  for (const child of [h(MiniProfilePanel, painel), ownHover]) {
    const html = render(h(OwnCosmeticPreviewProvider, {value: preview, children: child}));
    expect(html).toContain('data-placa-ativa="mare"');
    expect(html).toContain('data-entrada="mare"');
    expect(html).toContain('Selo somente do dono');
    expect(html).not.toContain('data-selo-colecao="doutrinado"');
  }
  const visibleToOwnerForDifferentTarget = render(h(OwnCosmeticPreviewProvider, {value: preview, children: otherHover}));
  const visibleToAnyone = render(ownHover);
  for (const html of [visibleToOwnerForDifferentTarget, visibleToAnyone]) {
    expect(html).not.toMatch(/Selo somente do dono|data-placa-ativa|data-entrada=/);
    expect(html).toContain('data-selo-colecao="doutrinado"');
    expect(html).toContain('data-aro="dourada"');
  }
});

it("mostra a moldura, o anel e o selo da pessoa na própria linha de amigos", () => {
  const friend = { friendshipId: "aceito", friendUserId: "outro", friendUsername: "Amigo",
    friendAvatarUrl: null, friendLevel: 8, friendXpPct: .2, friendLastSeenAt: null,
    friendStatusMessage: null, direction: "outgoing" as const, status: "accepted" as const, createdAt: "", context: null };
  const plain = render(h(FriendRow, {friend, presenceStatus: "offline"}));
  const row = render(h(FriendRow, {friend: {...friend, cosmetics: visual}, presenceStatus: "offline"}));
  expect(row).toContain('data-aro="dourada"');
  expect(row).toContain('data-anel-acabamento="ember"');
  expect(row).toContain('data-selo-colecao="doutrinado"');
  expect(row).not.toMatch(/<canvas|data-aro-movimento|background-image:\s*url/);
  expect(plain).not.toMatch(/data-aro|data-selo-colecao|data-anel-acabamento/);
});
