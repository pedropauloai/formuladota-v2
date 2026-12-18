import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { rankHighMmrPatch } from "../../../src/lib/dota/meta/high-mmr-ranking";
import { HIGH_MMR_POSITIONS } from "../../../src/lib/dota/meta/high-mmr";

const patch = "7.42a";
const start = 1_795_507_200;
const end = start + 1_000;
let db: PGlite;
async function summary(lo = start, hi = end) {
  const out = await db.query<{ sample: object }>("select public.dota_meta_7000_summary($1,$2) sample", [lo,hi]);
  return { patch, ...out.rows[0]!.sample };
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role; create table public.dota_meta_cache(key text,data jsonb,refreshed_at timestamptz);");
  await db.exec(readFileSync("supabase/migrations/330_meta_7000_arquivo.sql","utf8"));
  // Same shape as the archive, entirely fictional. Boundary rows are real insertions.
  await db.query(`insert into public.dota_meta_7000_matches(match_id,start_epoch,lobby_mmr,picks,positions)
    select i::text, case when i=860 then $1::bigint-1 when i=861 then $2::bigint+1 else $1::bigint+i-1 end, 7451,
      (select jsonb_agg(jsonb_build_array((i+j)%50+1, (j<5)=(i%2=0)) order by j) from generate_series(0,9) j),
      case when i<=685 or i>859 then array[1,2,3,4,5,1,2,3,4,5]::smallint[] end
    from generate_series(1,861) i`,[start,end]);
},15_000);
afterAll(async () => { await db?.close(); });
describe("resumo SQL existente → classificação exclusiva do recorte 7k+",()=>{
  it("consome a resposta real sem misturar partidas sem função ou fora da janela",async()=>{
    const s=await summary();
    const all=rankHighMmrPatch(s,patch,"all");
    expect(all?.games).toBe(859);
    expect(all?.rows.reduce((a,b)=>a+b.picks,0)).toBe(8590);
    expect(all?.top).toHaveLength(5);
    for(const pos of HIGH_MMR_POSITIONS) {
      const r=rankHighMmrPatch(s,patch,pos);
      expect(r?.games).toBe(685);
      expect(r?.rows.reduce((a,b)=>a+b.picks,0)).toBe(1370);
      expect(r?.top).toHaveLength(5);
    }
    expect(rankHighMmrPatch(s,"7.42b",2)).toBeNull();
  });
  it("mostra um recorte vazio válido e não preenche com Imortal geral",async()=>{
    expect(rankHighMmrPatch(await summary(end+2,end+3),patch,1)?.top).toEqual([]);
  });
  it("ignora a função inconsistente sem descartar o recorte geral",async()=>{
    await db.exec("begin");
    try {
      await db.exec("update public.dota_meta_7000_matches set positions=array[1,1,3,4,5,1,2,3,4,5]::smallint[] where match_id='1'");
      const s=await summary();
      expect(rankHighMmrPatch(s,patch,1)).toBeNull();
      expect(rankHighMmrPatch(s,patch,2)).toBeNull();
      expect(rankHighMmrPatch(s,patch,3)?.games).toBe(685);
      expect(rankHighMmrPatch(s,patch,"all")?.games).toBe(859);
    } finally {await db.exec("rollback");}
  });
});
