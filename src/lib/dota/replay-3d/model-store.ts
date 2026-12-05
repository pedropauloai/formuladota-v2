import { REPLAY_ASSETS } from "./config";

export type ModelStore = { base: string; heroes: string[]; units: string[] };
const modelName = /^[a-zA-Z0-9_]{1,100}$/;
export function parseModelStore(value: unknown): ModelStore | null {
  if (!value || typeof value !== "object") return null;
  const { base, heroes, units } = value as Partial<ModelStore>;
  if (typeof base !== "string" || !["v1", "v2", "v3"].some(v => base === `${REPLAY_ASSETS}/models/${v}/`)) return null;
  if (!Array.isArray(heroes) || !Array.isArray(units) || ![...heroes, ...units].every(k => typeof k === "string" && modelName.test(k))) return null;
  return { base, heroes, units };
}
