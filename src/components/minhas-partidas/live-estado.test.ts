import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { LiveDaPessoa, PedidoLive } from "@/lib/analise/live-server";

vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, getLocale: async () => "pt" }));
vi.mock("@/components/v2", () => ({ Panel: "section", plate: () => "", textLink: "" }));
vi.mock("./live-pedir", () => ({ PedirNaLive: "button" }));
vi.mock("./comum", () => ({ diaMes: () => "14/12", hora: () => "12h", nomeDoHeroiNa: () => "Herói" }));

import { EstadoDaLive } from "./live-estado";

const data = "2026-12-14T00:00:00Z";
const anterior: PedidoLive = {
  id: "pedido-um", userId: "pessoa-ficticia", dotaMatchId: 101, fonte: "ranked", heroiId: null,
  vitoria: null, rankTier: null, nota: null, status: "analisada", periodoInicio: data, periodoFim: data,
  vodUrl: "https://example.invalid/vod-anterior", motivo: null, decididoEm: data, criadoEm: data,
};
const recente: PedidoLive = {
  ...anterior, id: "pedido-dois", dotaMatchId: 202, vodUrl: "https://example.invalid/vod-recente",
};
const live: LiveDaPessoa = {
  pode: false, bloqueio: "periodo_usado", janela: null, janelaAberta: false, pedidos: [recente, anterior],
};

describe("análise na live no histórico e no relatório", () => {
  it("mantém o VOD mais recente no histórico geral", async () => {
    const html = renderToStaticMarkup(await EstadoDaLive({ live }));
    expect(html).toContain(recente.vodUrl);
    expect(html).not.toContain(anterior.vodUrl);
  });

  it("apresenta o VOD certo em um relatório anterior", async () => {
    const html = renderToStaticMarkup(await EstadoDaLive({ live, pedidoDaPartida: anterior }));
    expect(html).toContain(anterior.vodUrl);
    expect(html).not.toContain(recente.vodUrl);
  });

  it("não põe VOD de outra partida em relatório sem pedido", async () => {
    const html = renderToStaticMarkup(await EstadoDaLive({ live, pedidoDaPartida: null }));
    expect(html).not.toContain("data-live-vod");
  });

  it("explica por que não dá para pedir se outra partida está na fila", async () => {
    const fila: LiveDaPessoa = { ...live, bloqueio: "pedido_aberto", pedidos: [{ ...recente, status: "na_fila", nota: "nota da outra partida" }] };
    const html = renderToStaticMarkup(await EstadoDaLive({ live: fila, pedidoDaPartida: null }));
    expect(html).toContain("liveErroAberto");
    expect(html).not.toContain("nota da outra partida");
  });
});
