import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashCode, isActivationOrigin, newToken, newUserCode, readBearer, readToken, readUserCode } from "./device-license";

vi.mock("@/lib/supabase/service", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/battlepass/server", () => ({ hasActiveBattlepass: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/loja/rate-limit", () => ({ allowRequest: vi.fn(() => true), clientIp: () => "test" }));

import { hasActiveBattlepass } from "@/lib/battlepass/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getCurrentUser } from "@/lib/supabase/server";
import { POST as check } from "@/app/api/overlay/license/check/route";
import { POST as poll } from "@/app/api/overlay/license/poll/route";
import { POST as start } from "@/app/api/overlay/license/start/route";
import { POST as approve } from "@/app/api/overlay/license/approve/route";

const url = "https://www.formuladota.com.br";
const device = newToken();
const bearer = newToken();
const rpc = vi.fn();
const maybeSingle = vi.fn();
const table = { insert:vi.fn(), delete:vi.fn() };
const chain = { select: vi.fn(), eq: vi.fn(), gt: vi.fn(), maybeSingle };
const from = vi.fn((name: string) => name === "overlay_device_codes" ? table : chain);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(createServiceClient).mockReturnValue({ from, rpc } as unknown as ReturnType<typeof createServiceClient>);
  vi.mocked(getCurrentUser).mockResolvedValue({ id: "mock-user" } as Awaited<ReturnType<typeof getCurrentUser>>);
  chain.select.mockReturnValue(chain);
  chain.eq.mockReturnValue(chain);
  chain.gt.mockReturnValue(chain);
  table.delete.mockReturnValue({ lt: vi.fn().mockResolvedValue({ error: null }) });
  table.insert.mockResolvedValue({ error: null });
  maybeSingle.mockResolvedValue({ data: { user_id: "mock-user" }, error: null });
  vi.mocked(hasActiveBattlepass).mockResolvedValue(true);
});

const req = (path: string, init: RequestInit = {}) => new Request(url + "/api/overlay/license/" + path, { method: "POST", ...init });
const form = (origin = url, confirm = true) => req("approve", {
  headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({codigo:"ABCDE-FGHJK", ...(confirm ? { confirmar: "sim" } : {})}),
});

describe("overlay device authorization", () => {
  it("validates and domain-separates generated credentials", () => {
    expect(readToken(device)).toBe(device);
    expect(readToken(device + "x")).toBeNull();
    expect(readBearer("Bearer " + bearer)).toBe(bearer);
    expect(readUserCode("abcde-fghjk")).toBe("ABCDEFGHJK");
    expect(readUserCode("abcde-fghi0")).toBeNull();
    expect(readUserCode(newUserCode())).not.toBeNull();
    expect(hashCode("device", device)).not.toBe(hashCode("bearer", device));
    expect(isActivationOrigin(null, url)).toBe(false);
    expect(isActivationOrigin("https://other.tld", url)).toBe(false);
  });

  it("starts with the agreed contract and persists only hashes", async () => {
    const response = await start(req("start"));
    const data = await response.json();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(data).toMatchObject({verificationUrl: url + "/overlay/ativar", expiresIn: 600, pollInterval: 5});
    expect(readUserCode(data.userCode)).not.toBeNull();
    expect(table.insert).toHaveBeenCalledWith(expect.objectContaining({
      device_hash: hashCode("device", data.deviceCode),
      code_hash: hashCode("user", readUserCode(data.userCode)!),
    }));
  });

  it("only returns a bearer on approved redemption", async () => {
    for (const value of ["pending", "expired", "approved"]) {
      rpc.mockResolvedValue({ data: value, error: null });
      const data = await (await poll(req("poll", {body: JSON.stringify({deviceCode:device})}))).json();
      expect(data.status).toBe(value);
      if (value === "approved") {
        expect(readToken(data.token)).not.toBeNull();
        expect(rpc).toHaveBeenLastCalledWith("overlay_device_redeem", {
          p_device_hash:hashCode("device",device), p_token_hash:hashCode("bearer",data.token),
        });
      } else expect(data.token).toBeUndefined();
    }
  });

  it("won't redeem an oversized poll body", async () => {
    const response = await poll(req("poll", {body: JSON.stringify({deviceCode:device,fill:"x".repeat(550)})}));
    expect(await response.json()).toEqual({status:"expired"});
    expect(rpc).not.toHaveBeenCalled();
  });

  it("requires same-origin authenticated, explicit subscriber approval", async () => {
    expect((await approve(form("https://attacker.example"))).status).toBe(403);
    expect((await approve(form(url, false))).headers.get("location")).toContain("estado=codigo");
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null as unknown as Awaited<ReturnType<typeof getCurrentUser>>);
    expect((await approve(form())).headers.get("location")).toContain("/login?next=");
    vi.mocked(hasActiveBattlepass).mockResolvedValueOnce(false);
    expect((await approve(form())).headers.get("location")).toContain("estado=assinatura");
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValue({data:true,error:null});
    expect((await approve(form())).headers.get("location")).toContain("estado=pronto");
    expect(rpc).toHaveBeenCalledWith("overlay_device_approve", {
      p_code_hash: hashCode("user","ABCDEFGHJK"), p_user_id:"mock-user",
    });
  });

  it("rejects null and cross-site browser origins before account lookup", async () => {
    for (const origin of ["null", "https://formuladota.com.br", "https://www.formuladota.com.br.attacker.example"]) {
      const response = await approve(form(origin));
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: "origem_invalida" });
    }
    const wrongSite = form();
    wrongSite.headers.set("Sec-Fetch-Site", "same-site");
    expect((await approve(wrongSite)).status).toBe(403);
    expect((await approve(req("approve"))).status).toBe(403);
    expect(getCurrentUser).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("accepts the public browser origin across an edge URL rewrite without trusting forwarded headers", async () => {
    const edgeForm = (origin: string) => new Request("https://internal.worker/api/overlay/license/approve", {
      method: "POST",
      headers: {
        Origin: origin,
        "Sec-Fetch-Site": "same-origin",
        "X-Forwarded-Host": "other.example",
        "X-Forwarded-Proto": "https",
      },
      body: new URLSearchParams({ codigo: "ABCDE-FGHJK", confirmar: "sim" }),
    });
    expect((await approve(edgeForm("https://other.example"))).status).toBe(403);
    rpc.mockResolvedValue({ data: true, error: null });
    const ok = await approve(edgeForm(url));
    expect(ok.status).toBe(303);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    expect(ok.headers.get("location")).toBe(url + "/overlay?estado=pronto#ativar");
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null);
    const login = await approve(edgeForm(url));
    expect(login.status).toBe(303);
    expect(login.headers.get("cache-control")).toBe("no-store");
    expect(login.headers.get("location")).toBe(url + "/login?next=%2Foverlay%23ativar");
  });

  it("allows exact loopback origins only in an explicitly local runtime", () => {
    const local = "http://127.0.0.1:3333";
    expect(isActivationOrigin(local, local, "same-origin")).toBe(false);
    expect(isActivationOrigin(local, local, "same-origin", true)).toBe(true);
    expect(isActivationOrigin(local, "http://127.0.0.1:4444", "same-origin", true)).toBe(false);
  });

  it("checks subscription live and fails closed on invalid, cancelled or unavailable", async () => {
    const authenticated = () => req("check", {headers:{Authorization:"Bearer " + bearer}});
    expect((await check(req("check"))).status).toBe(401);
    maybeSingle.mockResolvedValueOnce({data:null,error:null});
    expect((await check(authenticated())).status).toBe(401);
    vi.mocked(hasActiveBattlepass).mockResolvedValueOnce(false);
    expect((await check(authenticated())).status).toBe(403);
    vi.mocked(hasActiveBattlepass).mockRejectedValueOnce(new Error("offline"));
    expect((await check(authenticated())).status).toBe(503);
    const response = await check(authenticated());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({active:true});
    expect(chain.eq).toHaveBeenCalledWith("token_hash",hashCode("bearer",bearer));
  });
});
