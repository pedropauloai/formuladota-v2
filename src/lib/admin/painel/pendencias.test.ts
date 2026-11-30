import { describe, expect, it } from "vitest";
import { pendenciasDe } from "./pendencias";
import type { Operacao } from "./tipos";

const VAZIO: Operacao = {
  fila: { pessoas: 0, partidas: 0 },
  jogadas: 0,
  lives: { quantas: 0, minutos: 0, partidas: 0 },
  pendencias: { sem_aviso: 0, sem_entrega: 0, pix_aberto: 0 },
  agenda: { proximas: 0, proxima_em: null },
};

describe("pendenciasDe", () => {
  it("sem nada esperando, a lista vem vazia", () => {
    expect(pendenciasDe(VAZIO)).toEqual([]);
  });

  it("o que precisa do PPA vem antes do que é compromisso marcado", () => {
    const itens = pendenciasDe({
      ...VAZIO,
      fila: { pessoas: 1, partidas: 2 },
      pendencias: { sem_aviso: 1, sem_entrega: 2, pix_aberto: 1 },
      agenda: { proximas: 1, proxima_em: "2026-12-02T22:00:00Z" },
    });
    expect(itens.map((i) => i.chave)).toEqual(["sem_aviso", "sem_entrega", "fila", "agenda", "pix_aberto"]);
    expect(itens.map((i) => i.tom)).toEqual(["acao", "acao", "info", "info", "info"]);
  });

  it("os textos contam no singular e no plural", () => {
    const itens = pendenciasDe({ ...VAZIO, fila: { pessoas: 1, partidas: 2 }, pendencias: { sem_aviso: 0, sem_entrega: 2, pix_aberto: 0 } });
    expect(itens[0]?.texto).toBe("2 pedidos pagos sem entrega marcada");
    expect(itens[1]?.texto).toBe("1 pessoa na fila com 2 partidas a jogar");
  });

  it("a sessão marcada mostra o dia e a hora de Brasília", () => {
    const [agenda] = pendenciasDe({ ...VAZIO, agenda: { proximas: 2, proxima_em: "2026-12-02T22:00:00Z" } });
    expect(agenda?.texto).toMatch(/^2 sessões marcadas, a próxima .*02\/12.*19:00/);
    expect(agenda?.href).toBe("/admin/loja/agenda");
  });

  it("o Pix aberto leva aos pedidos esperando pagamento na auditoria", () => {
    const [pix] = pendenciasDe({ ...VAZIO, pendencias: { sem_aviso: 0, sem_entrega: 0, pix_aberto: 3 } });
    expect(pix?.href).toBe("/admin/loja/compras?aba=pedidos&status=pendente");
  });
});
