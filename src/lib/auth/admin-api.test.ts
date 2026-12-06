import { beforeEach, describe, expect, it, vi } from "vitest";

// Sessão, perfil e modo de prévia simulados: o teste confere quem a rota de admin deixa passar.
const h = vi.hoisted(() => ({ user: null as { id: string } | null, isAdmin: false, preview: false }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/preview-mode", () => ({ getPreviewModeActive: async () => h.preview }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.user } }) },
    from: () => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        single: async () => ({ data: { is_admin: h.isAdmin }, error: null }),
      };
      return builder;
    },
  }),
}));

import { requireAdminApi } from "./admin-api";

beforeEach(() => {
  h.user = { id: "admin-1" };
  h.isAdmin = true;
  h.preview = false;
});

describe("conferência de admin na rota de API", () => {
  it("admin logado passa e recebe o próprio id", async () => {
    await expect(requireAdminApi()).resolves.toEqual({ ok: true, userId: "admin-1" });
  });

  it("visitante sem login recebe 401", async () => {
    h.user = null;
    await expect(requireAdminApi()).resolves.toEqual({ ok: false, status: 401, error: "login" });
  });

  it("pessoa logada que não é admin recebe 403", async () => {
    h.isAdmin = false;
    await expect(requireAdminApi()).resolves.toEqual({ ok: false, status: 403, error: "admin" });
  });

  it("admin no modo de prévia também recebe 403", async () => {
    h.preview = true;
    await expect(requireAdminApi()).resolves.toEqual({ ok: false, status: 403, error: "admin" });
  });
});
