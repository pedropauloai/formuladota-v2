import { describe, expect, it } from "vitest";
import { paidAtProblem, parseReais, paymentMethodLabel, pixForaInfo, suggestMatches } from "./pix-fora";

describe("parseReais", () => {
  it("aceita vírgula ou ponto nos centavos, com ou sem R$", () => {
    expect(parseReais("52,50")).toBe(5250);
    expect(parseReais("52.50")).toBe(5250);
    expect(parseReais("R$ 52,50")).toBe(5250);
    expect(parseReais(" 52,5 ")).toBe(5250);
    expect(parseReais("0,99")).toBe(99);
  });

  it("valor inteiro vira reais cheios", () => {
    expect(parseReais("52")).toBe(5200);
    expect(parseReais("120")).toBe(12000);
  });

  it("separador de milhar com três dígitos depois, nos dois jeitos", () => {
    expect(parseReais("1.500")).toBe(150000);
    expect(parseReais("1.234,56")).toBe(123456);
    expect(parseReais("1,234.56")).toBe(123456);
  });

  it("recusa o que não é valor", () => {
    for (const text of ["", " ", "R$", "abc", "-5", "52,", ",50", "52,505", "1.2.3", "5 2", "1e3"]) expect(parseReais(text)).toBeNull();
  });
});

describe("suggestMatches", () => {
  const loja = { priceCents: 1500, volumeMin: 10, volumePriceCents: 1200 };

  it("arredonda para baixo pelo preço da partida", () => {
    expect(suggestMatches(5250, loja)).toBe(3);
    expect(suggestMatches(1500, loja)).toBe(1);
    expect(suggestMatches(10499, loja)).toBe(6);
  });

  it("a partir do mínimo de volume, usa o preço do pacote, como a loja", () => {
    expect(suggestMatches(12000, loja)).toBe(10);
    expect(suggestMatches(13500, loja)).toBe(11);
    expect(suggestMatches(11900, loja)).toBe(7);
    expect(suggestMatches(12000, { ...loja, volumeMin: null, volumePriceCents: null })).toBe(8);
  });

  it("não passa de 200 partidas (o teto de uma reserva), e o valor que não paga uma devolve zero", () => {
    expect(suggestMatches(30000, loja)).toBe(25);
    expect(suggestMatches(500000, loja)).toBe(200);
    expect(suggestMatches(1000, loja)).toBe(0);
  });

  it("o LivePix de R$ 500 do Nunca desís paga 41 partidas pelo preço de volume (01/12/2026)", () => {
    expect(suggestMatches(50000, loja)).toBe(41);
  });

  it("sem preço da loja, não sugere", () => {
    expect(suggestMatches(5250, null)).toBe(0);
    expect(suggestMatches(5250, { ...loja, priceCents: 0 })).toBe(0);
  });
});

describe("paymentMethodLabel", () => {
  it("o Pix fora da loja leva a origem; LivePix e Pix direto pelo nome", () => {
    expect(paymentMethodLabel("pix_fora", "livepix")).toBe("Pix fora da loja (LivePix)");
    expect(paymentMethodLabel("pix_fora", "pix")).toBe("Pix fora da loja (Pix direto)");
    expect(paymentMethodLabel("pix_fora", "outro")).toBe("Pix fora da loja");
    expect(paymentMethodLabel("pix_fora")).toBe("Pix fora da loja");
  });

  it("a doação convertida em saldo aparece como doação, e não como Pix (migration 213)", () => {
    expect(paymentMethodLabel("pix_fora", "doacao")).toBe("Doação convertida");
    expect(pixForaInfo({ origem: "doacao", observacao: "LivePix de 30/11" })).toEqual({ origem: "doacao", observacao: "LivePix de 30/11" });
  });

  it("o Pix e o cartão do Mercado Pago seguem como eram", () => {
    expect(paymentMethodLabel("pix")).toBe("Pix");
    expect(paymentMethodLabel("cartao")).toBe("Cartão");
  });
});

describe("pixForaInfo", () => {
  it("lê a origem e a observação gravadas no pedido", () => {
    expect(pixForaInfo({ origem: "livepix", registrado_por: "x", observacao: "mandou na live" })).toEqual({ origem: "livepix", observacao: "mandou na live" });
  });

  it("origem desconhecida, observação vazia e details estranho viram null", () => {
    expect(pixForaInfo({ origem: "boleto", observacao: "  " })).toEqual({ origem: null, observacao: null });
    expect(pixForaInfo(null)).toEqual({ origem: null, observacao: null });
    expect(pixForaInfo("livepix")).toEqual({ origem: null, observacao: null });
  });
});

describe("paidAtProblem", () => {
  const now = Date.parse("2026-12-01T15:00:00.000Z");

  it("aceita de agora até 60 dias atrás", () => {
    expect(paidAtProblem("2026-12-01T15:00:00.000Z", now)).toBeNull();
    expect(paidAtProblem("2026-11-30T23:30:00.000Z", now)).toBeNull();
    expect(paidAtProblem("2026-10-03T15:00:00.000Z", now)).toBeNull();
  });

  it("recusa data no futuro, de mais de 60 dias e o que não é data", () => {
    expect(paidAtProblem("2026-12-01T15:10:00.000Z", now)).toMatch(/futuro/);
    expect(paidAtProblem("2026-10-01T15:00:00.000Z", now)).toMatch(/60 dias/);
    expect(paidAtProblem("ontem", now)).not.toBeNull();
  });
});
