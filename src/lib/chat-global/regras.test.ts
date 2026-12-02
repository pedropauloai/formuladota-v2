import { describe, expect, it } from "vitest";
import { compilarLista } from "@/lib/conduta/palavras";
import { chaveDaRepeticao, decidirEnvio, esperaDoRitmo, limparTexto, REPETICAO_MS, RITMO_MS, silencioAtivo, TEXTO_MAX } from "./regras";

const AGORA = Date.parse("2026-12-02T22:00:00Z");
const lista = compilarLista(["lixo", "se mata", "vsf"]);
const iso = (ms: number) => new Date(ms).toISOString();

describe("texto da mensagem", () => {
  it("junta os espaços e as quebras de linha e apara as pontas", () => {
    expect(limparTexto("  oi \n  galera\t ")).toBe("oi galera");
  });

  it("vazia (só espaço) é recusada", () => {
    expect(decidirEnvio({ texto: "   \n ", agora: AGORA })).toEqual({ ok: false, motivo: "vazia" });
  });

  it("até 300 letras passa; 301 é recusada", () => {
    expect(decidirEnvio({ texto: "a".repeat(TEXTO_MAX), agora: AGORA }).ok).toBe(true);
    expect(decidirEnvio({ texto: "a".repeat(TEXTO_MAX + 1), agora: AGORA })).toEqual({ ok: false, motivo: "longa" });
  });

  it("a mensagem aceita sai aparada, com a chave da repetição", () => {
    expect(decidirEnvio({ texto: "  Bom dia,   galera! ", agora: AGORA })).toEqual({ ok: true, texto: "Bom dia, galera!", chave: "bom dia galera" });
  });
});

describe("ritmo: uma mensagem a cada 3 segundos", () => {
  it("sem mensagem anterior, não espera", () => {
    expect(esperaDoRitmo(null, AGORA)).toBe(0);
  });

  it("1 segundo depois da última, espera os 2 que faltam", () => {
    expect(esperaDoRitmo(AGORA - 1000, AGORA)).toBe(2000);
    expect(decidirEnvio({ texto: "de novo", agora: AGORA, ultima: { chave: "outra", em: AGORA - 1000 } })).toEqual({ ok: false, motivo: "ritmo", esperaMs: 2000 });
  });

  it("com 3 segundos cheios, passa", () => {
    expect(esperaDoRitmo(AGORA - RITMO_MS, AGORA)).toBe(0);
    expect(decidirEnvio({ texto: "de novo", agora: AGORA, ultima: { chave: "outra", em: AGORA - RITMO_MS } }).ok).toBe(true);
  });
});

describe("repetição: a mesma mensagem em sequência", () => {
  it("o mesmo texto da última, em menos de 5 minutos, é recusado", () => {
    const ultima = { chave: chaveDaRepeticao("bom dia galera"), em: AGORA - 10_000 };
    expect(decidirEnvio({ texto: "bom dia galera", agora: AGORA, ultima })).toEqual({ ok: false, motivo: "repetida" });
  });

  it("maiúscula, acento e pontuação não disfarçam a repetição", () => {
    const ultima = { chave: chaveDaRepeticao("Bom dia, galera"), em: AGORA - 10_000 };
    expect(decidirEnvio({ texto: "BÕM DIA GALERA!!!", agora: AGORA, ultima })).toEqual({ ok: false, motivo: "repetida" });
  });

  it("mensagem só de emoji também conta", () => {
    const ultima = { chave: chaveDaRepeticao("🔥🔥"), em: AGORA - 10_000 };
    expect(decidirEnvio({ texto: "🔥🔥", agora: AGORA, ultima })).toEqual({ ok: false, motivo: "repetida" });
    expect(decidirEnvio({ texto: "🔥", agora: AGORA, ultima }).ok).toBe(true);
  });

  it("depois de 5 minutos, ou com outro texto, passa", () => {
    const chave = chaveDaRepeticao("gg");
    expect(decidirEnvio({ texto: "gg", agora: AGORA, ultima: { chave, em: AGORA - REPETICAO_MS } }).ok).toBe(true);
    expect(decidirEnvio({ texto: "gg wp", agora: AGORA, ultima: { chave, em: AGORA - 10_000 } }).ok).toBe(true);
  });
});

describe("lista de palavras", () => {
  it("palavra da lista bloqueia e diz qual termo achou", () => {
    expect(decidirEnvio({ texto: "seu lixoooo", agora: AGORA, lista })).toEqual({ ok: false, motivo: "palavra", termos: ["lixo"] });
  });

  it("número no lugar da letra e expressão de duas palavras não escapam", () => {
    expect(decidirEnvio({ texto: "l1x0", agora: AGORA, lista })).toMatchObject({ ok: false, motivo: "palavra" });
    expect(decidirEnvio({ texto: "vai, SE MATA", agora: AGORA, lista })).toEqual({ ok: false, motivo: "palavra", termos: ["se mata"] });
  });

  it("palavra que só contém o termo passa", () => {
    expect(decidirEnvio({ texto: "joga na lixeira", agora: AGORA, lista }).ok).toBe(true);
  });

  it("sem a lista (o navegador não a tem), a regra não barra", () => {
    expect(decidirEnvio({ texto: "seu lixo", agora: AGORA }).ok).toBe(true);
  });
});

describe("silêncio no global", () => {
  const umaHora = { ate: iso(AGORA + 3600_000), revogadoEm: null };
  const sempre = { ate: null, revogadoEm: null };

  it("silenciado por 1 hora não escreve, e a recusa traz até quando", () => {
    expect(decidirEnvio({ texto: "oi", agora: AGORA, silencios: [umaHora] })).toEqual({ ok: false, motivo: "silenciado", ate: umaHora.ate });
  });

  it("para sempre não tem fim", () => {
    expect(silencioAtivo([sempre], AGORA)).toEqual({ ate: null });
    expect(decidirEnvio({ texto: "oi", agora: AGORA, silencios: [sempre] })).toEqual({ ok: false, motivo: "silenciado", ate: null });
  });

  it("silêncio vencido ou tirado pelo admin não trava", () => {
    expect(silencioAtivo([{ ate: iso(AGORA - 1), revogadoEm: null }], AGORA)).toBeNull();
    expect(silencioAtivo([{ ate: null, revogadoEm: iso(AGORA - 60_000) }], AGORA)).toBeNull();
    expect(decidirEnvio({ texto: "oi", agora: AGORA, silencios: [{ ate: iso(AGORA - 1), revogadoEm: null }] }).ok).toBe(true);
  });

  it("entre dois vigentes, vale o mais longo, e para sempre vence", () => {
    const umDia = { ate: iso(AGORA + 86_400_000), revogadoEm: null };
    expect(silencioAtivo([umaHora, umDia], AGORA)).toEqual({ ate: umDia.ate });
    expect(silencioAtivo([umDia, sempre], AGORA)).toEqual({ ate: null });
  });

  it("o silêncio vem antes do ritmo e da lista", () => {
    const d = decidirEnvio({ texto: "seu lixo", agora: AGORA, silencios: [umaHora], ultima: { chave: "x", em: AGORA - 500 }, lista });
    expect(d).toMatchObject({ ok: false, motivo: "silenciado" });
  });
});
