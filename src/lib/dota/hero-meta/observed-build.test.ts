import { describe,expect,it } from "vitest";
import { summarizeObservedBuild } from "./observed-build";
import type { HistoryMatch } from "./high-mmr-build-data";
import { heroById } from "./url-state";

const data:NonNullable<HistoryMatch["details"]>={skills:[5150,5152,5150,5152,5150,5153,5150,5152,5152,1266,5153],items:[1,1,42], purchases:[
  {itemId:42,minute:0,second:-15},{itemId:44,minute:0,second:-20},{itemId:1,minute:10,second:600},{itemId:609,minute:20,second:1200},{itemId:42,minute:14,second:840}
]};
const history=(id:string, details:HistoryMatch["details"]):HistoryMatch=>({id,start:1,mmr:7500,win:false,details});

describe("build mais usada por função e patch",()=>{
  it("conta partidas únicas, abertura como conjunto, e inclui upgrades consumidos",()=>{
    const first=history("1",data);
    const second=history("2",{...data,purchases:data.purchases.toReversed().map(p=>p.itemId===1?{...p,second:720}:p)});
    const r=summarizeObservedBuild(34,[first,second,first,history("3",null)]);
    expect(r).toMatchObject({sample:2,verifiedUsed:3,opening:{ids:[42,44],count:2},skills:{count:2},
      items:[{id:1,count:2,time:660,timed:2},{id:609,count:2,time:1200,timed:2}],firstTalents:[{tier:10,id:1266,count:2}]});
  });
  it("não inventa repetição quando só uma partida serviu",()=>{
    expect(summarizeObservedBuild(34,[history("1",data)])).toMatchObject({sample:1,opening:{ids:[42,44],count:1},skills:null,skillPath:[5150,5152,5150,5152,5150,5153,5150,5152,5152,5153],items:[{id:1,count:1},{id:609,count:1}],firstTalents:[{tier:10,id:1266,count:1}]});
  });
  it("calcula cada nível separado mesmo quando poucas partidas chegam ao fim, com um único vencedor em empate",()=>{
    const results=summarizeObservedBuild(34,[
      history("1",{...data,skills:[1266,1795,1796,7898,1675]}), history("2",{...data,skills:[1675,1795]}),
    ]);
    expect(results.firstTalents).toEqual([
      {tier:10,id:1266,count:1},{tier:15,id:1795,count:2},
      {tier:20,id:1796,count:1},{tier:25,id:7898,count:1},
    ]);
  });
  it("resolve os retratos oficiais de Bex e Bogg no draft",()=>{
    expect(heroById(150)).toMatchObject({slug:"bex",name_en:"Bex & Bogg",image_full:expect.stringMatching(/\/heroes\/bex\.png$/)});
  });
});
