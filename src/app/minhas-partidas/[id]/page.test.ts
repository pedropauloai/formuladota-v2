import { readFileSync } from "node:fs";
import React, { type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { montarRelatorio } from "@/lib/analise/relatorio/montar";
import type { RelatorioPartida } from "@/lib/analise/relatorio/tipos";
import Pagina from "./page";

const h = vi.hoisted(() => ({
  sessao: vi.fn(),
  acesso: vi.fn(),
  leitura: vi.fn(),
  fonte: vi.fn(),
  gratis: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  publicEnv: {}, serverEnv: {},
  requireServerEnv: () => { throw new Error("credenciais indisponíveis no teste"); },
}));
vi.mock("@/lib/supabase/server", () => ({ getCurrentUser: h.sessao }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: h.leitura }) }));
vi.mock("@/lib/analise/pagina-server", () => ({ acessoDe: h.acesso, relatorioGratisDe: h.gratis }));
vi.mock("@/lib/analise/fonte-server", () => ({ partidaDoDono: h.fonte }));
vi.mock("@/lib/analise/opendota-server", () => ({
  medianasDoHeroi: () => { throw new Error("rede indisponível no teste"); },
  benchmarkAltoNivel: () => { throw new Error("rede indisponível no teste"); },
}));
vi.mock("@/lib/analise/study-server", () => ({ studyParaErros: async () => ({}) }));
vi.mock("@/lib/analise/live-server", () => ({ liveDaPessoaOuNada: async () => null }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, getLocale: async () => "pt" }));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: ({ children }: {children: ReactNode}) => children }));
vi.mock("@/components/v2", () => ({ v2Page: "fixture" }));
vi.mock("@/components/minhas-partidas/explicacao", () => ({
  ExplicacaoMinhasPartidas: () => React.createElement("p", null, "explicação"),
}));
vi.mock("@/components/minhas-partidas/relatorio-view", () => ({
  RelatorioView: ({ relatorio }: {relatorio: RelatorioPartida}) => React.createElement("p", null, "relatório gpm " + relatorio.partida.gpm),
}));
vi.mock("@/components/minhas-partidas/live-estado", () => ({ EstadoDaLive: () => null }));
vi.mock("@/components/minhas-partidas/comum", () => ({ nomeDoHeroiNa: () => "" }));
vi.mock("@/components/analytics/visit-beacon", () => ({
  ReportOpenedBeacon: () => React.createElement("i", { "data-relatorio-aberto": "" }),
}));

const PARTIDA = "9112676726";
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const raw = JSON.parse(readFileSync(new URL("../../../lib/dota/__fixtures__/opendota-9112676726-analisada.json", import.meta.url), "utf8")) as Record<string, unknown>;
const base = montarRelatorio(raw, 0, { fonte: "ranked" }, { metaItens: null, medianas: null });
type Row = { user_id: string; dota_match_id: number; gratis: boolean; completo: boolean; versao: number; relatorio: RelatorioPartida };
const row = (userId: string, gpm: number, gratis: boolean): Row => ({
  user_id: userId, dota_match_id: Number(PARTIDA), gratis, completo: true, versao: base.versao,
  relatorio: { ...base, partida: { ...base.partida, gpm } },
});
const consultas: Record<string, unknown>[] = [];
let rows: Row[];
const listar = { tipo: "lista", gratis: "usado" };
async function visitar(userId: string | null, estado: {tipo: string; gratis?: string}) {
  h.sessao.mockResolvedValue(userId ? { id: userId } : null);
  h.acesso.mockResolvedValue({ userId, estado });
  return renderToStaticMarkup(await Pagina({ params: Promise.resolve({ id: PARTIDA }) }));
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("React", React);
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("rede indisponível no teste"); }));
  consultas.length = 0;
  rows = [row(A, 511, true), row(B, 622, false)];
  h.gratis.mockResolvedValue(null);
  h.fonte.mockResolvedValue(null);
  h.leitura.mockImplementation((table: string) => {
    expect(table).toBe("relatorios_partida");
    const filtros: Record<string, unknown> = {};
    const query = {
      select: () => query,
      eq: (coluna: string, valor: unknown) => { filtros[coluna] = valor; return query; },
      maybeSingle: async () => {
        consultas.push({ ...filtros });
        const selecionadas = rows.filter(r => Object.entries(filtros).every(([key, value]) => r[key as keyof Row] === value));
        return { data: selecionadas.length === 1 ? selecionadas[0] : null };
      },
    };
    return query;
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("acesso pela sessão à página do relatório", () => {
  it("entrega a cada assinante os próprios dados da mesma partida", async () => {
    const a = await visitar(A, { tipo: "assinante" });
    const b = await visitar(B, { tipo: "assinante" });
    expect(a).toContain("relatório gpm 511");
    expect(a).not.toContain("relatório gpm 622");
    expect(b).toContain("relatório gpm 622");
    expect(b).not.toContain("relatório gpm 511");
    expect(h.acesso.mock.calls).toEqual([[A], [B]]);
    expect(consultas).toEqual([A, A, B, B].map(user_id => ({ user_id, dota_match_id: Number(PARTIDA) })));
    expect(h.fonte).not.toHaveBeenCalled();
  });

  it("reabre o relatório grátis da conta e só conta abertura quando o mostra", async () => {
    const a = await visitar(A, listar);
    expect(a).toContain("relatório gpm 511");
    expect(a).toContain("data-relatorio-aberto");
    const b = await visitar(B, listar);
    expect(b).toContain("explicação");
    expect(b).not.toContain("relatório gpm");
    expect(b).not.toContain("data-relatorio-aberto");
    expect(h.fonte).not.toHaveBeenCalled();
  });

  it("visitante ou leitura indisponível só vê a explicação", async () => {
    for (const [id, tipo] of [[null, "visitante"], [A, "indisponivel"]] as const) {
      const html = await visitar(id, { tipo });
      expect(html).toContain("explicação");
      expect(html).not.toContain("data-relatorio-aberto");
    }
    expect(h.leitura).not.toHaveBeenCalled();
    expect(h.fonte).not.toHaveBeenCalled();
  });

  it("não gera nem grava relatório se faltar a partida vinculada do assinante", async () => {
    rows = [];
    await expect(visitar(A, { tipo: "assinante" })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(h.fonte).toHaveBeenCalledExactlyOnceWith(A, Number(PARTIDA));
    expect(h.leitura).toHaveBeenCalledTimes(2);
  });
});
