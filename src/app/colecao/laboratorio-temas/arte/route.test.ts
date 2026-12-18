import { beforeEach, describe, expect, it, vi } from "vitest";

const { getUser, getOwner } = vi.hoisted(() => ({
  getUser: vi.fn(),
  getOwner: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
vi.mock("@/lib/admin/cosmetics-collection", () => ({ getAdminCollectionOwner: getOwner }));

import { GET } from "./route";
const request = (query = "") => new Request(`https://example.test/colecao/laboratorio-temas/arte${query}`);
describe("arte privada do laboratório de cosméticos", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("não retorna bytes para visitante", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await GET(request());
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("");
    expect(getOwner).not.toHaveBeenCalled();
  });
  it.each(["", "?formato=mini"])("não retorna bytes para outra conta, inclusive admin: %s", async (query) => {
    getUser.mockResolvedValue({ data: { user: { id: "other" } } });
    getOwner.mockResolvedValue(null);
    const res = await GET(request(query));
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("");
    expect(getOwner).toHaveBeenCalledWith(expect.anything(), "other");
  });
  it("serve a arte WebP sem permitir cache compartilhado só para o proprietário autorizado", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
    getOwner.mockResolvedValue("owner");
    const res = await GET(request());
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const profile = new Uint8Array(await res.arrayBuffer());
    const miniRes = await GET(request("?formato=mini"));
    expect(miniRes.status).toBe(200);
    expect(miniRes.headers.get("cache-control")).toBe("private, no-store");
    const mini = new Uint8Array(await miniRes.arrayBuffer());
    expect(new TextDecoder().decode(profile.slice(8, 12))).toBe("WEBP");
    expect(new TextDecoder().decode(mini.slice(8, 12))).toBe("WEBP");
    expect(mini).not.toEqual(profile);
    const invalid = await GET(request("?formato=desconhecido"));
    expect(invalid.status).toBe(404);
    expect(await invalid.text()).toBe("");
  });
});
