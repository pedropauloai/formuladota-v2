import { describe, expect, it } from "vitest";
import { AUSENTE_MS, AVISO_AUSENTE_MS, contaAusencia, RelogioDeAusencia, tempoDeAusencia, type Leitura, type SalaDaAusencia } from "./ausencia";

const MIN = 60_000;
const livre: SalaDaAusencia = { tipo: "palco", modo: "livre", canal: true, ausente: false };
const palco: SalaDaAusencia = { ...livre, modo: "palco" };
const mentoria: SalaDaAusencia = { tipo: "mentoria", modo: "palco", canal: false, ausente: false };
const party: SalaDaAusencia = { tipo: "party", modo: "palco", canal: false, ausente: false };
const calado = (agora: number, extra: Partial<Leitura> = {}): Leitura => ({ agora, conta: true, falando: false, mutado: false, compartilhando: false, ...extra });

describe("contagem: 30 minutos sem a voz da própria pessoa captada", () => {
  it("o tempo da regra é a constante de 30 minutos", () => {
    expect(AUSENTE_MS).toBe(30 * MIN);
  });

  it("calada por 30 minutos, a pessoa vai para o Ausente; um instante antes, ainda não", () => {
    const r = new RelogioDeAusencia(0);
    expect(r.ler(calado(AUSENTE_MS - 1)).fase).not.toBe("mover");
    expect(r.ler(calado(AUSENTE_MS))).toEqual({ fase: "mover" });
  });

  it("a contagem começa na entrada, não no relógio do computador", () => {
    const r = new RelogioDeAusencia(10 * MIN);
    expect(r.ler(calado(10 * MIN + AUSENTE_MS - 1)).fase).not.toBe("mover");
    expect(r.ler(calado(10 * MIN + AUSENTE_MS))).toEqual({ fase: "mover" });
  });

  it("mudo conta como sem captação, como no Discord: a voz com o microfone mudo não zera", () => {
    const r = new RelogioDeAusencia(0);
    expect(r.ler(calado(29 * MIN + 30_000, { falando: true, mutado: true }))).toEqual({ fase: "aviso", restaMs: 30_000 });
    expect(r.ler(calado(AUSENTE_MS))).toEqual({ fase: "mover" });
  });

  it("zerar recomeça a contagem (o pedido de ir ao Ausente falhou)", () => {
    const r = new RelogioDeAusencia(0);
    r.zerar(20 * MIN);
    expect(r.ler(calado(20 * MIN + AUSENTE_MS - 1)).fase).not.toBe("mover");
    expect(r.ler(calado(20 * MIN + AUSENTE_MS))).toEqual({ fase: "mover" });
  });
});

describe("aviso um minuto antes", () => {
  it("o aviso é de um minuto", () => {
    expect(AVISO_AUSENTE_MS).toBe(MIN);
  });

  it("o aviso começa a um minuto do fim e diz quanto falta", () => {
    const r = new RelogioDeAusencia(0);
    expect(r.ler(calado(AUSENTE_MS - AVISO_AUSENTE_MS - 1))).toEqual({ fase: "contando" });
    expect(r.ler(calado(AUSENTE_MS - AVISO_AUSENTE_MS))).toEqual({ fase: "aviso", restaMs: AVISO_AUSENTE_MS });
    expect(r.ler(calado(AUSENTE_MS - 15_000))).toEqual({ fase: "aviso", restaMs: 15_000 });
  });
});

describe("falar zera a contagem", () => {
  it("quem fala no meio do aviso volta a ter 30 minutos inteiros", () => {
    const r = new RelogioDeAusencia(0);
    expect(r.ler(calado(29 * MIN + 30_000)).fase).toBe("aviso");
    expect(r.ler(calado(29 * MIN + 31_000, { falando: true }))).toEqual({ fase: "contando" });
    expect(r.ler(calado(29 * MIN + 31_000 + AUSENTE_MS - AVISO_AUSENTE_MS - 1))).toEqual({ fase: "contando" });
    expect(r.ler(calado(29 * MIN + 31_000 + AUSENTE_MS))).toEqual({ fase: "mover" });
  });

  it("uma palavra a cada 29 minutos basta para nunca sair", () => {
    const r = new RelogioDeAusencia(0);
    for (let t = 29 * MIN; t <= 5 * 60 * MIN; t += 29 * MIN) {
      expect(r.ler(calado(t - 1)).fase).not.toBe("mover");
      r.ler(calado(t, { falando: true }));
    }
  });
});

describe("quem compartilha a tela não é movido", () => {
  it("com a tela no ar, calada por uma hora, a pessoa não sai nem recebe o aviso", () => {
    const r = new RelogioDeAusencia(0);
    for (let t = 0; t <= 60 * MIN; t += MIN / 2) expect(r.ler(calado(t, { compartilhando: true }))).toEqual({ fase: "contando" });
  });

  it("parou de compartilhar: a contagem começa dali, com 30 minutos inteiros", () => {
    const r = new RelogioDeAusencia(0);
    r.ler(calado(45 * MIN, { compartilhando: true }));
    expect(r.ler(calado(45 * MIN + AUSENTE_MS - 1)).fase).not.toBe("mover");
    expect(r.ler(calado(45 * MIN + AUSENTE_MS))).toEqual({ fase: "mover" });
  });

  it("compartilhar no meio do aviso tira o aviso", () => {
    const r = new RelogioDeAusencia(0);
    expect(r.ler(calado(AUSENTE_MS - 10_000)).fase).toBe("aviso");
    expect(r.ler(calado(AUSENTE_MS - 9_000, { compartilhando: true }))).toEqual({ fase: "contando" });
  });
});

describe("mentoria e party ficam de fora", () => {
  it("na mentoria e na party, ninguém entra na contagem (são sessões combinadas)", () => {
    for (const papel of ["dono", "membro"] as const) {
      expect(contaAusencia(mentoria, papel)).toBe(false);
      expect(contaAusencia(party, papel)).toBe(false);
    }
  });

  it("calada por horas na party, a pessoa nunca recebe o aviso nem sai", () => {
    const r = new RelogioDeAusencia(0);
    const conta = contaAusencia(party, "membro");
    for (let t = 0; t <= 3 * 60 * MIN; t += 5 * MIN) expect(r.ler(calado(t, { conta }))).toEqual({ fase: "fora" });
  });
});

describe("onde mais a regra vale", () => {
  it("vale nos canais de voz da árvore, para quem tem voz ali", () => {
    expect(contaAusencia(livre, "falante")).toBe(true);
    // Na voz livre, a linha antiga da plateia fala (effectiveRole).
    expect(contaAusencia(livre, "ouvinte")).toBe(true);
    expect(contaAusencia(livre, "dono")).toBe(true);
    expect(contaAusencia(palco, "dono")).toBe(true);
    expect(contaAusencia(palco, "falante")).toBe(true);
  });

  it("a plateia do palco não tem microfone e não sai por ficar calada", () => {
    expect(contaAusencia(palco, "ouvinte")).toBe(false);
  });

  it("o próprio Ausente, o canal de texto e a sala fora da árvore ficam de fora", () => {
    expect(contaAusencia({ ...livre, ausente: true }, "falante")).toBe(false);
    expect(contaAusencia({ ...palco, ausente: true }, "dono")).toBe(false);
    expect(contaAusencia({ tipo: "texto", modo: "palco", canal: true, ausente: false }, "dono")).toBe(false);
    expect(contaAusencia({ ...livre, canal: false }, "falante")).toBe(false);
    expect(contaAusencia(null, "falante")).toBe(false);
    expect(contaAusencia(livre, null)).toBe(false);
  });

  it("fora da regra o relógio não anda: quem é chamado ao palco começa com 30 minutos inteiros", () => {
    const r = new RelogioDeAusencia(0);
    expect(r.ler(calado(40 * MIN, { conta: false }))).toEqual({ fase: "fora" });
    expect(r.ler(calado(40 * MIN + AUSENTE_MS - 1)).fase).not.toBe("mover");
    expect(r.ler(calado(40 * MIN + AUSENTE_MS))).toEqual({ fase: "mover" });
  });
});

describe("tempoDeAusencia", () => {
  const padrao = { ausenteMs: AUSENTE_MS, avisoMs: AVISO_AUSENTE_MS };

  it("produção usa sempre 30 minutos e o aviso de um minuto, mesmo com a variável do teste", () => {
    expect(tempoDeAusencia({ NODE_ENV: "production", SALA_FLAG_KEY: "sala_voz_e2e", SALA_AUSENTE_MS: "45000" })).toEqual(padrao);
    expect(tempoDeAusencia({ SALA_FLAG_KEY: "sala_voz_e2e", SALA_AUSENTE_MS: "45000" })).toEqual(padrao);
    expect(tempoDeAusencia({ NODE_ENV: "development", SALA_AUSENTE_MS: "45000" })).toEqual(padrao);
  });

  it("o servidor local do e2e aceita um tempo curto, com o aviso no último terço", () => {
    expect(tempoDeAusencia({ NODE_ENV: "development", SALA_FLAG_KEY: "sala_voz_e2e", SALA_AUSENTE_MS: "45000" })).toEqual({ ausenteMs: 45_000, avisoMs: 15_000 });
  });

  it("valor que não é número, curto demais ou maior que 30 minutos volta ao padrão", () => {
    for (const v of ["abc", "", "1000", "4500.5", String(AUSENTE_MS + 1)]) {
      expect(tempoDeAusencia({ NODE_ENV: "development", SALA_FLAG_KEY: "sala_voz_e2e", SALA_AUSENTE_MS: v })).toEqual(padrao);
    }
  });
});
