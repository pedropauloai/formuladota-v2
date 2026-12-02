// Meta do /meta guardado no banco (dota_meta_cache), uma faixa de medalha por vez: um dia por linha, o resumo
// dos três períodos e o bloco profissional. O cron renova cada faixa a cada 6 h e o profissional a cada hora;
// a página só lê (nada de STRATZ na hora de montar a página: a STRATZ às vezes recusa a rede da Cloudflare).
// Os patches vêm da lista oficial da Valve, que separa os de letra (7.42a); a OpenDota fica de reserva.

import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import type { Json } from "@/types/database";
import { parseOpenDotaPatches, type DotaPatch } from "../meta-period";
import { openDotaJson } from "../opendota-fetch";
import { FAIXAS, type Faixa } from "../hero-meta/faixas";
import { fetchValvePatches } from "../hero-meta/valve-fetch";
import { isMetaDay, type MetaDay } from "./days";
import { isProMeta, parseProRows, proMetaSql, type ProMeta } from "./pro";
import { PRO_EVERY_MS, PUBLIC_EVERY_MS, refreshDecision, type RefreshResult } from "./refresh";
import { queryFaixaDays } from "./stratz-days";
import { buildSummary, daysNeeded, isMetaSummary, type MetaSummary } from "./summary";
import { currentPatchIndex, sortPatches } from "./windows";

export const PRO_KEY = "meta_pro_v3";
// O SQL do /explorer leva até uns 7 s; os 8 s padrão do openDotaFetch ficam curtos.
const PRO_TIMEOUT_MS = 20_000;
/** Faixas renovadas por rodada: cada uma é uma chamada grande à STRATZ e umas 30 linhas no banco. */
const FAIXAS_PER_ROUND = 2;

/** O Imortal mantém as chaves de antes da faixa: o dado guardado continua valendo. */
export function summaryKey(faixa: Faixa): string {
  return faixa === "imm" ? "meta_imortal_v3" : `meta_${faixa}_v3`;
}

function dayKeyPrefix(faixa: Faixa): string {
  return faixa === "imm" ? "meta_imortal_dia_" : `meta_${faixa}_dia_`;
}

interface CacheRow {
  key: string;
  data: Json;
  refreshed_at: string;
}

export interface MetaData {
  summary: MetaSummary;
  summaryAt: string;
  pro: ProMeta | null;
  proAt: string | null;
}

async function readRows(keys: string[]): Promise<Map<string, CacheRow>> {
  const { data, error } = await createServiceClient()
    .from("dota_meta_cache")
    .select("key, data, refreshed_at")
    .in("key", keys);
  if (error) throw new Error(`ler dota_meta_cache falhou: ${error.message}`);
  return new Map((data ?? []).map((row) => [row.key, row]));
}

async function upsertRows(rows: Array<{ key: string; data: unknown }>, now: Date): Promise<void> {
  if (rows.length === 0) return;
  const at = now.toISOString();
  const { error } = await createServiceClient()
    .from("dota_meta_cache")
    .upsert(
      rows.map((r) => ({ key: r.key, data: r.data as Json, refreshed_at: at, last_error: null, last_attempt_at: at })),
      { onConflict: "key" }
    );
  if (error) throw new Error(`gravar dota_meta_cache falhou: ${error.message}`);
}

async function recordError(key: string, err: unknown, now: Date): Promise<void> {
  const message = err instanceof Error ? err.message : String(err);
  await createServiceClient()
    .from("dota_meta_cache")
    .update({ last_error: message.slice(0, 500), last_attempt_at: now.toISOString() })
    .eq("key", key);
}

/** A lista da Valve; fora do ar, a que já está no resumo; sem resumo, a da OpenDota. */
async function fetchPatches(stored: DotaPatch[] | null): Promise<DotaPatch[]> {
  try {
    return await fetchValvePatches();
  } catch (err) {
    console.error("[meta] patches da Valve:", err instanceof Error ? err.message : err);
    if (stored && stored.length > 0) return stored;
    const patches = parseOpenDotaPatches(await openDotaJson<unknown>("/constants/patch"));
    if (patches.length === 0) throw new Error("OpenDota devolveu a lista de patches vazia");
    return patches;
  }
}

/** Dias guardados que a STRATZ não devolve mais (mais de 30 dias): a janela do patch continua exata. */
async function readStoredDays(faixa: Faixa, days: string[]): Promise<MetaDay[]> {
  if (days.length === 0) return [];
  const rows = await readRows(days.map((d) => `${dayKeyPrefix(faixa)}${d}`));
  return [...rows.values()].map((r) => r.data as unknown).filter(isMetaDay);
}

/** Busca a STRATZ e os patches, guarda cada dia e o resumo dos períodos da faixa. */
async function storePublic(faixa: Faixa, stored: MetaSummary | null, now: Date): Promise<MetaSummary> {
  const [fresh, patches] = await Promise.all([queryFaixaDays(faixa), fetchPatches(stored?.patches ?? null)]);
  await upsertRows(fresh.map((d) => ({ key: `${dayKeyPrefix(faixa)}${d.day}`, data: d })), now);
  const lastDay = fresh.map((d) => d.day).sort().at(-1) ?? "";
  const freshDays = new Set(fresh.map((d) => d.day));
  const older = await readStoredDays(faixa, daysNeeded(patches, lastDay).filter((d) => !freshDays.has(d)));
  const summary = buildSummary([...older, ...fresh], patches);
  if (!summary || summary.periods.length === 0) throw new Error("STRATZ devolveu o meta vazio");
  await upsertRows([{ key: summaryKey(faixa), data: summary }], now);
  return summary;
}

/** Busca o bloco profissional do patch em vigor e guarda. */
async function storePro(patches: DotaPatch[], lastDay: string, now: Date): Promise<ProMeta> {
  const sorted = sortPatches(patches);
  const patch = sorted[currentPatchIndex(sorted, lastDay)];
  if (!patch) throw new Error("sem patch para o bloco profissional");
  const sql = encodeURIComponent(proMetaSql(patch.startedAt));
  const raw = await openDotaJson<unknown>(`/explorer?sql=${sql}`, { timeoutMs: PRO_TIMEOUT_MS });
  const pro = parseProRows(raw, patch);
  await upsertRows([{ key: PRO_KEY, data: pro }], now);
  return pro;
}

function summaryOf(row: CacheRow | undefined): MetaSummary | null {
  const data: unknown = row?.data;
  return isMetaSummary(data) ? data : null;
}

function proOf(row: CacheRow | undefined): ProMeta | null {
  const data: unknown = row?.data;
  return isProMeta(data) ? data : null;
}

/** Os resumos guardados das faixas pedidas (o que ainda não existe fica de fora). */
export async function getSummaries(faixas: readonly Faixa[]): Promise<Map<Faixa, { summary: MetaSummary; at: string }>> {
  const rows = await readRows(faixas.map(summaryKey));
  const out = new Map<Faixa, { summary: MetaSummary; at: string }>();
  for (const faixa of faixas) {
    const row = rows.get(summaryKey(faixa));
    const summary = summaryOf(row);
    if (summary && row) out.set(faixa, { summary, at: row.refreshed_at });
  }
  return out;
}

/** Para a página: o que está guardado da faixa, ou null quando o cron ainda não montou o resumo dela. */
export async function getMetaData(faixa: Faixa, now = new Date()): Promise<MetaData | null> {
  const rows = await readRows([summaryKey(faixa), PRO_KEY]);
  const summary = summaryOf(rows.get(summaryKey(faixa)));
  if (!summary) return null;
  const summaryAt = rows.get(summaryKey(faixa))?.refreshed_at ?? now.toISOString();
  let pro = proOf(rows.get(PRO_KEY));
  let proAt = rows.get(PRO_KEY)?.refreshed_at ?? null;
  if (!pro) {
    // Sem o profissional a página segue: o bloco some em vez de derrubar a tela.
    pro = await storePro(summary.patches, summary.lastDay, now).catch((err: unknown) => {
      console.error("[meta] bloco profissional:", err instanceof Error ? err.message : err);
      return null;
    });
    proAt = pro ? now.toISOString() : null;
  }
  return { summary, summaryAt, pro, proAt };
}

/** Renova uma faixa agora, sem olhar a hora (o roteiro de carga usa; o cron passa por refreshMeta). */
export async function refreshFaixaNow(faixa: Faixa, now = new Date()): Promise<MetaSummary> {
  const rows = await readRows([summaryKey(faixa)]);
  return storePublic(faixa, summaryOf(rows.get(summaryKey(faixa))), now);
}

async function refreshFaixa(faixa: Faixa, row: CacheRow | undefined, now: Date): Promise<RefreshResult> {
  try {
    await storePublic(faixa, summaryOf(row), now);
    return "renovado";
  } catch (err) {
    await recordError(summaryKey(faixa), err, now);
    throw err;
  }
}

async function refreshPro(row: CacheRow | undefined, summary: MetaSummary | null, now: Date): Promise<RefreshResult> {
  const wait = refreshDecision(row?.refreshed_at ?? null, PRO_EVERY_MS, now);
  if (wait) return wait;
  try {
    const patches = summary?.patches ?? (await fetchPatches(null));
    await storePro(patches, summary?.lastDay ?? new Date(now).toISOString().slice(0, 10), now);
    return "renovado";
  } catch (err) {
    await recordError(PRO_KEY, err, now);
    throw err;
  }
}

/** As faixas que vencem nesta rodada (a mais velha primeiro); as outras vencidas esperam a vez. */
function dueFaixas(rows: Map<string, CacheRow>, now: Date): { now: Faixa[]; results: Record<string, RefreshResult> } {
  const results: Record<string, RefreshResult> = {};
  const due: Faixa[] = [];
  for (const faixa of FAIXAS) {
    const at = rows.get(summaryKey(faixa))?.refreshed_at ?? null;
    const wait = refreshDecision(at, PUBLIC_EVERY_MS, now);
    if (wait) results[faixa] = wait;
    else due.push(faixa);
  }
  const ms = (f: Faixa) => Date.parse(rows.get(summaryKey(f))?.refreshed_at ?? "1970-01-01T00:00:00Z");
  const ordered = due.sort((a, b) => ms(a) - ms(b));
  for (const faixa of ordered.slice(FAIXAS_PER_ROUND)) results[faixa] = "aguardando";
  return { now: ordered.slice(0, FAIXAS_PER_ROUND), results };
}

/**
 * Tarefa "meta" do cron: cada faixa (6 h, duas por rodada) e o profissional (1 h).
 * Uma parte que falha não impede a outra; a tarefa falha com o erro de cada parte que falhou.
 */
export async function refreshMeta(now = new Date()): Promise<Record<string, RefreshResult>> {
  const rows = await readRows([...FAIXAS.map(summaryKey), PRO_KEY]);
  const { now: faixas, results } = dueFaixas(rows, now);
  const parts = [...faixas, "pro"] as const;
  const settled = await Promise.allSettled([
    ...faixas.map((f) => refreshFaixa(f, rows.get(summaryKey(f)), now)),
    refreshPro(rows.get(PRO_KEY), summaryOf(rows.get(summaryKey("imm"))), now),
  ]);
  const errors = settled.flatMap((s, i) =>
    s.status === "rejected" ? [`${parts[i]}: ${s.reason instanceof Error ? s.reason.message : String(s.reason)}`] : []
  );
  if (errors.length > 0) throw new Error(errors.join(" | "));
  settled.forEach((s, i) => (results[parts[i] ?? "?"] = s.status === "fulfilled" ? s.value : "aguardando"));
  return results;
}
