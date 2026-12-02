import { describe, expect, it } from "vitest";
import { abaAtiva, montarAbas, naoLidasDoBotao } from "./abas";

const dm = { userId: "u1", name: "Amigo", avatar: null };

describe("as abas do chat", () => {
  it("a Global vem primeiro, depois o Grupo, a Sala e cada conversa", () => {
    const abas = montarAbas({ global: true, party: true, lobby: true, dms: [dm] });
    expect(abas.map((a) => a.id)).toEqual(["global", "party", "lobby", "dm:u1"]);
    expect(abas.find((a) => a.id === "dm:u1")).toMatchObject({ tipo: "dm", rotulo: "Amigo", fechavel: true });
    expect(abas.filter((a) => a.fechavel).map((a) => a.id)).toEqual(["dm:u1"]);
  });

  it("sem a chave do global, ficam as abas de hoje", () => {
    expect(montarAbas({ global: false, party: true, lobby: false, dms: [dm] }).map((a) => a.id)).toEqual(["party", "dm:u1"]);
  });

  it("o Grupo só aparece com grupo ou party", () => {
    expect(montarAbas({ global: true, party: false, lobby: false, dms: [] }).map((a) => a.id)).toEqual(["global"]);
  });

  it("a ativa é a escolhida enquanto existir; senão, a primeira (a Global)", () => {
    const abas = montarAbas({ global: true, party: true, lobby: false, dms: [dm] });
    expect(abaAtiva(abas, null)).toBe("global");
    expect(abaAtiva(abas, "dm:u1")).toBe("dm:u1");
    expect(abaAtiva(abas, "lobby")).toBe("global");
    expect(abaAtiva([], "global")).toBeNull();
  });

  it("o número do botão recolhido soma as conversas da pessoa, sem a Global", () => {
    expect(naoLidasDoBotao({ global: 12, party: 2, "dm:u1": 1 })).toBe(3);
    expect(naoLidasDoBotao({ global: 5 })).toBe(0);
  });
});
