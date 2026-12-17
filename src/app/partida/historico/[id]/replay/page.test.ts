import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

const dados = vi.hoisted(() => ({
  site: vi.fn(), uuid: vi.fn(), party: vi.fn(), ranked: vi.fn(),
  locale: vi.fn(async () => "pt"), relatorioOn: vi.fn(async () => true),
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, getLocale: dados.locale }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));
vi.mock("@/components/client-shell/shell", () => ({ ClientShell: vi.fn() }));
vi.mock("@/components/v2", () => ({ Panel: vi.fn() }));
vi.mock("@/components/match/match-history-header", () => ({ PageTitle: vi.fn() }));
vi.mock("@/components/match/match-screen", () => ({ MatchFrame: vi.fn() }));
vi.mock("@/components/match/replay-screen", () => ({ ReplayScreen: vi.fn() }));
vi.mock("@/lib/analise/flag", () => ({ minhasPartidasOn: dados.relatorioOn }));
vi.mock("@/lib/dota/replay-3d/access", () => ({ canWatchReplay3D: vi.fn() }));
vi.mock("@/lib/dota/party-scoreboard-server", () => ({ loadPartyScoreboard: dados.party }));
vi.mock("@/lib/dota/ranked-scoreboard-server", () => ({ loadRankedScoreboard: dados.ranked }));
vi.mock("../site-match", () => ({ loadSiteMatch: dados.site }));
vi.mock("../page", () => ({ siteMatchUuid: dados.uuid }));

import ReplayPartidaPage, { generateMetadata } from "./page";
import { EXEMPLO_PUBLICO_RELATORIO } from "@/lib/analise/relatorio/exemplo-publico";
import liga from "@/lib/analise/relatorio/__fixtures__/liga-8876899542.json";
import { buildTimeline, sourceFromMatch } from "@/lib/dota/timeline/build";
import { localizePath } from "@/i18n/pathnames";
import { momentoAlvo, replayUrl } from "@/lib/dota/timeline/replay-links";

describe("voltar do replay da amostra pública", () => {
  const id = EXEMPLO_PUBLICO_RELATORIO.id;
  const placar = { kind: "placar", scoreboard: {} };
  const abrir = (partida: string, search: { origem?: string | string[]; t?: string; heroi?: string }) =>
    ReplayPartidaPage({ params: Promise.resolve({ id: partida }), searchParams: Promise.resolve(search) });

  it("preserva instante e herói no link e retorna à demonstração", async () => {
    const e = EXEMPLO_PUBLICO_RELATORIO;
    const link = replayUrl(e.id, { t: momentoAlvo(e.seg), heroi: e.indiceReplay, origem: "amostra" });
    const url = new URL(link, "https://example.invalid");
    dados.party.mockResolvedValue(placar);
    const element = await abrir(id, Object.fromEntries(url.searchParams));
    expect(element.props.backHref).toBe("/minhas-partidas");
    expect(element.props.sp).toEqual({ t: 580, heroi: 8 });
  });

  async function viewer(search: Parameters<typeof abrir>[1], partida: string = id): Promise<Record<string, unknown>> {
    const page = await abrir(partida, search);
    if (typeof page.type !== "function") throw new Error("ReplayFor ausente");
    const shell = await Reflect.apply(page.type, undefined, [page.props]) as { props: { reserveReportControls?: boolean; children: { props: Record<string, unknown> } } };
    return { ...shell.props.children.props, reserva: shell.props.reserveReportControls };
  }

  it("abre a Liga pelo Battle Pass e por Minhas partidas sem desviar o link comum", async () => {
    const timeline = buildTimeline(sourceFromMatch(liga, new Map()));
    const dosControles = { timeline, replay: "/partida/historico/8876899542/reproducao", radiantWin: true, dotaMatchId: id };
    const placarCompleto = { ...dosControles, heatmaps: { fixture: "apenas no placar" }, players: [{ fixture: true }] };
    const daLiga = (search: Parameters<typeof abrir>[1]) => {
      dados.uuid.mockResolvedValueOnce("liga");
      dados.site.mockResolvedValueOnce({ data: placarCompleto });
      return viewer(search);
    };
    for (const [locale, planos] of [["pt", "/planos"], ["en", "/plans"], ["es", "/planes"]] as const) {
      dados.locale.mockResolvedValueOnce(locale);
      const guiado = await daLiga({ origem: "planos" });
      expect(guiado).toMatchObject({
        backHref: planos + "#bp-relatorio", initialT: 453, initialHero: 8, reserva: true, showOwnReport: true,
      });
      expect(guiado.data).toStrictEqual(dosControles);
    }
    expect(await daLiga({ origem: "amostra", t: "580", heroi: "8" }))
      .toMatchObject({ backHref: "/minhas-partidas", initialT: 580, initialHero: 8, reserva: true });
    const comum = await daLiga({ t: "453", heroi: "8" });
    expect(comum).toMatchObject({ backHref: "/partida/historico/8876899542", initialT: 453, initialHero: 8, momentos: undefined });
    expect(comum.data).toStrictEqual(dosControles);
  });

  it("preserva a amostra histórica do Tinker e mantém o replay comum no mesmo endereço", async () => {
    const raw = JSON.parse(readFileSync(new URL("../../../../../lib/dota/__fixtures__/opendota-9112676726-analisada.json", import.meta.url), "utf8"));
    const timeline = buildTimeline(sourceFromMatch(raw, new Map()));
    dados.party.mockResolvedValue({ kind: "placar", scoreboard: { timeline } });
    const historico = (search: Parameters<typeof abrir>[1]) => viewer(search, "9112676726");
    dados.relatorioOn.mockClear();
    const planos = await historico({ origem: "planos" });
    expect(planos).toMatchObject({ backHref: "/planos#bp-relatorio", initialT: 481, initialHero: 0, reserva: true, showOwnReport: true });
    expect(planos.momentos).toHaveLength(2);
    expect(await historico({ origem: "amostra", t: "580", heroi: "0" }))
      .toMatchObject({ backHref: "/minhas-partidas", initialT: 580, initialHero: 0, momentos: planos.momentos, reserva: true, showOwnReport: true });
    expect(await historico({ t: "580", heroi: "0" })).toMatchObject({ initialT: 580, initialHero: 0, momentos: undefined, reserva: false, showOwnReport: false });
    expect(await historico({ origem: "amostra", t: "170", heroi: "5" }))
      .toMatchObject({ backHref: "/minhas-partidas", initialT: 170, initialHero: 5, momentos: undefined, reserva: false, showOwnReport: false });
    expect(dados.relatorioOn).toHaveBeenCalledTimes(2); // Só nas duas entradas do relatório guiado.

    dados.relatorioOn.mockResolvedValueOnce(false);
    expect(await historico({ origem: "planos" })).toMatchObject({ momentos: planos.momentos, showOwnReport: false });
    dados.relatorioOn.mockRejectedValueOnce(new Error("chave indisponível"));
    expect(await historico({ origem: "planos" })).toMatchObject({ momentos: planos.momentos, showOwnReport: false });
  });

  it("não muda o voltar do replay comum nem aceita destino na query", async () => {
    dados.party.mockResolvedValue(placar);
    expect((await abrir(id, {})).props.backHref).toBe("/partidas?tipo=party");
    expect((await abrir(id, { origem: "https://example.invalid" })).props.backHref).toBe("/partidas?tipo=party");
    expect((await abrir(id, { origem: ["amostra", "qualquer"] })).props.backHref).toBe("/partidas?tipo=party");
    expect((await abrir("123456789", { origem: "amostra" })).props.backHref).toBe("/partidas?tipo=party");
  });

  it("volta à seção do relatório de Planos sem alterar outros replays", async () => {
    dados.party.mockResolvedValue(null);
    dados.ranked.mockResolvedValue(placar);
    const link = replayUrl(id, { origem: "planos" });
    const url = new URL(link, "https://example.invalid");
    expect((await abrir(id, Object.fromEntries(url.searchParams))).props.backHref).toBe("/planos#bp-relatorio");
    expect((await abrir("123456789", { origem: "planos" })).props.backHref).toBe("/me?tab=conta");
    expect((await abrir(id, { origem: ["planos", "amostra"] })).props.backHref).toBe("/me?tab=conta");
  });

  it("preserva a seção de Planos nos três idiomas para a partida localizada como party no site", async () => {
    dados.party.mockResolvedValue(placar);
    dados.ranked.mockResolvedValue(null);
    const url = new URL(replayUrl(id, { origem: "planos" }), "https://example.invalid");
    for (const [locale, expected] of [["pt", "/planos#bp-relatorio"], ["en", "/plans#bp-relatorio"], ["es", "/planes#bp-relatorio"]] as const) {
      dados.locale.mockResolvedValueOnce(locale);
      const { props } = await abrir(id, Object.fromEntries(url.searchParams));
      expect(localizePath(props.backHref, locale)).toBe(expected);
    }
  });

  it("também retorna à demonstração quando a partida é resolvida como ranked", async () => {
    dados.party.mockResolvedValue(null);
    dados.ranked.mockResolvedValue(placar);
    expect((await abrir(id, { origem: "amostra" })).props.backHref).toBe("/minhas-partidas");
    expect((await abrir(id, {})).props.backHref).toBe("/me?tab=conta");
  });
});

describe("canônico do replay editorial", () => {
  it.each([EXEMPLO_PUBLICO_RELATORIO.id, "9112676726"])("retém uma URL estável para %s sem fixar minuto, herói ou origem", async id => {
    const metadata = await generateMetadata({ params: Promise.resolve({ id }) });
    expect(metadata.alternates?.canonical).toBe(`/partida/historico/${id}/replay`);
  });

  it("não muda a indexação declarada dos outros replays", async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ id: "123" }) });
    expect(metadata.alternates).toBeUndefined();
    expect(metadata.robots).toBeUndefined();
  });
});
