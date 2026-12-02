import { describe, expect, it } from "vitest";
import {
  AVISO_LISTA,
  META_LIGA,
  aplicarVoto,
  chaveDoVoto,
  entrarNaLista,
  estadoParaQuemVe,
  isResposta,
  lerIdDoAparelho,
  lerQuemQuerJogar,
  naListaDeQuemVe,
  progressoDaMeta,
  sairDaLista,
  votoDeQuemVe,
  type EnqueteEstado,
} from "./liga";

const USER = "6b0f4e8a-1d2c-4b3a-9e8f-0a1b2c3d4e5f";
const APARELHO = "0f9e8d7c-6b5a-4c3d-8e2f-1a0b9c8d7e6f";
// Mesmo padrão do check de voter_key na migration 180.
const CHECK_DA_MIGRATION = /^[ud]:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("progressoDaMeta", () => {
  it("arredonda para baixo: nunca mostra mais do que tem", () => {
    expect(progressoDaMeta(1)).toBe(2);
    expect(progressoDaMeta(49)).toBe(98);
    expect(progressoDaMeta(1, 3)).toBe(33);
    expect(progressoDaMeta(2, 3)).toBe(66);
  });

  it("vai de 0 a 100 e para na meta", () => {
    expect(progressoDaMeta(0)).toBe(0);
    expect(progressoDaMeta(META_LIGA)).toBe(100);
    expect(progressoDaMeta(73)).toBe(100);
    expect(progressoDaMeta(-4)).toBe(0);
    expect(progressoDaMeta(10, 0)).toBe(0);
  });

  it("a meta é 50", () => {
    expect(META_LIGA).toBe(50);
  });
});

describe("aplicarVoto", () => {
  const admin: EnqueteEstado = { minha: null, sim: 10, talvez: 4, nao: 2, naLista: false };
  const jogador: EnqueteEstado = { minha: null, sim: 10, talvez: null, nao: null, naLista: false };

  it("primeiro voto soma na resposta escolhida", () => {
    expect(aplicarVoto(admin, "sim")).toEqual({ minha: "sim", sim: 11, talvez: 4, nao: 2, naLista: false });
    expect(aplicarVoto(admin, "nao")).toEqual({ minha: "nao", sim: 10, talvez: 4, nao: 3, naLista: false });
  });

  it("trocar a resposta tira de uma e põe na outra", () => {
    const votou = aplicarVoto(admin, "sim");
    expect(aplicarVoto(votou, "talvez")).toEqual({ minha: "talvez", sim: 10, talvez: 5, nao: 2, naLista: false });
  });

  it("repetir a mesma resposta não conta de novo", () => {
    const votou = aplicarVoto(jogador, "sim");
    expect(aplicarVoto(votou, "sim")).toBe(votou);
  });

  it("quem não é admin continua sem Talvez e Não", () => {
    expect(aplicarVoto(jogador, "talvez")).toEqual({ minha: "talvez", sim: 10, talvez: null, nao: null, naLista: false });
    expect(aplicarVoto({ ...jogador, minha: "sim", sim: 11 }, "nao")).toEqual({ minha: "nao", sim: 10, talvez: null, nao: null, naLista: false });
  });

  it("nunca fica negativo", () => {
    expect(aplicarVoto({ minha: "sim", sim: 0, talvez: 0, nao: 0, naLista: false }, "nao")).toEqual({ minha: "nao", sim: 0, talvez: 0, nao: 1, naLista: false });
  });
});

describe("estadoParaQuemVe", () => {
  const contagem = { sim: 12, talvez: 5, nao: 3 };

  it("o admin vê os três totais", () => {
    expect(estadoParaQuemVe(contagem, "sim", true)).toEqual({ minha: "sim", sim: 12, talvez: 5, nao: 3, naLista: false });
  });

  it("os demais veem só o Sim", () => {
    expect(estadoParaQuemVe(contagem, null, false)).toEqual({ minha: null, sim: 12, talvez: null, nao: null, naLista: false });
  });
});

describe("chave do voto e aparelho", () => {
  it("conta e aparelho têm prefixos diferentes e passam no check do banco", () => {
    expect(chaveDoVoto({ userId: USER })).toBe(`u:${USER}`);
    expect(chaveDoVoto({ aparelhoId: APARELHO })).toBe(`d:${APARELHO}`);
    expect(chaveDoVoto({ userId: USER })).toMatch(CHECK_DA_MIGRATION);
    expect(chaveDoVoto({ aparelhoId: APARELHO })).toMatch(CHECK_DA_MIGRATION);
  });

  it("aceita só id de aparelho no formato certo", () => {
    expect(lerIdDoAparelho(APARELHO)).toBe(APARELHO);
    expect(lerIdDoAparelho(undefined)).toBeNull();
    expect(lerIdDoAparelho("")).toBeNull();
    expect(lerIdDoAparelho("abc")).toBeNull();
    expect(lerIdDoAparelho(APARELHO.toUpperCase())).toBeNull();
    expect(lerIdDoAparelho(`${APARELHO}' or 1=1`)).toBeNull();
  });

  it("um id criado pelo navegador passa no formato", () => {
    expect(lerIdDoAparelho(crypto.randomUUID())).not.toBeNull();
  });
});

describe("votoDeQuemVe", () => {
  const conta = chaveDoVoto({ userId: USER });
  const aparelho = chaveDoVoto({ aparelhoId: APARELHO });

  it("o voto da conta vale mais que o do aparelho", () => {
    const linhas = [
      { voter_key: aparelho, answer: "nao" },
      { voter_key: conta, answer: "sim" },
    ];
    expect(votoDeQuemVe(linhas, conta, aparelho)).toBe("sim");
  });

  it("sem voto da conta, vale o que o aparelho deu antes de entrar", () => {
    expect(votoDeQuemVe([{ voter_key: aparelho, answer: "talvez" }], conta, aparelho)).toBe("talvez");
  });

  it("sem voto nenhum, ou com resposta estranha, fica sem voto", () => {
    expect(votoDeQuemVe([], conta, aparelho)).toBeNull();
    expect(votoDeQuemVe([{ voter_key: conta, answer: "talvez sim" }], conta, null)).toBeNull();
    expect(votoDeQuemVe([{ voter_key: aparelho, answer: "sim" }], null, null)).toBeNull();
  });

  it("reconhece só as três respostas", () => {
    expect(["sim", "talvez", "nao"].every(isResposta)).toBe(true);
    expect(isResposta("não")).toBe(false);
    expect(isResposta(1)).toBe(false);
  });
});

describe("lista pública de quem quer jogar", () => {
  const conta = chaveDoVoto({ userId: USER });
  const aparelho = chaveDoVoto({ aparelhoId: APARELHO });
  const vazio: EnqueteEstado = { minha: null, sim: 7, talvez: null, nao: null, naLista: false };

  it("o Sim logado, dado com o aviso na tela, põe na lista; o do visitante não", () => {
    expect(aplicarVoto(vazio, "sim", true)).toEqual({ minha: "sim", sim: 8, talvez: null, nao: null, naLista: true });
    expect(aplicarVoto(vazio, "sim", false).naLista).toBe(false);
    expect(aplicarVoto(vazio, "sim").naLista).toBe(false);
  });

  it("trocar o Sim por outra resposta tira da lista", () => {
    const naLista = aplicarVoto(vazio, "sim", true);
    expect(aplicarVoto(naLista, "talvez", true)).toEqual({ minha: "talvez", sim: 7, talvez: null, nao: null, naLista: false });
  });

  it("quem votou Sim antes do aviso entra na lista com um clique, sem contar de novo", () => {
    const antigo: EnqueteEstado = { ...vazio, minha: "sim", sim: 8 };
    expect(entrarNaLista(antigo)).toEqual({ ...antigo, naLista: true });
    expect(entrarNaLista({ ...vazio, minha: "nao" })).toEqual({ ...vazio, minha: "nao" });
  });

  it("tirar o nome mantém o voto e a contagem", () => {
    const naLista: EnqueteEstado = { ...vazio, minha: "sim", sim: 8, naLista: true };
    expect(sairDaLista(naLista)).toEqual({ ...naLista, naLista: false });
  });

  it("o estado só marca a lista para quem votou Sim", () => {
    expect(estadoParaQuemVe({ sim: 3, talvez: 0, nao: 0 }, "sim", false, true).naLista).toBe(true);
    expect(estadoParaQuemVe({ sim: 3, talvez: 0, nao: 0 }, "talvez", false, true).naLista).toBe(false);
  });

  it("está na lista quem tem o aceite gravado no voto Sim da conta", () => {
    const aceite = "2026-12-02T12:00:00.000Z";
    expect(naListaDeQuemVe([{ voter_key: conta, answer: "sim", lista_publica_em: aceite }], conta)).toBe(true);
    expect(naListaDeQuemVe([{ voter_key: conta, answer: "sim", lista_publica_em: null }], conta)).toBe(false);
    expect(naListaDeQuemVe([{ voter_key: conta, answer: "talvez", lista_publica_em: aceite }], conta)).toBe(false);
    expect(naListaDeQuemVe([{ voter_key: aparelho, answer: "sim", lista_publica_em: aceite }], conta)).toBe(false);
    expect(naListaDeQuemVe([{ voter_key: conta, answer: "sim", lista_publica_em: aceite }], null)).toBe(false);
  });

  it("a linha da lista fica só com nick e foto, e foto só https", () => {
    expect(
      lerQuemQuerJogar([
        { nick: " PeterPPA ", foto: "https://avatars.steamstatic.com/x_full.jpg", email: "nao@deve.sair" },
        { nick: "Sem foto", foto: null },
        { nick: "Foto estranha", foto: "javascript:alert(1)" },
        { nick: "   ", foto: "https://x" },
        null,
        "lixo",
      ])
    ).toEqual([
      { nick: "PeterPPA", foto: "https://avatars.steamstatic.com/x_full.jpg" },
      { nick: "Sem foto", foto: null },
      { nick: "Foto estranha", foto: null },
    ]);
    expect(lerQuemQuerJogar(null)).toEqual([]);
  });

  it("a versão do aviso passa no check da migration 260", () => {
    expect(AVISO_LISTA).toMatch(/^[a-z0-9-]{1,40}$/);
  });
});
