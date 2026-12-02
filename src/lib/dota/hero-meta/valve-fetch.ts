// A ida ao datafeed oficial da Valve (lista de patches e notas por herói em português). Só o cron chama.

import { VALVE_PATCH_LIST_URL, parseValveHeroNotes, parseValvePatchList, valvePatchNotesUrl, type HeroPatchNotes } from "./valve-patches";
import type { DotaPatch } from "../meta-period";

const VALVE_TIMEOUT_MS = 10_000;

async function valveJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; FORMULADOTA)" },
    cache: "no-store",
    signal: AbortSignal.timeout(VALVE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`datafeed da Valve respondeu ${res.status}`);
  return res.json();
}

/** A lista de patches da Valve, com os de letra (7.42a). Lança se vier vazia. */
export async function fetchValvePatches(): Promise<DotaPatch[]> {
  const patches = parseValvePatchList(await valveJson(VALVE_PATCH_LIST_URL));
  if (patches.length === 0) throw new Error("a Valve devolveu a lista de patches vazia");
  return patches;
}

export async function fetchValveHeroNotes(patch: string): Promise<HeroPatchNotes> {
  return parseValveHeroNotes(await valveJson(valvePatchNotesUrl(patch)));
}
