import {describe,expect,it} from "vitest";
import {highMmrBuildQuery,highMmrGuideRows,mergeVerifiedBuilds,parseVerifiedBuild} from "./high-mmr-build-data";
describe("detalhes da partida confirmada",()=>{
  const source={id:123,durationSeconds:1706,players:[
    {heroId:34,position:"POSITION_2",kills:8,deaths:0,assists:13,neutral0Id:1719,abilities:[{abilityId:521},{abilityId:532}],item0Id:12,
      stats:{itemPurchases:[{itemId:12,time:125},{itemId:44,time:-5},{itemId:8,time:61},{itemId:6,time:null}]}},
    {heroId:57,position:"POSITION_4",abilities:[{abilityId:556}],stats:{itemPurchases:[{itemId:8,time:60}]}},
  ]};
  it("valida ID, herói e função, ordena compras e preserva skills",()=>{
    expect(parseVerifiedBuild("123",[[34,true],[57,false]],[2,5],source)).toEqual({
      34:{skills:[521,532],purchases:[{itemId:44,minute:0,second:-5},{itemId:8,minute:1,second:61},{itemId:12,minute:2,second:125}],items:[12],kda:[8,0,13],duration:1706,neutral:1719},
    });
    expect(parseVerifiedBuild("124",[[34,true]],[2],source)).toEqual({});
  });
  it("exibe as duas equipes só com dez heróis confirmados",()=>{
    const picks = Array.from({length:10},(_, i)=>[34+i,i<5]);
    const players = picks.map(([heroId,isRadiant],i)=>({
      ...source.players[0],heroId,isRadiant,position:"POSITION_"+(i%5+1),
    }));
    const roles = picks.map((_,i)=>i%5+1);
    expect(parseVerifiedBuild("123",picks,roles,{...source,players})[34]?.draft).toEqual({
      radiant:[34,35,36,37,38],dire:[39,40,41,42,43],
    });
    expect(parseVerifiedBuild("123",picks,roles,{...source,players:players.slice(0,9)})[34]?.draft).toBeUndefined();
  });
  it("não promove dados fora do recorte nem aceita outros campos na consulta",()=>{
    expect(highMmrGuideRows.safeParse([{id:"123",start:1,mmr:6999,win:true,skills:[],purchases:[],items:[]}]).success).toBe(false);
    expect(()=>highMmrBuildQuery(["123){ id }"])).toThrow();
  });
});

describe("cobertura da partida confirmada",()=>{
  const picks = Array.from({length:10},(_,i)=>[34+i,i<5]);
  const one = {skills:[123],purchases:[{itemId:12,minute:0}],items:[12]};
  it("não encerra partida parcial e completa em rodadas complementares",()=>{
    const first = mergeVerifiedBuilds(picks,null,{34:one,999:one});
    expect(first).toEqual({details:{34:one},changed:true,complete:false});
    const remaining = Object.fromEntries(picks.slice(1).map(([id])=>[String(id),one]));
    const second = mergeVerifiedBuilds(picks,first.details,remaining);
    expect(second.complete).toBe(true);
    expect(second.details[34]).toEqual(one);
    expect(Object.keys(second.details)).toHaveLength(10);
  });
  it("não fecha com herói duplicado, detalhes inválidos ou dados não confirmados",()=>{
    const previous = Object.fromEntries(picks.map(([id])=>[String(id),one]));
    expect(mergeVerifiedBuilds([...picks.slice(0,9),picks[0]],previous,{999:one}).complete).toBe(false);
    expect(mergeVerifiedBuilds(picks,{...previous,43:{...one,skills:[]}},{999:one}).complete).toBe(false);
    expect(mergeVerifiedBuilds(picks,{...previous,43:{...one,purchases:[]}},{999:one}).complete).toBe(false);
  });
  it("mantém campos opcionais já confirmados em uma resposta parcial",()=>{
    expect(mergeVerifiedBuilds(picks,{34:{...one,duration:1000}}, {34:one}).details[34]).toEqual({...one,duration:1000});
  });
});
