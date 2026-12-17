import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { getPublicCompactCosmeticsByUserIds } from "./cosmetics";

vi.mock("server-only", () => ({}));

describe("visuais públicos na lista de amigos", () => {
  it("busca uma única vez e não cruza usuários nem carrega escolhas privadas", async () => {
    const urls: URL[] = [];
    const db = createClient("https://local.invalid", "tests", { auth: { persistSession: false }, global: {
      fetch: async (input) => {
        urls.push(new URL(String(input)));
        return Response.json([
          {user_id:"um", slot:"frame", cosmetics:{slot:"frame", asset_ref:{kind:"solid", color:"gold"}}},
          {user_id:"dois", slot:"ring", cosmetics:{slot:"ring", asset_ref:{kind:"effect", effect:"ember"}}},
          {user_id:"dois", slot:"badge", cosmetics:{slot:"profile_theme", asset_ref:{icon:"GraduationCap",color:"bronze"}}},
          {user_id:"intruso", slot:"frame", cosmetics:{slot:"frame", asset_ref:{kind:"solid", color:"gold"}}},
        ]);
      },
    }});
    expect((await getPublicCompactCosmeticsByUserIds(db, [])).size).toBe(0);
    const result = await getPublicCompactCosmeticsByUserIds(db, ["um", "dois", "dois"]);
    expect(result.get("um")).toEqual({frame:{kind:"solid",color:"gold"}, ring:null, badge:null});
    expect(result.get("dois")).toEqual({frame:null, ring:{kind:"effect",effect:"ember"}, badge:null});
    expect(result.has("intruso")).toBe(false);
    expect(urls.map(url => url.pathname)).toEqual(["/rest/v1/user_equipped"]);
    expect(urls[0]?.searchParams.get("user_id")).toBe("in.(um,dois)");
    expect(urls[0]?.searchParams.get("cosmetics.active")).toBe("eq.true");
  });
});
