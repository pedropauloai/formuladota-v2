import { getAbilityById } from "@/lib/queries/abilities";
import { heroAbilities } from "./catalogs";

export const TALENT_POINT_LEVELS = [10, 15, 20, 25, 27, 28, 29, 30] as const;

export function splitSkillSequence(heroId: number, ids: readonly number[]) {
  const tree = new Map(heroAbilities(heroId)?.talents.map(({id, level}) => [id, level]));
  const skills: {id: number; kind: "ability" | "attributes" | "unknown"}[] = [];
  const talents: {id: number; tier: number | null}[] = [];
  for (const id of ids) {
    const ability = getAbilityById(id);
    const tier = tree.get(id);
    if (ability?.name === "special_bonus_attributes") skills.push({id, kind: "attributes"});
    else if (tier != null || ability?.name.startsWith("special_bonus_")) talents.push({id, tier: tier ?? null});
    else skills.push({id, kind: ability?.img ? "ability" : "unknown"});
  }
  return {skills, talents};
}

/** Só a primeira escolha de cada tier; o outro lado pode ser liberado mais tarde. */
export function firstTalentChoices(heroId:number,ids:readonly number[]) {
  const choices=new Map<number,number>();
  for(const {id,tier} of splitSkillSequence(heroId,ids).talents) {
    if(tier!==null && !choices.has(tier)) choices.set(tier,id);
  }
  return choices;
}
