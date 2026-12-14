import valveStats from "@/data/dota-hero-base-stats.json";

type HeroStats=(typeof valveStats.heroes)[keyof typeof valveStats.heroes];

export function heroBaseStats(heroId:number,patch:string):HeroStats|null {
  if(patch.trim().toLowerCase()!==valveStats.patch)return null;
  return (valveStats.heroes as Record<string,HeroStats>)[String(heroId)]??null;
}

export function verifiedWinRate(wins:number|null,total:number):number|null {
  return wins!==null && Number.isInteger(wins) && Number.isInteger(total) && total>=5 && wins>=0 && wins<=total ? wins/total : null;
}
