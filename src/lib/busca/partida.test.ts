import { describe, expect, it } from "vitest";
import { idDaPartida } from "./partida";

describe("ID da partida colado na busca", () => {
  it("o número da Valve sozinho, com ou sem espaço em volta", () => {
    expect(idDaPartida("8873698944")).toBe("8873698944");
    expect(idDaPartida("  8873698944 ")).toBe("8873698944");
    expect(idDaPartida("887369894")).toBe("887369894");
  });

  it("número curto ou longo demais não é partida (pode ser um nick)", () => {
    expect(idDaPartida("123456")).toBeNull();
    expect(idDaPartida("1337")).toBeNull();
    expect(idDaPartida("1234567890123")).toBeNull();
  });

  it("número com letra no meio não é partida", () => {
    expect(idDaPartida("88736a8944")).toBeNull();
    expect(idDaPartida("tinker")).toBeNull();
    expect(idDaPartida("")).toBeNull();
  });

  it("o endereço do OpenDota, do STRATZ, do Dotabuff e do próprio placar", () => {
    expect(idDaPartida("https://www.opendota.com/matches/8873698944")).toBe("8873698944");
    expect(idDaPartida("https://stratz.com/matches/8873698944?tab=builds")).toBe("8873698944");
    expect(idDaPartida("https://www.dotabuff.com/matches/8873698944/builds")).toBe("8873698944");
    expect(idDaPartida("www.formuladota.com.br/partida/historico/8873698944")).toBe("8873698944");
    expect(idDaPartida("https://www.formuladota.com.br/partida/8873698944#placar")).toBe("8873698944");
  });

  it("endereço sem partida não vira partida", () => {
    expect(idDaPartida("https://www.opendota.com/players/123456789")).toBeNull();
    expect(idDaPartida("https://stratz.com/matches/abc")).toBeNull();
  });
});
