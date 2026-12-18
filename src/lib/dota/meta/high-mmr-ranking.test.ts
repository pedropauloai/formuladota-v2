import { describe, expect, it } from "vitest";
import { rankHighMmrPatch } from "./high-mmr-ranking";
import { sampleWindow, type HighMmrMatch } from "./high-mmr";

const start = 1795507200;
const patch = "7.42a";
function match(i:number, withRoles = true): HighMmrMatch {
  return { id: String(i+1), start: start+i+1, mmr: 7450,
    picks: Array.from({length:10},(_,k)=>[k+1+(i%3)*10,k<5]),
    ...(withRoles ? {positions:[1,2,3,4,5,1,2,3,4,5]} : {}) };
}
const rollup = (m: HighMmrMatch[]) => ({patch,...sampleWindow(m,start+999,start)});

describe("ranking proposto do Meta apenas com a amostra confirmada",()=>{
  it("usa somente partidas com função para cada Top 5, sem preencher com a base Imortal",()=>{
    const s=rollup([...Array.from({length:12},(_,i)=>match(i)),match(14,false)]);
    const role=rankHighMmrPatch(s,patch,2)!;
    const all=rankHighMmrPatch(s,patch,"all")!;
    expect(role.games).toBe(12);
    expect(all.games).toBe(13);
    expect(role.rows.map(x=>x.id).sort((a,b)=>a-b)).toEqual([2,7,12,17,22,27]);
    expect(role.top).toHaveLength(5);
    expect(role.top.every(r=>r.letter===null)).toBe(true);
  });
  it("mantém recorte pequeno visível sem fabricar cinco heróis",()=>{
    const r=rankHighMmrPatch(rollup([match(0)]),patch,5)!;
    expect(r.top.map(x=>x.id)).toEqual([5,10]);
    expect(r.top.map(x=>x.pick)).toEqual([100,100]);
  });
  it("não usa patch antigo, posição ausente, vitória inválida ou contagem incompleta",()=>{
    const s=rollup([match(0)]);
    expect(rankHighMmrPatch(s,"7.42b",2)).toBeNull();
    expect(rankHighMmrPatch({...s,byPosition:undefined},patch,2)).toBeNull();
    expect(rankHighMmrPatch({...s,rows:[{id:2,picks:1,wins:2}]},patch,"all")).toBeNull();
    expect(rankHighMmrPatch({...s,rows:s.rows.slice(1)},patch,"all")).toBeNull();
  });
  it("separa vazio válido de dado incompleto; empates têm ordem estável",()=>{
    expect(rankHighMmrPatch(rollup([]),patch,1)?.top).toEqual([]);
    expect(rankHighMmrPatch(rollup([match(0),match(1),match(2)]),patch,1)?.top.map(x=>x.id)).toEqual([1,11,21,6,16]);
  });
});
