import { createElement as h } from "react";
import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TabProgresso } from "./tab-progresso";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string, params?: { tier?: string }) => params?.tier ?? key }));
vi.mock("next-intl/server", () => ({ getLocale: () => "pt", getTranslations: () => (key: string) => key }));
vi.mock("@/lib/progresso/server", () => ({
  lerMeuProgresso: () => null, lerMeuExtrato: () => [], lerRecompensasDeNivel: () => new Map(),
}));
vi.mock("@/components/v2", () => ({ Panel: "section" }));
const mock = vi.hoisted(() => ({ equipado: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/queries/cosmetics", () => ({ getEquippedForUser: mock.equipado }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ from: mock.from }) }));

const cosmetics = { frame: { kind: "solid", color: "brand" }, ring: { kind: "effect", effect: "ember" } } as const;

describe("identidade no Progresso", () => {
  it("usa os itens já resolvidos pelo perfil", async () => {
    const html = await new Response(await renderToReadableStream(h(TabProgresso, {
      userId: "dono", isOwn: true, persona: "Vigia", avatar: null, cosmetics,
    }))).text();
    expect(html).toContain('data-aro="forja"');
    expect(html).toContain('data-anel-acabamento="ember"');
    expect(mock.equipado).not.toHaveBeenCalled();
  });
  it("em /progresso usa o equipamento do mesmo dono que consulta para o nome", async () => {
    mock.equipado.mockResolvedValue(cosmetics);
    mock.from.mockImplementation(() => ({
      select: () => ({ eq: () => ({ maybeSingle: () => ({ data: { username: "Fagulha" } }) }) }),
    }));
    const html = await new Response(await renderToReadableStream(h(TabProgresso, {
      userId: "dono", isOwn: true,
    }))).text();
    expect(html).toContain("Fagulha");
    expect(html).toContain('data-aro="forja"');
    expect(mock.equipado).toHaveBeenCalledWith(expect.anything(), "dono");
  });
  it("uma aura de faixa diferente não altera o título do nível verdadeiro", async () => {
    const html = await new Response(await renderToReadableStream(h(XpAvatarRing, {
      alt: "Vigia", fallback: "VG", level: 2, pct: .5, ringVariant: { kind: "tier", tier: "mistico" },
    }))).text();
    expect(html).toContain('title="Novato"');
  });
});
