import { describe, expect, it, vi } from "vitest";
import * as pt from "../../../../messages/pt.json";
import * as en from "../../../../messages/en.json";
import * as es from "../../../../messages/es.json";

const mock = vi.hoisted(() => ({
  translations: vi.fn(),
}));

vi.mock("next-intl/server", () => ({ getTranslations: () => mock.translations() }));
vi.mock("@/lib/dota/hero-meta/page-data", () => ({ currentPatchName: async () => "7.42a" }));
vi.mock("@/lib/dota/hero-meta/high-mmr-guide", () => ({ loadHighMmrGuide: vi.fn() }));
vi.mock("@/components/meta/hero/high-mmr-guide", () => ({ HighMmrGuide: () => null }));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: () => null }));
vi.mock("@/components/ui/empty-state", () => ({ EmptyState: () => null }));

import { generateMetadata } from "./page";

describe("prévia das fichas 7.000+ MMR", () => {
  it.each([
    ["pt-BR", pt.metaHero, "por função", "7.000+", /\bmedalha\b|\bconfrontos\b/i],
    ["en", en.metaHero, "by role", "7,000+", /\bmedal bracket\b|\bmatchups\b/i],
    ["es", es.metaHero, "por rol", "7.000 o más", /\bmedalla\b|\benfrentamientos\b/i],
  ] as const)("promete apenas o que a ficha oferece (%s)", async (_locale, messages, byRole, mmr, oldClaims) => {
    mock.translations.mockResolvedValue((key: "metaTitle" | "metaDescription", params: { hero: string; patch?: string }) =>
      messages[key].replace("{hero}", params.hero).replace("{patch}", params.patch ?? ""),
    );
    const metadata = await generateMetadata({ params: Promise.resolve({ heroi: "tinker" }), searchParams: Promise.resolve({ position: "2" }) });
    expect(metadata.title).toContain("Tinker");
    expect(metadata.description).toContain(byRole);
    expect(metadata.description).toContain(mmr);
    expect(metadata.description).not.toMatch(oldClaims);
    expect(metadata.openGraph?.description).toBe(metadata.description);
    expect(metadata.twitter?.description).toBe(metadata.description);
    expect(metadata.alternates?.canonical).toBe("/meta/tinker");
  });
});
