import { expect, it } from "vitest";
import { getAbilityById } from "@/lib/queries/abilities";
import { getItemById } from "@/lib/queries/items";
import { heroAbilities } from "./catalogs";
import { tinkerBlueprint } from "./tinker-blueprint";

it("limita o guia editorial ao Tinker Mid e ao patch conferido",()=>{
  expect(tinkerBlueprint(34,2,"7.42a")).not.toBeNull();
  expect(tinkerBlueprint(34,4,"7.42a")).toBeNull();
  expect(tinkerBlueprint(34,2,"7.42b")).toBeNull();
  expect(tinkerBlueprint(57,2,"7.42a")).toBeNull();
});

it("tem seis itens iniciais, Bottle primeiro, itens situacionais e ordem válida até completar os pontos",()=>{
  const plan=tinkerBlueprint(34,2,"7.42a")!;
  expect(plan.start.map(id=>getItemById(id)?.name)).toEqual(["branches","branches","branches","ward_observer","tango","faerie_fire"]);
  expect(getItemById(plan.first)?.name).toBe("bottle");
  expect([plan.first,...plan.core,...plan.midgame,...plan.situations.flatMap(s=>s.items)].every(id=>getItemById(id))).toBe(true);
  expect(plan.skills).toHaveLength(22);
  const counts=new Map<number,number>();
  for(const [i,id] of plan.skills.entries()){
    const count=(counts.get(id)??0)+1;counts.set(id,count);
    expect(getAbilityById(id)).toBeTruthy();
    if(id===5153) expect(i+1).toBe(count*6);
    else if(id!==730) {
      expect([5150,5152,1744]).toContain(id);
      expect(i+1).toBeGreaterThanOrEqual(count*2-1);
    }
  }
  expect([5150,5152,1744,5153,730].map(id=>counts.get(id))).toEqual([4,4,4,3,7]);
  expect(plan.talents.map(p=>p.tier)).toEqual([10,15,20,25]);
  for(const {id,tier} of plan.talents) expect(heroAbilities(34)?.talents).toContainEqual({id,level:tier});
});
