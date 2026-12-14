// Only Valve CDN renders verified in the catalogue are eligible. No local asset
// is published, and the public scene still works when animated media is off.
import verifiedRenders from "@/data/dota-hero-renders.json";

export function heroValveRender(heroId:number, approved:boolean):string|null {
  if(!approved)return null;
  const slug=(verifiedRenders as Record<string,string>)[String(heroId)];
  if(!slug || !/^[a-z0-9_]+$/.test(slug))return null;
  return `https://cdn.cloudflare.steamstatic.com/apps/dota2/videos/dota_react/heroes/renders/${slug}.webm`;
}
