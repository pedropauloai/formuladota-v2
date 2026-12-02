import { describe, expect, it } from "vitest";
import { motivoSugerido } from "./sugestao";

describe("motivo sugerido ao admin", () => {
  it("é o que mais aparece entre denúncias e evidências", () => {
    expect(motivoSugerido(["afk", "comunicacao_toxica", "comunicacao_toxica", "abandono"])).toBe("comunicacao_toxica");
  });

  it("no empate, vale a ordem da lista de motivos (abandono antes de AFK)", () => {
    expect(motivoSugerido(["afk", "abandono"])).toBe("abandono");
  });

  it("sem nada pendente, atrapalhar o time", () => {
    expect(motivoSugerido([])).toBe("atrapalhar");
  });
});
