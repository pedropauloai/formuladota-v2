import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { LiveDaPessoa, PedidoLive } from "@/lib/analise/live-server";

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: messages } = await import("../../../messages/pt.json");
  return {
    getTranslations: async () => createTranslator({ locale: "pt", messages, namespace: "minhasPartidas" }),
    getLocale: async () => "pt",
  };
});
vi.mock("@/components/v2", () => ({ Panel: "section", plate: () => "", textLink: "" }));
vi.mock("./live-pedir", () => ({ PedirNaLive: "button" }));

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
    expect(html).toContain("Você já tem um pedido na fila da live.");
    expect(html).not.toContain("nota da outra partida");
  });

  const janela = { inicio: "2026-12-02T01:15:00Z", fim: "2027-01-01T01:15:00Z", indice: 1, total: 12 };

  it("mostra o fim do ciclo em horário de Brasília, mesmo se já virou o ano em UTC", async () => {
    const disponivel = { ...live, pode: true, bloqueio: null, pedidos: [], janela, janelaAberta: true };
    const html = renderToStaticMarkup(await EstadoDaLive({ live: disponivel }));
    expect(html).toContain("Disponível até 31/12, às 22:15 (Brasília)");
  });

  it("mostra o próximo horário se ainda há outro ciclo no período pago", async () => {
    const html = renderToStaticMarkup(await EstadoDaLive({ live: { ...live, janela, janelaAberta: true } }));
    expect(html).toContain("Próximo pedido a partir de 31/12, às 22:15 (Brasília)");
  });

  it.each([1, 12])("omite a próxima análise sem outro ciclo coberto (total: %i)", async (total) => {
    const final = { ...janela, indice: total, total };
    const html = renderToStaticMarkup(await EstadoDaLive({ live: { ...live, janela: final, janelaAberta: true } }));
    expect(html).toContain("Você já usou a análise deste ciclo.");
    expect(html).not.toContain("Próximo pedido");
  });

  it("não anuncia o início de um ciclo no passado durante a folga do cartão", async () => {
    const html = renderToStaticMarkup(await EstadoDaLive({ live: { ...live, janela, janelaAberta: false } }));
    expect(html).not.toContain("31/12");
    expect(html).not.toContain("Próximo pedido");
  });
});
