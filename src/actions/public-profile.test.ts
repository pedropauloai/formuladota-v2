import { createClient as sdk } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPublicMiniProfile } from "./public-profile";

const db = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => db);

const dono = "10000000-0000-4000-8000-000000000001";
const perfil = { user_id: dono, name: "Vigia", level: 10, total_xp: 100 };
const item = (slot: string, asset_ref: unknown) => ({ slot, asset_ref });
const requests: URL[] = [];
const payloads: (BodyInit | null | undefined)[] = [];

function simular(equipado: unknown[], perfis = [perfil], falha = false) {
  const supabase = sdk("https://local.invalid", "teste", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input));
        requests.push(url);
        payloads.push(init?.body);
        if (url.pathname.endsWith("/rpc/get_public_mini_profile")) return Response.json(perfis);
        if (!url.pathname.endsWith("/rpc/visual_cosmetico_equipado") || falha) return Response.json({}, { status: 403 });
        return Response.json(equipado);
      },
    },
  });
  db.createClient.mockResolvedValue(supabase);
}

beforeEach(() => { requests.length = 0; payloads.length = 0; });

describe("equipamento do cartão público", () => {
  it("lê só o visual equipado do dono reconhecido pela RPC, sem expor o inventário", async () => {
    simular([
      item("frame", { kind: "solid", color: "gold" }),
      item("ring", { kind: "effect", effect: "ember" }),
      item("badge", { icon: "GraduationCap", color: "bronze" }),
      item("profile_theme", { kind: "image", image: "/dota/backgrounds/bg-03.jpg" }),
      item("smoke", { mid: "#000", hot: "#fff" }),
    ]);
    const p = await getPublicMiniProfile(dono);
    expect(p?.cosmetics).toEqual({
      frame: { kind: "solid", color: "gold" }, ring: { kind: "effect", effect: "ember" },
      badge: { icon: "GraduationCap", color: "bronze" }, profileTheme: 'url("/dota/backgrounds/bg-03-thumb.jpg")',
    });
    expect(requests.map((u) => u.pathname)).toEqual([
      "/rest/v1/rpc/get_public_mini_profile", "/rest/v1/rpc/visual_cosmetico_equipado",
    ]);
    expect(JSON.parse(String(payloads[1]))).toEqual({ p_user_id: dono });
  });

  it("não presume visual se a resposta pública duplicar um slot", async () => {
    const ouro = item("frame", { kind: "solid", color: "gold" });
    const anel = item("ring", { kind: "effect", effect: "ember" });
    simular([ouro, anel, anel]);
    const p = await getPublicMiniProfile(dono);
    expect(p?.cosmetics.frame).toEqual(ouro.asset_ref);
    expect(p?.cosmetics.ring).toBeNull();
  });

  it("sem acesso ao perfil não consulta o equipamento", async () => {
    simular([], []);
    expect(await getPublicMiniProfile(dono)).toBeNull();
    expect(requests).toHaveLength(1);
  });

  it.each([false, true])("sem equipamento ou leitura indisponível mantém o perfil limpo (%s)", async (falha) => {
    simular([], [perfil], falha);
    const p = await getPublicMiniProfile(dono);
    expect(p?.name).toBe("Vigia");
    expect(p?.cosmetics).toEqual({ frame: null, ring: null, badge: null, profileTheme: null });
  });

  it("não presume moldura em slot desconhecido nem expõe capa externa", async () => {
    simular([
      item("slot_teste", { kind: "solid", color: "gold" }),
      item("profile_theme", { kind: "image", image: "https://externo.invalid/dota/backgrounds/bg-01.jpg" }),
    ]);
    const p = await getPublicMiniProfile(dono);
    expect(p?.cosmetics).toEqual({ frame: null, ring: null, badge: null, profileTheme: null });
  });
});
