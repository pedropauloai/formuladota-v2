import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const mock = vi.hoisted(() => ({
  user: vi.fn(), client: vi.fn(), acesso: vi.fn(), guardado: vi.fn(),
  fonte: vi.fn(), liberado: vi.fn(), url: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ getCurrentUser: mock.user, createClient: mock.client }));
vi.mock("@/lib/analise/pagina-server", () => ({ acessoDe: mock.acesso }));
vi.mock("@/lib/analise/relatorio-server", () => ({ relatorioGuardado: mock.guardado }));
vi.mock("@/lib/analise/fonte-server", () => ({ partidaDoDono: mock.fonte }));
vi.mock("@/lib/dota/replay-3d/access", () => ({ canWatchReplay3D: mock.liberado }));
vi.mock("@/lib/dota/stratz-replay-view-server", () => ({ replayUrlFor: mock.url }));

const id = "9112676726";
const jogar = () => GET(new Request("http://localhost/minhas-partidas/" + id + "/replay-dados"), { params: Promise.resolve({ id }) });
const match = JSON.parse(readFileSync(new URL("../../../../lib/dota/__fixtures__/opendota-9112676726-analisada.json", import.meta.url), "utf8"));
match.players[0].personaname = "NOME_NAO_NECESSARIO";
const report = { partida: { id, heroiId: 34, analisada: true }, resumo: { erros: [{ id: "morte:1", regra: "morte", segundo: 501 }] } };

describe("revisão em replay no relatório", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mock.user.mockResolvedValue({ id: "dono" });
    mock.client.mockResolvedValue({});
    mock.acesso.mockResolvedValue({ estado: { tipo: "lista", gratis: "usado" } });
    mock.guardado.mockResolvedValue({ relatorio: report, gratis: true, completo: true });
    mock.fonte.mockResolvedValue({ match, index: 0 });
    mock.url.mockResolvedValue(null);
    mock.liberado.mockResolvedValue(true);
  });

  it("revisa o replay da própria partida com foco e ponto 20s antes da constatação; não traz nomes privados", async () => {
    const res = await jogar();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const data = await res.json();
    expect(data).toMatchObject({ timeline: { matchId: id }, focus: 0, ready3d: true, moments: [{ key: "morte", start: 481, time: 501 }, { key: "farm", start: 580, time: 600 }] });
    expect(data.timeline.players[0]).toMatchObject({ heroId: 34, name: "Tinker" });
    expect(JSON.stringify(data)).not.toMatch(/NOME_NAO_NECESSARIO|"account_id"|"steam_id"|"player_id"|"raw_opendota"/);
  });

  it("não devolve replay de outra pessoa mesmo para quem assina", async () => {
    mock.acesso.mockResolvedValue({ estado: { tipo: "assinante" } });
    mock.fonte.mockResolvedValue(null);
    const res = await jogar();
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(mock.fonte).toHaveBeenCalledWith("dono", Number(id));
    expect(mock.liberado).not.toHaveBeenCalled();
    expect(mock.url).not.toHaveBeenCalled();
  });

  it("não consulta partidas quando não há sessão", async () => {
    mock.user.mockResolvedValue(null);
    expect((await jogar()).status).toBe(404);
    expect(mock.fonte).not.toHaveBeenCalled();
    expect(mock.guardado).not.toHaveBeenCalled();
  });

  it("mantém o replay próprio em 2D sem abrir o 3D se a política do servidor não permitir", async () => {
    mock.liberado.mockResolvedValue(false);
    expect(await (await jogar()).json()).toMatchObject({ ready3d: false, timeline: { matchId: id } });
  });
});
