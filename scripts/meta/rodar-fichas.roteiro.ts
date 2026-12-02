// Roda a tarefa "meta-herois" do cron de verdade (STRATZ e banco de produção), rodada a rodada, e mede o gasto:
// as chamadas de cada rodada e o que sobra da cota do dia. Antes, pode montar o resumo das faixas novas e pedir
// combinações (como a visita faz), para a ficha delas ter dado logo.
// Rodar: pnpm meta:herois, com META_RODADAS=5, META_FAIXAS=di,la,ca,hg, META_PEDIDOS=34:2:di,34:1:di e
// META_RECENTES=34:2 (opcionais).

import { describe, expect, it, vi } from "vitest";
import { createServiceClient } from "@/lib/supabase/service";
import { isFaixa, type BuildPair } from "@/lib/dota/hero-meta/faixas";
import { refreshHeroMeta, refreshRecentNow, type HeroMetaRound } from "@/lib/dota/hero-meta/refresh";
import { isPatchList } from "@/lib/dota/hero-meta/refresh-parts";
import { PATCH_LIST_KEY, readCache } from "@/lib/dota/hero-meta/store";
import { buildWindow } from "@/lib/dota/hero-meta/weeks";
import { refreshFaixaNow } from "@/lib/dota/meta/store";

vi.mock("server-only", () => ({}));

const RODADAS = Number(process.env.META_RODADAS ?? 3);
const FAIXAS = (process.env.META_FAIXAS ?? "").split(",").filter(isFaixa);
const PEDIDOS = (process.env.META_PEDIDOS ?? "").split(",").filter(Boolean);
const RECENTES = (process.env.META_RECENTES ?? "").split(",").filter(Boolean);
const PAUSA_MS = 3_000;

async function pedir(): Promise<void> {
  const supabase = createServiceClient();
  const lista = (await readCache(supabase, [PATCH_LIST_KEY])).get(PATCH_LIST_KEY)?.data;
  const janela = buildWindow(isPatchList(lista) ? lista.patches : [], new Date());
  const semana = janela?.weeks.at(-1);
  if (!semana) throw new Error("sem janela para pedir combinação");
  const linhas = PEDIDOS.map((p) => {
    const [heroi, funcao, par] = p.split(":");
    return { hero_id: Number(heroi), position: Number(funcao), bracket: par as BuildPair, week_start: semana, kind: "build", requested_at: new Date().toISOString() };
  });
  const { error } = await supabase.from("dota_hero_week").upsert(linhas, { onConflict: "hero_id,position,bracket,week_start,kind" });
  if (error) throw new Error(`pedir combinação falhou: ${error.message}`);
  console.log(`pedidas ${linhas.length} combinações na semana ${semana}`);
}

describe("tarefa meta-herois de verdade", () => {
  it("monta as faixas pedidas e roda as rodadas, medindo as chamadas", async () => {
    for (const faixa of FAIXAS) {
      const inicio = performance.now();
      const resumo = await refreshFaixaNow(faixa);
      console.log(`faixa ${faixa}: ${resumo.periods.map((p) => `${p.kind} ${p.patch ?? ""} ${p.start}..${p.end}`).join(" | ")} (${Math.round(performance.now() - inicio)} ms)`);
    }
    const rodadas: Array<HeroMetaRound & { ms: number }> = [];
    for (const r of RECENTES) {
      const [heroi, funcao] = r.split(":").map(Number);
      const inicio = performance.now();
      const feita = await refreshRecentNow(heroi ?? 0, funcao ?? 0);
      rodadas.push({ ...feita, ms: Math.round(performance.now() - inicio) });
    }
    for (let i = 0; i < RODADAS; i++) {
      if (i === 1 && PEDIDOS.length > 0) await pedir();
      const inicio = performance.now();
      const r = await refreshHeroMeta(new Date());
      rodadas.push({ ...r, ms: Math.round(performance.now() - inicio) });
      if (i < RODADAS - 1) await new Promise((ok) => setTimeout(ok, PAUSA_MS));
    }
    console.table(
      rodadas.map((r, i) => ({
        rodada: i + 1,
        chamadas: r.chamadas,
        builds: r.builds,
        confrontos: r.confrontos,
        recentes: r.recentes,
        falhas: r.falhas,
        recusas: r.recusas,
        restam_no_dia: r.restamDia,
        freio: r.freio,
        ms: r.ms,
      }))
    );
    for (const r of rodadas) if (Object.keys(r.partes).length > 0 || r.erros.length > 0) console.log(JSON.stringify({ partes: r.partes, erros: r.erros }));
    const total = rodadas.reduce((s, r) => s + r.chamadas, 0);
    console.log(`total: ${total} chamadas à STRATZ em ${rodadas.length} rodadas (${FAIXAS.length} a mais nas faixas da lista)`);
    expect(rodadas.every((r) => r.ms < 30_000), "cada rodada cabe nos 30 s do cron").toBe(true);
    expect(rodadas.some((r) => r.builds + r.recentes > 0), "alguma rodada guardou dado").toBe(true);
  });
});
