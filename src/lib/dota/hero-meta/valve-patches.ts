// O que vem do datafeed oficial da Valve (dota2.com/datafeed): a lista de patches, com os de letra (7.42a), e
// as notas de cada patch por herói em português. Lógica pura; quem busca é o cron (hero-meta/refresh.ts).

import type { DotaPatch } from "../meta-period";

export const VALVE_PATCH_LIST_URL = "https://www.dota2.com/datafeed/patchnoteslist?language=brazilian";
export const valvePatchNotesUrl = (patch: string): string =>
  `https://www.dota2.com/datafeed/patchnotes?version=${encodeURIComponent(patch)}&language=brazilian`;

export interface PatchNoteLine {
  /** 1 é o tópico; 2 em diante é o detalhe embaixo dele. */
  indent: number;
  text: string;
  /** A explicação da Valve, quando ela dá. */
  info: string | null;
}

export interface PatchNoteSection {
  kind: "hero" | "talent" | "ability";
  abilityId: number | null;
  lines: PatchNoteLine[];
}

/** heroId → as seções do herói no patch; herói que não mudou não tem chave. */
export type HeroPatchNotes = Record<string, PatchNoteSection[]>;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** patchnoteslist: [{ patch_number: "7.42a", patch_timestamp: segundos }]; linha torta fica de fora. */
export function parseValvePatchList(raw: unknown): DotaPatch[] {
  const patches = record(raw)?.patches;
  if (!Array.isArray(patches)) return [];
  return patches.flatMap((p): DotaPatch[] => {
    const row = record(p);
    const name = row?.patch_number;
    const seconds = row?.patch_timestamp;
    if (typeof name !== "string" || !name || typeof seconds !== "number" || !Number.isFinite(seconds)) return [];
    return [{ name, startedAt: new Date(seconds * 1000).toISOString() }];
  });
}

function parseLines(raw: unknown): PatchNoteLine[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((n): PatchNoteLine[] => {
    const row = record(n);
    const text = row?.note;
    if (typeof text !== "string" || !text.trim()) return [];
    const indent = typeof row?.indent_level === "number" ? row.indent_level : 1;
    const info = typeof row?.info === "string" && row.info.trim() ? row.info : null;
    return [{ indent, text: text.trim(), info }];
  });
}

function heroSections(hero: Record<string, unknown>): PatchNoteSection[] {
  const sections: PatchNoteSection[] = [
    { kind: "hero", abilityId: null, lines: parseLines(hero.hero_notes) },
    { kind: "talent", abilityId: null, lines: parseLines(hero.talent_notes) },
  ];
  for (const a of Array.isArray(hero.abilities) ? hero.abilities : []) {
    const ability = record(a);
    const id = ability?.ability_id;
    if (typeof id !== "number") continue;
    sections.push({ kind: "ability", abilityId: id, lines: parseLines(ability?.ability_notes) });
  }
  return sections.filter((s) => s.lines.length > 0);
}

/** patchnotes?version=X: as notas de cada herói que mudou, na ordem da Valve. */
export function parseValveHeroNotes(raw: unknown): HeroPatchNotes {
  const heroes = record(raw)?.heroes;
  const out: HeroPatchNotes = {};
  if (!Array.isArray(heroes)) return out;
  for (const h of heroes) {
    const hero = record(h);
    const id = hero?.hero_id;
    if (!hero || typeof id !== "number") continue;
    const sections = heroSections(hero);
    if (sections.length > 0) out[String(id)] = sections;
  }
  return out;
}
