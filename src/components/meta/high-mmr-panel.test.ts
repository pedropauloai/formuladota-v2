import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import pt from "../../../messages/pt.json";
import { HighMmrPanel } from "./high-mmr-panel";

const getSample = vi.hoisted(() => vi.fn());
vi.mock("@/lib/dota/meta/high-mmr-server", () => ({ getHighMmr: getSample }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => createTranslator({ locale: "pt-BR", messages: pt.meta.highMmr }),
}));

describe("amostra 7.000+ no período exibido do Meta", () => {
  beforeEach(() => {
    getSample.mockReset().mockResolvedValue({ patch: "7.42a", total: 708, withPositions: 569 });
  });

  it.each([
    { kind: "recent", patch: null },
    { kind: "previous", patch: "7.42" },
    { kind: "patch", patch: null },
  ] as const)("não consulta nem exibe o total do patch em $kind / $patch", async (period) => {
    expect(await HighMmrPanel({ period })).toBeNull();
    expect(getSample).not.toHaveBeenCalled();
  });

  it("não reaproveita a contagem de outro patch durante a virada", async () => {
    expect(await HighMmrPanel({ period: { kind: "patch", patch: "7.42b" } })).toBeNull();
  });

  it("mantém a amostra do patch correspondente sem confundir o total com as funções validadas", async () => {
    const panel = await HighMmrPanel({ period: { kind: "patch", patch: "7.42a" } });
    const html = renderToStaticMarkup(panel);
    expect(html).toContain("708 partidas confirmadas");
    expect(html).toContain('data-meta-7000-role-sample="569"');
    expect(html).toContain(pt.meta.highMmr.inlineNote);
  });
});
