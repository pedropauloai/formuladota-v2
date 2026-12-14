import {expect,it} from "vitest";
import heroes from "@/data/dota-heroes.json";
import {heroBaseStats,verifiedWinRate} from "./hero-overview";

it("confere dados oficiais no patch correto, sem reaproveitar números de outro",()=>{
  for(const hero of heroes)expect(heroBaseStats(hero.id,"7.42a")?.max_health).toBeGreaterThan(0);
  expect(heroBaseStats(34,"7.42A")).toMatchObject({str_base:20,agi_base:17,int_base:30,max_health:600,max_mana:435});
  expect(heroBaseStats(34,"7.42b")).toBeNull();
  expect(heroBaseStats(99999,"7.42a")).toBeNull();
});

it("não apresenta porcentagem para amostra curta ou incoerente",()=>{
  expect(verifiedWinRate(6,8)).toBe(.75);
  for(const pair of [[null,10],[0,0],[1,1],[9,8],[-1,8],[.7,8]] as const)expect(verifiedWinRate(pair[0],pair[1])).toBeNull();
});
