import { describe, expect, it } from "vitest";
import { splitBuildPurchases } from "./purchase-progression";

const buy = (itemId: number, second: number) => ({itemId, second, minute: Math.max(0,Math.floor(second/60))});

describe("progressão de compras observadas no Meta", () => {
  it("mantém todos os consumíveis iniciais e filtra reposições depois do início", () => {
    const p = [buy(42,130),buy(43,210),buy(218,600),buy(40,130),buy(188,800),buy(42,900),buy(44,-30),buy(42,-22),buy(46,-17),buy(43,0),buy(44,100),buy(39,100),buy(38,100),buy(216,100),buy(237,60),buy(1123,45),buy(46,35),buy(1,699)];
    const result = splitBuildPurchases(p);
    expect(result.starting.map(x=>x.itemId)).toEqual([44,42,46,43]);
    expect(result.progression).toEqual([buy(1,699)]);
    expect(p[0]).toEqual(buy(42,130));
  });

  it("preserva Bottle, Moon Shard, Cetro, Bênção e Fragmento de Aghanim", () => {
    const p = [buy(247,2200),buy(108,1150),buy(609,721),buy(41,100),buy(271,1800),buy(725,1632),buy(727,2400)];
    expect(splitBuildPurchases(p).progression.map(x=>x.itemId)).toEqual([41,609,108,725,271,247,727]);
  });

  it("respeita os segundos perto do 0:00 e os dados antigos só com minuto", () => {
    const starting = {itemId:42,minute:0};
    const legacy = {itemId:1,minute:5};
    expect(splitBuildPurchases([legacy,buy(41,1),starting])).toEqual({
      starting:[starting],progression:[buy(41,1),legacy],
    });
  });
});
