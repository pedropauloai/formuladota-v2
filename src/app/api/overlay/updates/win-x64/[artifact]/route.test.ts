import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, HEAD } from "./route";

const m = vi.hoisted(() => ({
  active: vi.fn(), find: vi.fn(), limit: vi.fn(), tokenLimit: vi.fn(),
  head: vi.fn(), get: vi.fn(), env: {} as Record<string, unknown>,
}));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env: m.env }) }));
vi.mock("@/lib/battlepass/server", () => ({ hasActiveBattlepass: m.active }));
vi.mock("@/lib/loja/rate-limit", () => ({ allowRequest: m.tokenLimit }));
vi.mock("@/lib/overlay/device-store", () => ({ findSession: m.find, licenseLimit: m.limit }));

const installer = "FORMULADOTA-Overlay-Setup-0.3.0.exe";
const bytes = "Mock signed installer bytes";
const sha = createHash("sha512").update(bytes).digest("base64");
const token = "a".repeat(43);
function request(artifact: string, options: { token?: string | null; range?: string; head?: boolean } = {}) {
  const headers = new Headers();
  if (options.token !== null) headers.set("Authorization", `Bearer ${options.token ?? token}`);
  if (options.range) headers.set("Range", options.range);
  return (options.head ? HEAD : GET)(new Request("https://www.formuladota.com.br", { headers }), {
    params: Promise.resolve({ artifact }),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  m.env.OVERLAY_WINDOWS_UPDATE_RELEASE = "0.3.0:" + sha;
  m.env.OVERLAY_R2 = { head: m.head, get: m.get };
  m.active.mockResolvedValue(true);
  m.find.mockResolvedValue("test-user");
  m.limit.mockReturnValue(true);
  m.tokenLimit.mockReturnValue(true);
  m.head.mockResolvedValue({ size: bytes.length, etag: "immutable-id" });
  m.get.mockResolvedValue({ body: bytes });
});

describe("private NSIS updates", () => {
  it("gates each artifact on a live device and a currently active subscription", async () => {
    expect((await request("latest.yml", { token: null })).status).toBe(401);
    expect((await request(installer, { token: "bad" })).status).toBe(401);
    m.find.mockResolvedValueOnce(null);
    expect((await request(installer)).status).toBe(401);
    m.active.mockResolvedValue(false);
    expect((await request(installer + ".blockmap")).status).toBe(403);
    expect((await request(installer, { head: true })).status).toBe(403);
    expect(m.head).not.toHaveBeenCalled();
    expect(m.get).not.toHaveBeenCalled();
  });

  it("generates private same-origin metadata pinned to the approved signed artifact", async () => {
    const response = await request("latest.yml");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Vary")).toBe("Authorization");
    const yaml = await response.text();
    expect(yaml).toContain("url: " + installer);
    expect(yaml).toContain("sha512: " + sha);
    expect(yaml).toContain("size: " + bytes.length);
    expect(yaml).not.toContain("https://");
    expect(m.head.mock.calls[0]?.[0]).toMatch(/^updates\/win-x64\/0\.3\.0\/[A-Za-z0-9_-]+\/FORMULADOTA/);
    expect(m.get).not.toHaveBeenCalled();
  });

  it("returns the application release signature without exposing it to an unauthorized device", async () => {
    const signature = Buffer.alloc(64).toString("base64");
    m.env.OVERLAY_WINDOWS_UPDATE_RELEASE = "0.3.0:" + sha + ":" + signature;
    expect((await request("latest.yml", { token: null })).status).toBe(401);
    const response = await request("latest.yml");
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("releaseSignature: " + signature);
    m.env.OVERLAY_WINDOWS_UPDATE_RELEASE = "0.3.0:" + sha + ":" + signature + ":extra";
    expect((await request("latest.yml")).status).toBe(404);
  });

  it("does not serve arbitrary filenames or versions, redirects or unset release", async () => {
    for (const path of [".env", "../" + installer, "FORMULADOTA-Overlay-Setup-0.2.1.exe", "https://other.test/x", "latest.yml.blockmap"]) {
      expect((await request(path)).status).toBe(404);
    }
    for (const setting of [undefined, "0.3.0:invalid", "0.3.0:" + sha + "\n", "0.3.0-rc.1:" + sha]) {
      m.env.OVERLAY_WINDOWS_UPDATE_RELEASE = setting;
      expect((await request("latest.yml")).status).toBe(404);
    }
    expect(m.head).not.toHaveBeenCalled();
  });

  it("streams a complete file with authenticated HEAD and content length", async () => {
    const response = await request(installer);
    expect(await response.text()).toBe(bytes);
    expect(response.headers.get("Content-Length")).toBe(String(bytes.length));
    expect(m.get.mock.calls[0]?.[1]).toEqual({ onlyIf: { etagMatches: "immutable-id" } });
    m.get.mockClear();
    expect(await (await request(installer, { head: true })).text()).toBe("");
    expect(m.get).not.toHaveBeenCalled();
  });

  it("supports bounded/suffix ranges and rejects malformed or multipart queries", async () => {
    m.get.mockResolvedValueOnce({ body: bytes.slice(0, 2) });
    const response = await request(installer, { range: "bytes=0-1" });
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe(`bytes 0-1/${bytes.length}`);
    expect(await response.text()).toBe(bytes.slice(0, 2));
    expect(m.get.mock.calls[0]?.[1]?.range).toEqual({ offset: 0, length: 2 });
    expect((await request(installer, { range: "bytes=-2", head: true })).headers.get("Content-Range"))
      .toBe(`bytes ${bytes.length - 2}-${bytes.length - 1}/${bytes.length}`);
    for (const range of ["bytes=8-4", "bytes=0-1,3-4", "bytes=-", "bytes=50-", "none", "bytes=9007199254740999-"]) {
      const invalid = await request(installer, { range });
      expect(invalid.status).toBe(416);
      expect(invalid.headers.get("Content-Range")).toBe("bytes */" + bytes.length);
    }
  });

  it("fails closed on missing/replaced package or database error and denies excessive requests", async () => {
    m.head.mockResolvedValueOnce(null);
    expect((await request(installer + ".blockmap")).status).toBe(404);
    m.head.mockResolvedValueOnce(null);
    expect((await request("latest.yml")).status).toBe(503);
    m.get.mockResolvedValueOnce({ etag: "replaced" });
    expect((await request(installer)).status).toBe(503);
    m.find.mockRejectedValueOnce(new Error("database private info"));
    const unavailable = await request(installer);
    expect(unavailable.status).toBe(503);
    expect(await unavailable.text()).toBe("");
    m.tokenLimit.mockReturnValue(false);
    const limited = await request("latest.yml");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("60");
  });
});