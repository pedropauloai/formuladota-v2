import { z } from "zod";

const positive = z.number().int().positive();
const purchases = z.array(z.object({itemId: positive, minute: z.number().int().nonnegative(), second: z.number().int().optional()}));
const nonnegative = z.number().int().nonnegative();
const detail = z.object({
  skills: z.array(positive), purchases, items: z.array(positive),
  kda: z.tuple([nonnegative, nonnegative, nonnegative]).optional(),
  duration: positive.optional(), neutral: positive.optional(),
  draft: z.object({radiant: z.array(positive).length(5), dire: z.array(positive).length(5)}).optional(),
});
export const highMmrGuideRows = z.array(detail.extend({
  id: z.string().regex(/^\d{1,15}$/), start: positive,
  mmr: z.number().int().min(7000).max(8500), win: z.boolean(),
}));
export type HighMmrGuideMatch = z.infer<typeof highMmrGuideRows>[number];

const historyRow = z.object({
  id:z.string().regex(/^\d{1,15}$/), start:positive,
  mmr:z.number().int().min(7000).max(8500), win:z.boolean(),
  details:detail.nullable(),
});
export const highMmrHistory = z.object({
  total:nonnegative, detailed:nonnegative, page:positive, pages:positive,
  matches:z.array(historyRow), example:historyRow.nullable(),
});
export type HistoryMatch = z.infer<typeof historyRow>;


type Row = Record<string, unknown>;
const record = (value: unknown): Row | null => value && typeof value === "object" && !Array.isArray(value) ? value as Row : null;
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const idOf = (value: unknown): number => typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : 0;

export function highMmrBuildQuery(ids: string[]): string {
  if (ids.length === 0 || ids.length > 6 || ids.some(id=>!/^\d{1,15}$/.test(id))) throw new Error("IDs de partidas inválidos");
  const fields = "id durationSeconds players { heroId isRadiant position kills deaths assists neutral0Id abilities { abilityId } stats { itemPurchases { itemId time } } item0Id item1Id item2Id item3Id item4Id item5Id }";
  return "{ " + ids.map((id, i) => "m"+i+": match(id:"+id+") { "+fields+" }").join(" ") + " }";
}

export function parseVerifiedBuild(matchId: string, picks: unknown, positions: number[], raw: unknown) {
  const match = record(raw);
  const result: Record<string, z.infer<typeof detail>> = {};
  if (!match || String(match.id) !== matchId) return result;
  const verified = new Map(list(picks).map((p,i)=>[idOf(list(p)[0]),positions[i]]));
  const players = list(match.players).slice(0,10);
  const team = (radiant: boolean) => players.map(record)
    .filter(p => p?.isRadiant === radiant && verified.has(idOf(p.heroId)))
    .map(p => idOf(p?.heroId));
  const radiant = team(true), dire = team(false);
  const draft = radiant.length === 5 && dire.length === 5 && new Set([...radiant, ...dire]).size === 10
    ? {radiant, dire} : undefined;
  for (const rawPlayer of players) {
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
    }).sort((a,b)=>a.time-b.time).slice(0,180).map(({itemId,minute,time})=>({itemId,minute,second:Math.floor(time)}));
    const items = [0,1,2,3,4,5].map(i=>idOf(p["item"+i+"Id"])).filter(Boolean);
    if (skills.length && purchases.length) {
      const stats = [p.kills,p.deaths,p.assists];
      const kda = z.tuple([nonnegative, nonnegative, nonnegative]).safeParse(stats);
      const duration = idOf(match.durationSeconds), neutral = idOf(p.neutral0Id);
      result[hero] = {skills,purchases,items,
        ...(kda.success ? {kda:kda.data} : {}),
        ...(duration ? {duration} : {}), ...(neutral ? {neutral} : {}), ...(draft ? {draft} : {}),
      };
    }
  }
  return result;
}

/** A partida só está completa se os dez heróis confirmados têm ambos os detalhes essenciais. */
export function mergeVerifiedBuilds(picks: unknown, previous: unknown, incoming: ReturnType<typeof parseVerifiedBuild>) {
  const heroes = [...new Set(list(picks).map(p => idOf(list(p)[0])).filter(Boolean))];
  const details: ReturnType<typeof parseVerifiedBuild> = {};
  let changed = false;
  for (const hero of heroes) {
    const old = detail.safeParse(record(previous)?.[hero]);
    const fresh = incoming[hero];
    const existing = old.success && old.data.skills.length && old.data.purchases.length ? old.data : undefined;
    if (fresh) {
      details[hero] = { ...existing, ...fresh };
      changed = true;
    } else if (existing) {
      details[hero] = existing;
    }
  }
  return { details, changed, complete: heroes.length === 10 && Object.keys(details).length === 10 };
}
