import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadHighMmrGuide } from "./high-mmr-guide";
import { summarizeObservedBuild } from "./observed-build";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), summary: vi.fn(), cache: new Map<string, unknown>() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({rpc:mocks.rpc}) }));
vi.mock("../meta/high-mmr-server", () => ({ getHighMmr:mocks.summary }));
vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => Promise<unknown>, key: string[]) => async () => {
    const id=JSON.stringify(key);
    if (mocks.cache.has(id)) return mocks.cache.get(id);
    const data=await fn();
    mocks.cache.set(id,data);
    return data;
  },
}));

const rows = (page:number) => Array.from({length:20},(_,i)=>({
  id:String(1000-(page-1)*20-i),start:1800000000-i,mmr:7500,win:true,
  details:{skills:[],purchases:[],items:[]},
}));
const pages = () => mocks.rpc.mock.calls.map(([,p])=>p.p_page);

beforeEach(()=>{
  mocks.cache.clear();
  mocks.rpc.mockReset();
  mocks.summary.mockReset().mockResolvedValue({patch:"7.42a",start:1790000000,at:null,byPosition:[]});
  mocks.rpc.mockImplementation(async (_name,{p_page})=>({
    data:{total:120,detailed:120,page:p_page,pages:6,matches:rows(p_page),example:null},error:null,
  }));
});

describe("RPC das fichas do Meta",()=>{
  it("frio: lê uma vez cada página 1–5 e mantém histórico e ordem da amostra",async()=>{
    const view=await loadHighMmrGuide(34,2,3);
    expect(pages()).toEqual([3,1,2,4,5]);
    expect(new Set(mocks.rpc.mock.calls.map(([,p])=>p.p_now)).size).toBe(1);
    expect(view.matches).toEqual(rows(3));
    expect(view.verifiedCount).toBe(120);
    expect(view.metaBuild).toEqual(summarizeObservedBuild(34,[1,2,3,4,5].flatMap(rows)));
  });
  it("quente: lista continua fresca e o cache separa posição e patch",async()=>{
    await loadHighMmrGuide(34,2,1);
    mocks.rpc.mockClear();
    await loadHighMmrGuide(34,2,2);
    expect(pages()).toEqual([2]);
    mocks.rpc.mockClear();
    await loadHighMmrGuide(34,3,1);
    expect(pages()).toEqual([1,2,3,4,5]);
    mocks.rpc.mockClear();
    mocks.summary.mockResolvedValue({patch:"7.42b",start:1790000100,at:null,byPosition:[]});
    await loadHighMmrGuide(34,2,1);
    expect(pages()).toEqual([1,2,3,4,5]);
  });
  it("página fora da amostra não entra na build",async()=>{
    const view=await loadHighMmrGuide(34,2,6);
    expect(pages()).toEqual([6,1,2,3,4,5]);
    expect(view.matches).toEqual(rows(6));
    expect(view.metaBuild).toEqual(summarizeObservedBuild(34,[1,2,3,4,5].flatMap(rows)));
  });
});

it("completa só nível faltante buscando uma página da melhor outra função no mesmo patch", async()=>{
  const byPosition=[[],[{id:57,picks:10}],[{id:57,picks:8}],[],[]];
  mocks.summary.mockResolvedValue({patch:"7.42a",start:1790000000,at:null,byPosition});
  mocks.rpc.mockImplementation(async (_name,{p_page,p_position})=>({
    data:{total:2,detailed:2,page:p_page,pages:1,example:null,matches:[{
      id:String(1100+p_position),start:1800000000,mmr:7500,win:true,
      details:{skills:p_position===3?[7372,501,472]:[6300,6709,1815,7010],purchases:[],items:[]}
    }]},error:null,
  }));
  const first=await loadHighMmrGuide(57,3,1);
  expect(first.talents).toEqual([
    {tier:10,id:7372,source:"role"},{tier:15,id:501,source:"role"},
    {tier:20,id:472,source:"role"},{tier:25,id:7010,source:"hero"},
  ]);
  expect(mocks.rpc.mock.calls.map(([,p])=>[p.p_position,p.p_start,p.p_page])).toEqual([[3,1790000000,1],[2,1790000000,1]]);
  expect(first.matches[0]?.details?.skills).toEqual([7372,501,472]);
  mocks.rpc.mockClear();
  await loadHighMmrGuide(57,3,1);
  expect(mocks.rpc.mock.calls.map(([,p])=>p.p_position)).toEqual([3]);
});
