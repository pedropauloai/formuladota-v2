import { z } from "zod";

const positive = z.number().int().positive();
const purchases = z.array(z.object({itemId: positive, minute: z.number().int().nonnegative()}));
const detail = z.object({skills: z.array(positive), purchases, items: z.array(positive)});
export const highMmrGuideRows = z.array(detail.extend({
  id: z.string().regex(/^\d{1,15}$/), start: positive,
  mmr: z.number().int().min(7000).max(8500), win: z.boolean(),
}));
export type HighMmrGuideMatch = z.infer<typeof highMmrGuideRows>[number];

type Row = Record<string, unknown>;
const record = (value: unknown): Row | null => value && typeof value === "object" && !Array.isArray(value) ? value as Row : null;
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const idOf = (value: unknown): number => typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : 0;

export function highMmrBuildQuery(ids: string[]): string {
  if (ids.length === 0 || ids.length > 6 || ids.some(id=>!/^\d{1,15}$/.test(id))) throw new Error("IDs de partidas inválidos");
  const fields = "id players { heroId position abilities { abilityId } stats { itemPurchases { itemId time } } item0Id item1Id item2Id item3Id item4Id item5Id }";
  return "{ " + ids.map((id, i) => "m"+i+": match(id:"+id+") { "+fields+" }").join(" ") + " }";
}

export function parseVerifiedBuild(matchId: string, picks: unknown, positions: number[], raw: unknown) {
  const match = record(raw);
  const result: Record<string, z.infer<typeof detail>> = {};
  if (!match || String(match.id) !== matchId) return result;
  const verified = new Map(list(picks).map((p,i)=>[idOf(list(p)[0]),positions[i]]));
  for (const rawPlayer of list(match.players).slice(0,10)) {
    const p = record(rawPlayer);
    if (!p) continue;
    const hero = idOf(p.heroId);
    const role = verified.get(hero);
    if (!hero || !role || p.position !== "POSITION_"+role) continue;
    const skills = list(p.abilities).map(a=>idOf(record(a)?.abilityId)).filter(Boolean).slice(0,35);
    const purchases = list(record(p.stats)?.itemPurchases).flatMap(value=>{
      const event = record(value);
      const itemId = idOf(event?.itemId);
      const time = event?.time;
      return itemId && typeof time === "number" && Number.isFinite(time) ? [{itemId,minute:Math.max(0,Math.floor(time/60)),time}] : [];
    }).sort((a,b)=>a.time-b.time).slice(0,180).map(({itemId,minute})=>({itemId,minute}));
    const items = [0,1,2,3,4,5].map(i=>idOf(p["item"+i+"Id"])).filter(Boolean);
    if (skills.length && purchases.length) result[hero] = {skills,purchases,items};
  }
  return result;
}
