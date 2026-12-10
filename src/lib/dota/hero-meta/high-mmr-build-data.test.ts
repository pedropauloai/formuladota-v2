import {describe,expect,it} from "vitest";
import {highMmrBuildQuery,highMmrGuideRows,parseVerifiedBuild} from "./high-mmr-build-data";
describe("detalhes da partida confirmada",()=>{
  const source={id:123,players:[
    {heroId:34,position:"POSITION_2",abilities:[{abilityId:521},{abilityId:532}],item0Id:12,
      stats:{itemPurchases:[{itemId:12,time:125},{itemId:44,time:-5},{itemId:8,time:61},{itemId:6,time:null}]}},
    {heroId:57,position:"POSITION_4",abilities:[{abilityId:556}],stats:{itemPurchases:[{itemId:8,time:60}]}},
  ]};
  it("valida ID, herói e função, ordena compras e preserva skills",()=>{
    expect(parseVerifiedBuild("123",[[34,true],[57,false]],[2,5],source)).toEqual({
      34:{skills:[521,532],purchases:[{itemId:44,minute:0},{itemId:8,minute:1},{itemId:12,minute:2}],items:[12]},
    });
    expect(parseVerifiedBuild("124",[[34,true]],[2],source)).toEqual({});
  });
  it("não promove dados fora do recorte nem aceita outros campos na consulta",()=>{
    expect(highMmrGuideRows.safeParse([{id:"123",start:1,mmr:6999,win:true,skills:[],purchases:[],items:[]}]).success).toBe(false);
    expect(()=>highMmrBuildQuery(["123){ id }"])).toThrow();
  });
});
