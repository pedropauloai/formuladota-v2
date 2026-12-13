import catalog from "@/data/dota-hero-abilities.json";
import { describe, expect, it } from "vitest";
import { alternateTalentRole, suggestTalents } from "./suggested-talents";

describe("talentos sugeridos do guia",()=>{
  it("marca quatro opções na ausência de partidas para todos os heróis e funções",()=>{
    for(const [hero,entry] of Object.entries(catalog)) for(const role of [1,2,3,4,5]){
      const selected=suggestTalents(Number(hero),role,[],[]);
      expect(selected.map(p=>p.tier),hero).toEqual([10,15,20,25]);
      for(const {id,tier,source} of selected){
        expect(entry.talents).toContainEqual([id,tier]);
        expect(source).toBe("guide");
      }
    }
  });
  it("Tinker mid sugere Rearm mas preserva um Laser realmente mais escolhido",()=>{
    const role=[{tier:10,id:1675},{tier:15,id:6152},{tier:20,id:413}];
    expect(suggestTalents(34,2,role,[]).at(-1)).toEqual({tier:25,id:1797,source:"guide"});
    expect(suggestTalents(34,2,[...role,{tier:25,id:7898}],[]).at(-1)).toEqual({tier:25,id:7898,source:"role"});
  });
  it("usa outra função apenas para completar e não aceita talento de nível errado",()=>{
    const result=suggestTalents(57,3,[{tier:10,id:7372}],[{tier:10,id:6300},{tier:20,id:5981},{tier:25,id:7010}]);
    expect(result[0]).toEqual({tier:10,id:7372,source:"role"});
    expect(result[2]?.source).toBe("guide");
    expect(result[3]).toEqual({tier:25,id:7010,source:"hero"});
    expect(alternateTalentRole(57,3,[1,3,7,4,2],[])).toBe(4);
  });
});
