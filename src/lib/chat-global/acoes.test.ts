import { describe, expect, it } from "vitest";
import { acoesDaMensagemGlobal } from "./acoes";

describe("o que cada um faz numa mensagem do global", () => {
  it("visitante só copia e vê o perfil", () => {
    expect(acoesDaMensagemGlobal({ eu: null, souAdmin: false, autor: "a" })).toEqual(["copiar", "perfil"]);
  });

  it("logado denuncia a mensagem de outra pessoa, não a própria", () => {
    expect(acoesDaMensagemGlobal({ eu: "b", souAdmin: false, autor: "a" })).toEqual(["copiar", "perfil", "denunciar"]);
    expect(acoesDaMensagemGlobal({ eu: "a", souAdmin: false, autor: "a" })).toEqual(["copiar", "perfil"]);
  });

  it("o admin apaga qualquer uma e silencia quem não é ele", () => {
    expect(acoesDaMensagemGlobal({ eu: "adm", souAdmin: true, autor: "a" })).toEqual(["copiar", "perfil", "apagar", "silenciar", "denunciar"]);
    expect(acoesDaMensagemGlobal({ eu: "adm", souAdmin: true, autor: "adm" })).toEqual(["copiar", "perfil", "apagar"]);
  });
});
