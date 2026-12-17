import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(), cache: (fn: unknown) => fn }));
const { preview } = vi.hoisted(() => ({ preview: vi.fn() }));
vi.mock("@/lib/auth/preview-mode", () => ({ getPreviewModeActive: preview }));

import { adminCosmeticSlot, decodeAdminCosmeticPicks, getAdminCollectionOwner } from "./cosmetics-collection";

const owner = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";

function database(isAdmin: boolean, error?: Error) {
  const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { is_admin: isAdmin }, error }) }) }) }));
  return { from } as unknown as Parameters<typeof getAdminCollectionOwner>[0];
}

afterEach(() => { vi.unstubAllEnvs(); preview.mockReset(); });

describe("Colecao de teste do dono", () => {
  it("filters invalid picks, rejects other account cookies and keeps distinct slots", () => {
    const raw = JSON.stringify({ owner, picks: { frame: "admin:frame-aco", badge: "garbage", name_effect: "admin:plate-sol", entry: "admin:entry-sol", fake: "admin:frame:cobre" } });
    expect(decodeAdminCosmeticPicks(raw, other)).toEqual({});
    expect(decodeAdminCosmeticPicks(raw, owner)).toEqual({frame:"admin:frame-aco",name_effect:"admin:plate-sol"});
    expect(decodeAdminCosmeticPicks("[]", owner)).toEqual({});
    expect(adminCosmeticSlot({slot:"name_effect", assetRef:{kind:"admin-entry"}})).toBe("entry");
  });

  it("restores legacy entry-only picks and never overwrites a chosen plate", () => {
    const legacy = (picks: Record<string, string>) => decodeAdminCosmeticPicks(JSON.stringify({owner, picks}), owner);
    expect(legacy({entry: "admin:entry-convergencia", frame: "admin:frame-aco"}))
      .toEqual({name_effect: "admin:plate-convergencia", frame: "admin:frame-aco"});
    expect(legacy({entry: "admin:entry-sol", name_effect: "admin:plate-mare"}))
      .toEqual({name_effect: "admin:plate-mare"});
    expect(legacy({entry: "admin:entry-fake"})).toEqual({});
  });

  it("rejects another admin and refuses when owner was not configured", async () => {
    const db = database(true);
    vi.stubEnv("ADMIN_COSMETICS_OWNER_ID", "");
    expect(await getAdminCollectionOwner(db, owner)).toBeNull();
    vi.stubEnv("ADMIN_COSMETICS_OWNER_ID", owner);
    expect(await getAdminCollectionOwner(db, other)).toBeNull();
    expect(db.from).not.toHaveBeenCalled();
  });

  it("rejects a revoked account, preview impersonation and read errors", async () => {
    vi.stubEnv("ADMIN_COSMETICS_OWNER_ID", owner);
    preview.mockResolvedValue(true);
    expect(await getAdminCollectionOwner(database(true), owner)).toBeNull();
    preview.mockResolvedValue(false);
    expect(await getAdminCollectionOwner(database(false), owner)).toBeNull();
    expect(await getAdminCollectionOwner(database(true, new Error("db")), owner)).toBeNull();
    expect(await getAdminCollectionOwner(database(true), owner)).toBe(owner);
  });
});
