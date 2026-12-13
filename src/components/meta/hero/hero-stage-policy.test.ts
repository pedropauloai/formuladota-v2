import { expect,it } from "vitest";
import catalogue from "@/data/dota-heroes.json";
import { heroValveRender } from "./hero-stage-policy";

it("toda a seleção conferida usa o CDN da Valve, com mídia desligável e fallback",()=>{
  expect(heroValveRender(34,false)).toBeNull();
  expect(heroValveRender(99999,true)).toBeNull();
  expect(heroValveRender(34,true)).toContain("/tinker.webm");
  for(const hero of catalogue)expect(heroValveRender(hero.id,true)).toBe(
    `https://cdn.cloudflare.steamstatic.com/apps/dota2/videos/dota_react/heroes/renders/${hero.slug}.webm`,
  );
});
