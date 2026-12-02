import { describe, expect, it } from "vitest";
import { textoDoPedido } from "./live-aviso-texto";

describe("o aviso do pedido da análise na live no Discord", () => {
  it("diz quem pediu, a partida, o herói, o resultado e a linha que a pessoa escreveu", () => {
    const texto = textoDoPedido({ nome: "Fulano", dotaMatchId: 9112644603, heroi: "Tinker", vitoria: false, nota: "olha a minha rota até os 10" });
    expect(texto).toBe('Fulano pediu a análise da partida 9112644603 (Tinker, derrota): "olha a minha rota até os 10"');
  });

  it("sem a linha, sem o herói ou sem o resultado, só o que existe", () => {
    expect(textoDoPedido({ nome: "Fulano", dotaMatchId: 1, heroi: "Invoker", vitoria: true, nota: null })).toBe("Fulano pediu a análise da partida 1 (Invoker, vitória).");
    expect(textoDoPedido({ nome: "Fulano", dotaMatchId: 1, heroi: null, vitoria: null, nota: null })).toBe("Fulano pediu a análise da partida 1.");
  });

  it("o nome e a linha vão como texto: nada de formatação nem menção injetada", () => {
    const texto = textoDoPedido({ nome: "**Chefe**", dotaMatchId: 1, heroi: null, vitoria: null, nota: "@everyone `olha` _isso_" });
    expect(texto).toContain("\\*\\*Chefe\\*\\*");
    expect(texto).toContain("\\@everyone \\`olha\\` \\_isso\\_");
    expect(texto).not.toMatch(/(^|[^\\])@everyone/);
  });
});
