import { beforeEach, describe, expect, it, vi } from "vitest";

const { getUser, getOwner } = vi.hoisted(() => ({
  getUser: vi.fn(),
  getOwner: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
vi.mock("@/lib/admin/cosmetics-collection", () => ({ getAdminCollectionOwner: getOwner }));

import { GET } from "./route";
describe("arte privada do laboratório de cosméticos", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("não retorna bytes para visitante", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await GET();
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("");
    expect(getOwner).not.toHaveBeenCalled();
  });
  it("não retorna bytes para qualquer outra conta, inclusive um admin diferente", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "other" } } });
    getOwner.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("");
    expect(getOwner).toHaveBeenCalledWith(expect.anything(), "other");
  });
  it("serve a arte WebP sem permitir cache compartilhado só para o proprietário autorizado", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
    getOwner.mockResolvedValue("owner");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(new TextDecoder().decode((await res.arrayBuffer()).slice(8, 12))).toBe("WEBP");
  });
});
