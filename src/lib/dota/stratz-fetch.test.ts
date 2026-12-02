import { afterEach, describe, expect, it, vi } from "vitest";
import { StratzError, fetchStratzReplay } from "./stratz-fetch";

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
