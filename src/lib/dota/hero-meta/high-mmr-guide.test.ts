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
