import { createClient as sdk } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { equipCosmetic, getProfileThemeOptions } from "@/actions/cosmetics";
import { getMyCollection } from "@/lib/queries/cosmetics";
import { lerCosmeticosATroca } from "@/lib/loja/shards/cosmeticos";

const db = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => db);
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const eu = randomUUID();
const outro = randomUUID();
const meus = randomUUID();
const arquivadaAlheia = randomUUID();
const conquista = randomUUID();
const vendida = randomUUID();
const requests: URL[] = [];
function simular(pessoa: string, pos = true) {
  const comum = { slot: "profile_theme", rarity: "raro", source: "merito", sort_order: 20,
    asset_ref: { kind:"image", image:"/dota/backgrounds/bg-02.jpg" }, active: true,
    requirement: { kind:"merito", minLevel:6 }, troca_shards: false };
  const linhas = [
    { ...comum, id: meus, slug:"meus", name:"Capa arquivada", active:false, requirement:{kind:"locked"} },
    { ...comum, id: arquivadaAlheia, slug:"alheia", name:"Rascunho alheio", active:false },
    { ...comum, id: conquista, slug:"conquista", name:"Conquista de nível" },
    { ...comum, id: vendida, slug:"vendida", name:"Troca antiga", troca_shards:true, sort_order:10 }
  ];
  const supabase = sdk("https://local.invalid", "teste", {
    auth: { persistSession:false, autoRefreshToken:false },
    global: {
      fetch: async (input) => {
        const u = new URL(String(input));
        requests.push(u);
        if (u.pathname.endsWith("/rpc/equip_cosmetic")) return Response.json(null);
        if (u.pathname.endsWith("/cosmetics")) {
          // Deliberadamente inclui a capa alheia para provar a defesa adicional do servidor.
          const id = u.searchParams.get("id");
          const rows = linhas.filter(p => (id === null || id === "eq."+p.id) &&
            (u.searchParams.get("active") !== "eq.true" || p.active));
          return Response.json(rows);
        }
        if (u.pathname.endsWith("/user_cosmetics")) {
          const id = u.searchParams.get("cosmetic_id");
          const user = u.searchParams.get("user_id");
          return Response.json(pos && (user === null || user === "eq."+pessoa) &&
            (id === null || id === "eq."+meus) ? [{cosmetic_id:meus}] : []);
        }
        if (u.pathname.endsWith("/user_equipped")) return Response.json([{cosmetic_id:meus}]);
        if (u.pathname.endsWith("/user_levels")) return Response.json([{total_xp_earned:72050}]);
        throw new Error("Leitura não esperada: " + u.pathname);
      }
    }
  });
  vi.spyOn(supabase.auth,"getUser").mockResolvedValue({
    data:{user:{id:pessoa,app_metadata:{},user_metadata:{},aud:"authenticated",created_at:"2026-12-01T00:00:00Z"}},
    error:null
  });
  db.createClient.mockResolvedValue(supabase);
}
beforeEach(() => { requests.length = 0; });

describe("catálogo nos pontos de entrada do site", () => {
  it("coleção e seletor exibem a capa inativa própria, nunca o rascunho alheio", async () => {
    simular(eu);
    const c = (await getMyCollection())?.slots.flatMap(s=>s.items);
    const p = await getProfileThemeOptions();
    for (const itens of [c,p]) {
      expect(itens?.map(i=>i.id).sort()).toEqual([meus,conquista,vendida].sort());
      expect(itens?.find(i=>i.id === meus)).toMatchObject({owned:true,equipped:true});
    }
  });

  it("dono pode equipar o item arquivado; alto nível sozinho não abre rascunho", async () => {
    simular(eu);
    expect(await equipCosmetic(meus)).toEqual({success:true});
    const contaEquipadas = () => requests.filter(r=>r.pathname.endsWith("/rpc/equip_cosmetic")).length;
    expect(contaEquipadas()).toBe(1);
    expect((await equipCosmetic(arquivadaAlheia)).success).toBe(false);
    simular(outro,false);
    expect((await equipCosmetic(meus)).success).toBe(false);
    expect(contaEquipadas()).toBe(1);
  });

  it("loja solicita só trocas permitidas e não inventa preço para conquistas", async () => {
    simular(eu);
    const { itens } = await lerCosmeticosATroca(eu);
    expect(itens).toMatchObject([{id:vendida,preco:2000}]);
    expect(itens.map(p=>p.id)).toEqual([vendida]);
    const req = requests.find(u=>u.pathname.endsWith("/cosmetics"));
    expect(req?.searchParams.get("active")).toBe("eq.true");
    expect(req?.searchParams.get("troca_shards")).toBe("eq.true");
  });
});
