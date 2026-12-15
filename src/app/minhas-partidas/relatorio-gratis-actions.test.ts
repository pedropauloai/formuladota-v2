import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RelatorioGratis } from "@/components/minhas-partidas/relatorio-gratis";
import { pedirRelatorioGratis } from "./actions";

const m = vi.hoisted(() => ({
  user: vi.fn(), flag: vi.fn(), assinatura: vi.fn(), from: vi.fn(),
  importar: vi.fn(), buscar: vi.fn(), gerar: vi.fn(), atualizar: vi.fn(),
  push: vi.fn(), erro: vi.fn(), perderResposta: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: (fn: unknown) => fn,
  useState: () => [null, m.erro],
  useTransition: () => [false, (fn: () => Promise<void>) => fn()],
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(), getCurrentUser: m.user }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: m.from }) }));
vi.mock("@/lib/analise/flag", () => ({ minhasPartidasOn: m.flag }));
vi.mock("@/lib/battlepass/server", () => ({ hasActiveBattlepass: m.assinatura }));
vi.mock("@/lib/analise/rodada-server", () => ({ atualizarAgora: m.atualizar }));
vi.mock("@/lib/analise/importar-server", () => ({ importarLista: m.importar, irAOpenDota: m.buscar }));
vi.mock("@/lib/analise/relatorio-server", () => ({ gerarRelatorio: m.gerar }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: m.push }) }));
vi.mock("@/components/v2", () => ({ plate: () => "" }));
vi.mock("./actions", async (original) => {
  const real = await original<typeof import("./actions")>();
  return {
    ...real,
    pedirRelatorioGratis: async () => {
      const retorno = await real.pedirRelatorioGratis();
      if (m.perderResposta) {
        m.perderResposta = false;
        throw new Error("Resposta se perdeu depois de rodar a ação real");
      }
      return retorno;
    },
  };
});

const DONO = "03915431-8d1d-4c7b-8775-9af06e50fca3";
const OUTRO = "1d2805f1-9be5-4d78-8c51-bf340d7579a3";
const ID = 9876123450;
const CONCORRENTE = 9876123451;
type Linha = { user_id: string; dota_match_id: number; gratis: boolean };
const linhas: Linha[] = [];
const leituras: { colunas: string; filtros: Record<string, boolean | string>; limite?: number }[] = [];
let temSteam: boolean, erroAcesso: boolean, erroGratis: boolean;
let depoisDoAcesso: (() => void) | null;

function guardar(user_id = DONO, dota_match_id = ID, gratis = true) {
  linhas.push({ user_id, dota_match_id, gratis });
}

function tabelaFake(tabela: string) {
  const filtros: Record<string, string | boolean> = {};
  let colunas = "";
  const builder = {
    select(value: string) { colunas = value; return builder; },
    eq(key: string, value: string | boolean) { filtros[key] = value; return builder; },
    async limit(limite: number) {
      if (tabela !== "relatorios_partida") throw new Error("Tabela deve ser relatorios_partida");
      leituras.push({ colunas, filtros: { ...filtros }, limite });
      const data = linhas.filter((r) => r.user_id === filtros.user_id).slice(0, limite).map((r) => ({ gratis: r.gratis }));
      depoisDoAcesso?.();
      return erroAcesso ? { data: null, error: new Error("Leitura de acesso indisponível") } : { data, error: null };
    },
    async maybeSingle() {
      if (tabela === "steam_links") return { data: temSteam && filtros.user_id === DONO ? { steam_id_64: "76561197960265829" } : null, error: null };
      if (tabela !== "relatorios_partida") throw new Error("Tabela inesperada");
      leituras.push({ colunas, filtros: { ...filtros } });
      if (erroGratis) return { data: null, error: new Error("Gratuito indisponível") };
      const encontrados = linhas.filter((r) => Object.entries(filtros).every(([key, value]) => r[key as keyof Linha] === value));
      return { data: encontrados[0] ?? null, error: null };
    },
  };
  return builder;
}

function semGeracao() {
  expect(m.importar).not.toHaveBeenCalled();
  expect(m.buscar).not.toHaveBeenCalled();
  expect(m.gerar).not.toHaveBeenCalled();
}

async function clicarBotao() {
  const vista = RelatorioGratis({ rotulo: "Quero meu relatório grátis", nota: "Um por pessoa", semRanked: "Sem ranked", falhou: "Tente de novo" });
  await vista.props.children[0].props.onClick();
}

describe("retentativa do primeiro relatório na ação real", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", () => { throw new Error("Rede externa não existe na fixture"); });
    vi.spyOn(console, "error").mockImplementation(() => {});
    linhas.length = 0;
    leituras.length = 0;
    temSteam = true;
    erroAcesso = erroGratis = false;
    depoisDoAcesso = null;
    m.perderResposta = false;
    m.user.mockResolvedValue({ id: DONO });
    m.flag.mockResolvedValue(true);
    m.assinatura.mockResolvedValue(false);
    m.from.mockImplementation(tabelaFake);
    m.importar.mockResolvedValue({ ok: true, ids: [ID] });
    m.buscar.mockResolvedValue(undefined);
    m.gerar.mockImplementation(async (dono: string, id: number, opts: { gratis: boolean }) => {
      guardar(dono, id, opts.gratis);
      return { partida: { id: String(id) } };
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reabre pelo botão depois de gravar e perder a resposta; não consulta OpenDota nem escreve de novo", async () => {
    m.perderResposta = true;
    await clicarBotao();
    expect(m.erro.mock.calls).toEqual([[null], ["Tente de novo"]]);
    expect(m.push).not.toHaveBeenCalled();
    expect(linhas).toEqual([{ user_id: DONO, dota_match_id: ID, gratis: true }]);
    await clicarBotao();
    expect(m.erro.mock.calls).toEqual([[null], ["Tente de novo"], [null]]);
    expect(m.push).toHaveBeenCalledExactlyOnceWith(`/minhas-partidas/${ID}`);
    expect(m.importar).toHaveBeenCalledExactlyOnceWith(DONO, 101, expect.any(Date), { limite: 1, marcarLista: false });
    expect(m.buscar).toHaveBeenCalledExactlyOnceWith(ID, "buscar", undefined, expect.any(Date));
    expect(m.gerar).toHaveBeenCalledExactlyOnceWith(DONO, ID, { gratis: true });
    expect(linhas).toHaveLength(1);
  });

  it("retorna só o gratuito do dono mesmo se o primeiro registro de acesso é pago", async () => {
    guardar(DONO, CONCORRENTE + 1, false);
    guardar(OUTRO, CONCORRENTE);
    guardar();
    expect(await pedirRelatorioGratis()).toEqual({ ok: true, id: String(ID) });
    expect(leituras).toEqual([
      { colunas: "gratis", filtros: { user_id: DONO }, limite: 1 },
      { colunas: "dota_match_id", filtros: { user_id: DONO, gratis: true } },
    ]);
    semGeracao();
  });

  it("preserva sem_acesso quando só há relatório pago próprio e gratuito de outra conta", async () => {
    guardar(DONO, ID, false);
    guardar(OUTRO, CONCORRENTE);
    expect(await pedirRelatorioGratis()).toEqual({ ok: false, motivo: "sem_acesso" });
    semGeracao();
  });

  it.each(["visitante", "chave desligada", "assinante", "sem Steam"])("continua negando a ação a %s sem procurar relatório grátis", async (cenario) => {
    guardar();
    if (cenario === "visitante") m.user.mockResolvedValue(null);
    if (cenario === "chave desligada") m.flag.mockResolvedValue(false);
    if (cenario === "assinante") m.assinatura.mockResolvedValue(true);
    if (cenario === "sem Steam") temSteam = false;
    expect(await pedirRelatorioGratis()).toEqual({ ok: false, motivo: "sem_acesso" });
    expect(leituras.filter((l) => l.colunas === "dota_match_id")).toEqual([]);
    semGeracao();
  });

  it.each(["acesso", "gratuito"])("falha fechada na leitura de %s antes de buscar a ranked", async (cenario) => {
    erroAcesso = cenario === "acesso";
    erroGratis = cenario === "gratuito";
    expect(await pedirRelatorioGratis()).toEqual({ ok: false, motivo: "falhou" });
    semGeracao();
  });

  it("vê a gravação entre o snapshot de acesso e a leitura nova, sem OpenDota", async () => {
    depoisDoAcesso = () => guardar();
    expect(await pedirRelatorioGratis()).toEqual({ ok: true, id: String(ID) });
    semGeracao();
  });

  it("reabre o gratuito que uma tentativa concorrente salvou durante a gravação", async () => {
    m.gerar.mockImplementationOnce(async () => {
      guardar(OUTRO);
      guardar(DONO, CONCORRENTE);
      throw new Error("Fixture do índice único do relatório grátis");
    });
    expect(await pedirRelatorioGratis()).toEqual({ ok: true, id: String(CONCORRENTE) });
    expect(m.importar).toHaveBeenCalledTimes(1);
    expect(m.buscar).toHaveBeenCalledTimes(1);
    expect(m.gerar).toHaveBeenCalledTimes(1);
    expect(leituras.filter((l) => l.filtros.gratis)).toHaveLength(2);
  });

  it("não troca a mensagem de ausência de ranked pelo relatório de outro jogador", async () => {
    guardar(OUTRO);
    m.importar.mockResolvedValue({ ok: true, ids: [] });
    expect(await pedirRelatorioGratis()).toEqual({ ok: false, motivo: "sem_ranked" });
    expect(m.buscar).not.toHaveBeenCalled();
    expect(m.gerar).not.toHaveBeenCalled();
  });

  it("preserva a falha se não foi salvo nenhum relatório", async () => {
    m.gerar.mockResolvedValue(null);
    expect(await pedirRelatorioGratis()).toEqual({ ok: false, motivo: "falhou" });
    expect(linhas).toHaveLength(0);
    expect(m.importar).toHaveBeenCalledTimes(1);
    expect(m.gerar).toHaveBeenCalledTimes(1);
  });
});
