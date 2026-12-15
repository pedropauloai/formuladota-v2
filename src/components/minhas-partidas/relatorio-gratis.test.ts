import { beforeEach, describe, expect, it, vi } from "vitest";

const stubs = vi.hoisted(() => ({
  pedir: vi.fn(),
  erro: vi.fn(),
  push: vi.fn(),
}));

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState: () => [null, stubs.erro],
  useTransition: () => [false, (fn: () => Promise<void>) => fn()],
}));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: stubs.push }) }));
vi.mock("@/components/v2", () => ({ plate: () => "" }));
vi.mock("@/app/minhas-partidas/actions", () => ({ pedirRelatorioGratis: stubs.pedir }));

import { RelatorioGratis } from "./relatorio-gratis";

async function clicar() {
  const view = RelatorioGratis({ rotulo: "Gerar", nota: "Um por pessoa", semRanked: "Sem ranked", falhou: "Tente de novo" });
  await view.props.children[0].props.onClick();
}

describe("retorno ao pedir relatório grátis", () => {
  beforeEach(() => vi.resetAllMocks());

  it("permite tentar novamente quando a ação não retorna", async () => {
    stubs.pedir.mockRejectedValue(new Error("rede interrompida"));
    await clicar();
    expect(stubs.erro.mock.calls).toEqual([[null], ["Tente de novo"]]);
    expect(stubs.push).not.toHaveBeenCalled();
  });

  it("mantém a orientação específica quando não encontra ranked pública", async () => {
    stubs.pedir.mockResolvedValue({ ok: false, motivo: "sem_ranked" });
    await clicar();
    expect(stubs.erro.mock.calls).toEqual([[null], ["Sem ranked"]]);
    expect(stubs.push).not.toHaveBeenCalled();
  });

  it("preserva a navegação ao relatório gerado", async () => {
    stubs.pedir.mockResolvedValue({ ok: true, id: "123" });
    await clicar();
    expect(stubs.erro.mock.calls).toEqual([[null]]);
    expect(stubs.push).toHaveBeenCalledExactlyOnceWith("/minhas-partidas/123");
  });
});
