import { beforeEach, describe, expect, it, vi } from "vitest";
import { refreshHighMmrBuilds } from "./high-mmr-build-refresh";

const { fetchStratz, db } = vi.hoisted(() => ({fetchStratz:vi.fn(),db:vi.fn()}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({serverEnv:{STRATZ_API_KEY:"fixture"}}));
vi.mock("@/lib/supabase/service", () => ({createServiceClient:()=>({from:db})}));
vi.mock("../stratz-fetch", () => ({fetchStratzQuery:fetchStratz}));

const start = new Date("2026-12-17T12:00:00Z");
const hour = 3600_000;
const picks = Array.from({length:10},(_,i)=>[34+i,i<5]);
const positions = picks.map((_,i)=>i%5+1);
const partial = (from:number,to:number) => ({body:{data:{m0:{id:123,players:picks.slice(from,to).map(([heroId],j)=>({
  heroId, position:"POSITION_"+positions[from+j], abilities:[{abilityId:521}],
  stats:{itemPurchases:[{itemId:12,time:0}]},
}))}}}});

type Row = {
  match_id:string; picks:unknown; positions:number[]; build_details:Record<string,unknown>;
  build_attempted:number|null; build_attempt_count:number; build_detail_version:number; start_epoch:number;
};
let row:Row;

function query(update?:Partial<Row>) {
  const filters: Array<()=>boolean> = [];
  const result = {
    data:[] as Row[],error:null,
    lt:(key:keyof Row,value:number)=>{filters.push(()=>Number(row[key])<value);return result;},
    not:()=>result, gte:()=>result, lte:()=>result, order:()=>result, limit:()=>result, in:()=>result, select:()=>result,
    eq:(key:keyof Row,value:unknown)=>{filters.push(()=>row[key]===value);return result;},
    or:(expression:string)=>{
      const limit = Number(expression.split(".").at(-1));
      filters.push(()=>row.build_attempted===null || row.build_attempted<=limit);
      return result;
    },
    then(resolve:(value:{data:Row[],error:null})=>void) {
      const matched = filters.every(check=>check());
      if (matched && update) Object.assign(row,update);
      resolve({data:matched ? [{...row}] : [],error:null});
    },
  };
  return result;
}

beforeEach(()=>{
  row = {match_id:"123",picks,positions,build_details:{},build_attempted:null,build_attempt_count:0,build_detail_version:2,start_epoch:start.getTime()/1000-3600};
  db.mockReset().mockImplementation((table:string)=>{
    expect(table).toBe("dota_meta_7000_matches");
    return {select:()=>query(),update:query};
  });
  fetchStratz.mockReset();
});

describe("enriquecimento das partidas 7k+ confirmadas",()=>{
  it("preserva cobertura parcial e só conclui após resposta complementar",async()=>{
    fetchStratz.mockResolvedValueOnce(partial(0,1)).mockResolvedValueOnce(partial(1,10));
    expect(await refreshHighMmrBuilds(start)).toEqual({saved:1,completed:0,exhausted:0,pending:1});
    expect(row.build_detail_version).toBe(2);
    expect(await refreshHighMmrBuilds(new Date(+start+hour))).toBe("aguardando");
    expect(await refreshHighMmrBuilds(new Date(+start+4*hour))).toEqual({saved:1,completed:1,exhausted:0,pending:0});
    expect(row.build_detail_version).toBe(3);
    expect(Object.keys(row.build_details)).toHaveLength(10);
    expect(await refreshHighMmrBuilds(new Date(+start+8*hour))).toBe("aguardando");
    expect(fetchStratz).toHaveBeenCalledTimes(2);
  });
  it("não deixa respostas permanentemente parciais na fila indefinidamente",async()=>{
    fetchStratz.mockResolvedValue(partial(0,1));
    for (let i=0;i<3;i++) expect(await refreshHighMmrBuilds(new Date(+start+i*4*hour))).toMatchObject({pending:1});
    expect(await refreshHighMmrBuilds(new Date(+start+12*hour))).toEqual({saved:1,completed:0,exhausted:1,pending:0});
    expect(await refreshHighMmrBuilds(new Date(+start+16*hour))).toBe("aguardando");
    expect(fetchStratz).toHaveBeenCalledTimes(4);
    expect(row.build_detail_version).toBe(2);
    expect(Object.keys(row.build_details)).toEqual(["34"]);
  });
  it("só uma rodada concorrente consegue reservar a mesma partida",async()=>{
    fetchStratz.mockResolvedValue(partial(0,1));
    const results = await Promise.all([refreshHighMmrBuilds(start),refreshHighMmrBuilds(start)]);
    expect(results).toContain("aguardando");
    expect(results).toContainEqual({saved:1,completed:0,exhausted:0,pending:1});
    expect(fetchStratz).toHaveBeenCalledTimes(1);
    expect(row.build_attempt_count).toBe(1);
  });
  it("não gasta uma tentativa em recusa nem repete imediatamente",async()=>{
    fetchStratz.mockRejectedValueOnce(new Error("STRATZ respondeu 403"));
    await expect(refreshHighMmrBuilds(start)).rejects.toThrow("403");
    expect(row.build_attempt_count).toBe(0);
    expect(await refreshHighMmrBuilds(new Date(+start+hour))).toBe("aguardando");
    expect(fetchStratz).toHaveBeenCalledTimes(1);
  });
});
