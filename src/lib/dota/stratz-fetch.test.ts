import { afterEach, describe, expect, it, vi } from "vitest";
import { StratzError, fetchStratzQuery, fetchStratzReplay } from "./stratz-fetch";

const CHAVE = "chave-secreta-de-teste";
const resposta = (status: number, corpo: string, cabecalhos: Record<string, string> = {}) =>
  new Response(corpo, { status, headers: cabecalhos });

describe("fetchStratzReplay: o motivo da recusa e uma nova tentativa na hora", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("403 duas vezes: lança com o status, o cf-mitigated e o começo do corpo, sem a chave", async () => {
    const fetchMock = vi.fn(async () => resposta(403, "<html>\n  Just a   moment...\n</html>", { "cf-mitigated": "challenge" }));
    vi.stubGlobal("fetch", fetchMock);
    const erro = await fetchStratzReplay(CHAVE, 10, 5_000, 0).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(StratzError);
    expect((erro as StratzError).status).toBe(403);
    expect((erro as StratzError).message).toBe("STRATZ respondeu 403 (cf-mitigated: challenge): <html> Just a moment... </html>");
    expect((erro as StratzError).message).not.toContain(CHAVE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("não repete uma recusa explícita de conta Steam", async () => {
    const fetchMock = vi.fn(async () => resposta(403, "You can only use one Steam Account."));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchStratzReplay(CHAVE, 10, 5_000, 0)).rejects.toMatchObject({
      status: 403, message: "STRATZ respondeu 403: You can only use one Steam Account.",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("403 e depois 200: devolve o JSON da segunda tentativa", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => resposta(403, "bloqueado"))
      .mockImplementationOnce(async () => resposta(200, JSON.stringify({ data: { match: { id: 10 } } })));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchStratzReplay(CHAVE, 10, 5_000, 0)).resolves.toEqual({ data: { match: { id: 10 } } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("503 não tenta de novo na hora: o cron tenta na próxima rodada", async () => {
    const fetchMock = vi.fn(async () => resposta(503, "fora do ar"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchStratzReplay(CHAVE, 10, 5_000, 0)).rejects.toThrow("STRATZ respondeu 503: fora do ar");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("corta o corpo longo para caber no motivo gravado", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => resposta(500, "x".repeat(500))));
    const erro = (await fetchStratzReplay(CHAVE, 10, 5_000, 0).catch((e: unknown) => e)) as StratzError;
    expect(erro.message.length).toBeLessThanOrEqual(130);
  });
});

describe("fetchStratzQuery: a consulta da ficha do herói, com a cota do dia que sobra", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("manda a consulta e devolve o corpo com o x-ratelimit-remaining-day", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
      resposta(200, JSON.stringify({ data: { heroStats: { total: [] } } }), { "x-ratelimit-remaining-day": "14321" })
    );
    vi.stubGlobal("fetch", fetchMock);
    const r = await fetchStratzQuery(CHAVE, "{ heroStats { total: stats { time } } }", 5_000, 0);
    expect(r).toEqual({ body: { data: { heroStats: { total: [] } } }, remainingDay: 14321 });
    const init = fetchMock.mock.calls[0]?.[1];
    expect(JSON.parse(String(init?.body))).toEqual({ query: "{ heroStats { total: stats { time } } }" });
  });

  it("403 da rede da Cloudflare: tenta de novo na hora, como a reprodução", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async () => resposta(403, "bloqueado"))
      .mockImplementationOnce(async () => resposta(200, JSON.stringify({ data: { player: null } })));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchStratzQuery(CHAVE, "{ player }", 5_000, 0)).resolves.toEqual({ body: { data: { player: null } }, remainingDay: null });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("erro do GraphQL sem nenhum dado vira StratzError com a mensagem dele", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => resposta(200, JSON.stringify({ errors: [{ message: "Cannot query field 'x'" }] }))));
    await expect(fetchStratzQuery(CHAVE, "{ x }", 5_000, 0)).rejects.toThrow("STRATZ GraphQL: Cannot query field 'x'");
  });
});
