import { describe, expect, it } from "vitest";
import { rolagemCentral } from "./rolagem-central";

describe("reserva de foco do painel central", () => {
  it("deixa a apresentação de Minhas partidas rolar à frente do HUD", () => {
    const { reserva, altura } = rolagemCentral("/minhas-partidas", true);
    expect(reserva).toContain("pb-[var(--report-hud-clearance)]");
    expect(reserva).toContain("scroll-pb-[var(--report-hud-clearance)]");
    expect(altura).toBe("min-h-full");
  });

  it("reserva o mesmo espaço para a amostra guiada sem mudar a rota do replay", () => {
    const rota = "/partida/historico/9112676726/replay";
    expect(rolagemCentral(rota, true, true)).toEqual(rolagemCentral("/minhas-partidas", true));
    expect(rolagemCentral(rota, false, true)).toEqual({ reserva: "", altura: "h-full" });
  });

  it.each(["/partida/historico/9112676726/replay", "/", "/planos", "/minhas-partidas/123", undefined])(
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
