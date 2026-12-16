import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { RelatorioPartida } from "@/lib/analise/relatorio/tipos";
import { RelatorioView } from "./relatorio-view";

vi.mock("next-intl", () => ({ useLocale: () => "pt" }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "pt",
  getTranslations: async () => (key: string, values?: Record<string, string>) => key === "verFichaHeroi"
    ? "Ver ficha de " + values?.heroi + " no Meta"
    : key,
}));

const partida: RelatorioPartida["partida"] = {
  id: "1234567890", fonte: "ranked", heroiId: 34, posicao: 2, funcao: "core", faixa: "la",
  vitoria: true, duracaoS: 1800, analisada: true, nota: null, kda: [0, 0, 0], gpm: null, xpm: null,
};
async function render(alterar: Partial<typeof partida> = {}) {
  return renderToStaticMarkup(await RelatorioView({
    relatorio: {
      versao: 1,
      partida: { ...partida, ...alterar },
      resumo: { acertos: [], erros: [], tarefa: { regra: "manter", texto: "Repetir a rotina na próxima partida." } },
      constatacoes: [],
    },
    mostrarAssinar: false,
  }));
}

describe("próxima ação no relatório da partida", () => {
  it("abre o painel diretamente apenas em uma partida analisada", async () => {
    const html = await render();
    expect(html).toContain('aria-label="replayReport"');
    expect(html).toContain('aria-expanded="true"');
    expect(await render({ analisada: false })).not.toContain('aria-label="replayReport"');
  });

  it("leva à ficha do mesmo herói e posição, sem transportar a faixa nem a partida", async () => {
    const html = await render();
    expect(html).toContain('href="/meta/tinker?position=2"');
    expect(html).toContain("Ver ficha de Tinker no Meta");
    expect(html).not.toContain("faixa=");
    expect(html).not.toMatch(/href="\/meta\/[^"]*1234567890/);
  });

  it("mantém o herói sem filtro se a posição não for conhecida", async () => {
    expect(await render({ posicao: 0 })).toContain('href="/meta/tinker"');
  });

  it("mantém o destino genérico para herói fora do catálogo", async () => {
    const html = await render({ heroiId: -1 });
    expect(html).toContain('href="/meta"');
    expect(html).not.toContain("Ver ficha de ");
  });
});
