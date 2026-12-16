import { describe, expect, it } from "vitest";
import { rolagemCentral } from "./rolagem-central";

describe("reserva de foco do painel central", () => {
  it("deixa a apresentação de Minhas partidas rolar à frente do HUD", () => {
    const { reserva, altura } = rolagemCentral("/minhas-partidas", true);
    expect(reserva).toContain("pb-[var(--report-hud-clearance)]");
    expect(reserva).toContain("scroll-pb-[var(--report-hud-clearance)]");
    expect(altura).toBe("min-h-full");
  });

  it.each(["/", "/planos", "/minhas-partidas/123", undefined])(
    "não altera a altura nem a margem de foco nas outras rotas (%s)",
    (rota) => {
      expect(rolagemCentral(rota, true)).toEqual({
        reserva: "pb-[80px] xl:pb-[96px] 2xl:pb-[112px]",
        altura: "h-full",
      });
    },
  );

  it("não reserva espaço quando o dock está escondido", () => {
    expect(rolagemCentral("/minhas-partidas", false)).toEqual({ reserva: "", altura: "h-full" });
  });
});
