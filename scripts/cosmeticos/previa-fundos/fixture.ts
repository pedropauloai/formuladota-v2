// Dados e estado descartáveis para a página estática. Este módulo não entra no app Next.
import { profileThemeCss } from "@/lib/cosmetics";

export const THEMES = [
  { id: "vigilia-do-rio", name: "Vigília do Rio" },
  { id: "estandarte-da-forja", name: "Estandarte da Forja" },
  { id: "orrerio-do-eclipse", name: "Orrério do Eclipse" },
] as const;
const cssFor = (id: string) => profileThemeCss({
  kind: "image",
  image: `/cosmeticos/fundos/${id}.svg`,
});
let applied: string | null = THEMES[0].id;
const listeners = new Set<() => void>();

export function readTheme() {
  return THEMES.find(({ id }) => id === applied) ?? null;
}

export function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function backgroundFor(id: string | null) {
  return id && THEMES.some((item) => item.id === id) ? cssFor(id) : null;
}

// Interfaces da UI real, resolvidas só dentro do bundle da demo. Nenhuma action é importada.
export async function getProfileThemeOptions() {
  return THEMES.map(({ id, name }) => ({
    id, name, bg: cssFor(id), rarity: "raro", owned: true, equipped: id === applied,
  }));
}

function apply(id: string | null) {
  applied = id;
  listeners.forEach((callback) => callback());
  return { success: true };
}

export async function equipCosmetic(id: string) {
  return THEMES.some((item) => item.id === id) ? apply(id) : { success: false };
}

export async function unequipSlot(slot: string) {
  return slot === "profile_theme" ? apply(null) : { success: false };
}
