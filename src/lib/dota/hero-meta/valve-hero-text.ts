// Os nomes oficiais em português das habilidades e dos talentos de cada herói, do datafeed da Valve
// (dota2.com/datafeed/herodata?language=brazilian). O texto do talento vem com um marcador ({s:bonus_duration})
// que se resolve pelo valor que o talento soma na habilidade. Lógica pura; o gerador é scripts/gen-hero-text-pt.ts.

export interface HeroText {
  /** id da habilidade → nome no cliente em português. */
  abilities: Record<string, string>;
  /** id do talento → texto com o número já no lugar. */
  talents: Record<string, string>;
}

interface SpecialValue {
  name?: unknown;
  values_float?: unknown;
  bonuses?: unknown;
}

interface ValveAbility {
  id?: unknown;
  name?: unknown;
  name_loc?: unknown;
  special_values?: SpecialValue[];
}

// Número que o datafeed não traz: um traço curto no lugar, nunca o marcador cru.
const MISSING = "–";
const MARKER = /\{[a-z]:([A-Za-z0-9_]+)\}/g;
const fmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

function list<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function ownValue(talent: ValveAbility, name: string): number | null {
  const sv = list<SpecialValue>(talent.special_values).find((v) => v.name === name);
  const first = list<unknown>(sv?.values_float)[0];
  return typeof first === "number" ? first : null;
}

/** O valor que o talento soma no valor `bonus_<nome>` de alguma habilidade do herói. */
function bonusValue(talentName: string, marker: string, abilities: ValveAbility[]): number | null {
  const valueName = marker.startsWith("bonus_") ? marker.slice("bonus_".length) : marker;
  for (const ability of abilities) {
    for (const sv of list<SpecialValue>(ability.special_values)) {
      if (sv.name !== valueName) continue;
      const bonus = list<{ name?: unknown; value?: unknown }>(sv.bonuses).find((b) => b.name === talentName);
      if (typeof bonus?.value === "number") return bonus.value;
    }
  }
  return null;
}

/** O nome em inglês já resolvido (OpenDota) de um talento, para o número que o datafeed não traz. */
export type TalentFallback = (talentId: number) => string | null;

/** Os números do nome resolvido, sem sinal (o sinal já está no texto em português). */
function fallbackNumbers(text: string | null): number[] {
  return [...(text ?? "").matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
}

function talentText(talent: ValveAbility, abilities: ValveAbility[], fallback?: TalentFallback): string | null {
  if (typeof talent.name_loc !== "string" || !talent.name_loc.trim() || typeof talent.name !== "string") return null;
  const talentName = talent.name;
  // O feed PT-BR confunde Rearm com desarme; a habilidade e o texto inglês confirmam canalização.
  const template = talentName === "special_bonus_unique_tinker_rearm_channel_time"
    ? "-{s:bonus_AbilityChannelTime} s de tempo de canalização do Rearm"
    : talent.name_loc;
  const resolved = [...template.matchAll(MARKER)].map(([, marker = ""]) => ownValue(talent, marker) ?? bonusValue(talentName, marker, abilities));
  const missing = resolved.filter((v) => v === null).length;
  const spare = missing > 0 && typeof talent.id === "number" ? fallbackNumbers(fallback?.(talent.id) ?? null) : [];
  // A reserva só entra quando ela tem exatamente um número para cada marcador que faltou.
  const fill = spare.length === missing ? spare : [];
  let i = 0;
  return template
    .replace(MARKER, () => {
      const value = resolved[i++] ?? null;
      const final = value ?? fill.shift() ?? null;
      return final === null ? MISSING : fmt.format(final);
    })
    .trim();
}

export function heroTextFromValve(raw: unknown, fallback?: TalentFallback): HeroText | null {
  const hero = list<Record<string, unknown>>((raw as { result?: { data?: { heroes?: unknown } } } | null)?.result?.data?.heroes)[0];
  if (!hero) return null;
  const facets = list<{ abilities?: unknown }>(hero.facet_abilities).flatMap((f) => list<ValveAbility>(f.abilities));
  const abilities = [...list<ValveAbility>(hero.abilities), ...facets];
  const out: HeroText = { abilities: {}, talents: {} };
  for (const a of abilities) {
    if (typeof a.id === "number" && typeof a.name_loc === "string" && a.name_loc.trim()) out.abilities[String(a.id)] = a.name_loc.trim();
  }
  for (const t of list<ValveAbility>(hero.talents)) {
    const text = talentText(t, abilities, fallback);
    if (typeof t.id === "number" && text) out.talents[String(t.id)] = text;
  }
  return out;
}
