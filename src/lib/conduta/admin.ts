// O que a fila do admin (/admin/conduta) lê: denúncias e evidências pendentes agrupadas por partida e jogador, com o
// degrau que a escada sugere; o extrato recente; as regras. Sempre pela chave de serviço, depois de conferir o admin.
// No modo de teste só aparecem jogadores de teste; em produção, só os de verdade.

import "server-only";
import { contarDegraus, proximoDegrau } from "./degraus";
import { lerExtratoDe, objeto, paraLinha, type ConfigCompleta, type Db, type LinhaExtrato } from "./dados";
import type { TipoEvidencia } from "./evidencia";
import { MOTIVOS, MOTIVOS_DENUNCIA, type Degrau, type Motivo, type MotivoDenuncia } from "./regras";
import { historicoDoExtrato } from "./situacao";
import { motivoSugerido } from "./sugestao";

export interface Pessoa {
  nome: string;
  avatar: string | null;
}

export interface DenunciaAdmin {
  id: string;
  motivo: MotivoDenuncia;
  texto: string;
  criadaEm: string;
  denunciante: Pessoa;
}

export interface EvidenciaAdmin {
  id: string;
  tipo: TipoEvidencia;
  motivo: Motivo;
  automatica: boolean;
  detalhe: Record<string, unknown>;
}

export interface PendenciaJogador {
  userId: string;
  pessoa: Pessoa;
  denuncias: DenunciaAdmin[];
  evidencias: EvidenciaAdmin[];
  motivoSugerido: Motivo;
  degrauSugerido: number;
}

export interface PendenciaPartida {
  lobbyId: string;
  dotaMatchId: string | null;
  fim: string | null;
  jogadores: PendenciaJogador[];
}

export interface LinhaAdmin extends LinhaExtrato {
  pessoa: Pessoa;
}

const TIPOS: readonly TipoEvidencia[] = ["saida_valve", "desconexao", "chat", "venda_itens"];
const ehMotivo = (v: string): v is Motivo => (MOTIVOS as readonly string[]).includes(v);
const ehMotivoDenuncia = (v: string): v is MotivoDenuncia => (MOTIVOS_DENUNCIA as readonly string[]).includes(v);
const ehTipo = (v: string): v is TipoEvidencia => (TIPOS as readonly string[]).includes(v);

/** Nome (Discord antes da Steam, a regra de identidade do site) e foto de cada um. */
export async function pessoas(db: Db, ids: string[]): Promise<Map<string, Pessoa>> {
  const unicos = [...new Set(ids)];
  const out = new Map<string, Pessoa>();
  if (unicos.length === 0) return out;
  const [{ data: idents }, { data: steams }] = await Promise.all([
    db.from("public_player_identities").select("id, username, avatar_url").in("id", unicos),
    db.from("steam_links").select("user_id, persona, avatar_url").in("user_id", unicos),
  ]);
  const steam = new Map((steams ?? []).map((s) => [s.user_id, s]));
  for (const id of unicos) {
    const i = (idents ?? []).find((x) => x.id === id);
    const s = steam.get(id);
    out.set(id, { nome: i?.username || s?.persona || "Jogador", avatar: s?.avatar_url || i?.avatar_url || null });
  }
  return out;
}

async function testadores(db: Db, ids: string[]): Promise<Map<string, boolean>> {
  const unicos = [...new Set(ids)];
  if (unicos.length === 0) return new Map();
  const { data } = await db.from("profiles").select("id, is_tester").in("id", unicos);
  return new Map((data ?? []).map((p) => [p.id, p.is_tester === true]));
}

interface Grupo {
  lobbyId: string;
  userId: string;
  denuncias: DenunciaAdmin[];
  evidencias: EvidenciaAdmin[];
}

async function pendentesBrutos(db: Db) {
  const [{ data: den, error: e1 }, { data: ev, error: e2 }] = await Promise.all([
    db.from("conduta_denuncias").select("id, lobby_id, denunciante_id, denunciado_id, motivo, texto, criada_em").eq("status", "pendente").order("criada_em").limit(500),
    db.from("conduta_evidencias").select("id, lobby_id, user_id, tipo, motivo, automatica, detalhe").eq("status", "pendente").order("criada_em").limit(500),
  ]);
  if (e1 || e2) throw new Error(`ler as pendências da conduta: ${(e1 ?? e2)?.message}`);
  return { den: den ?? [], ev: ev ?? [] };
}

/** As pendências por partida (a mais recente primeiro), cada jogador com o motivo e o degrau sugeridos. */
export async function lerPendencias(db: Db, teste: boolean, config: ConfigCompleta, degraus: Degrau[], agora = new Date()): Promise<PendenciaPartida[]> {
  const { den, ev } = await pendentesBrutos(db);
  const acusados = [...den.map((d) => d.denunciado_id), ...ev.map((e) => e.user_id)];
  const [ehTeste, quem] = await Promise.all([testadores(db, acusados), pessoas(db, [...acusados, ...den.map((d) => d.denunciante_id)])]);
  const vale = (userId: string) => (ehTeste.get(userId) ?? false) === teste;

  const grupos = new Map<string, Grupo>();
  const grupo = (lobbyId: string, userId: string): Grupo => {
    const k = `${lobbyId}:${userId}`;
    const g = grupos.get(k) ?? { lobbyId, userId, denuncias: [], evidencias: [] };
    grupos.set(k, g);
    return g;
  };
  for (const d of den) {
    if (!vale(d.denunciado_id) || !ehMotivoDenuncia(d.motivo)) continue;
    grupo(d.lobby_id, d.denunciado_id).denuncias.push({
      id: d.id,
      motivo: d.motivo,
      texto: d.texto,
      criadaEm: d.criada_em,
      denunciante: quem.get(d.denunciante_id) ?? { nome: "Jogador", avatar: null },
    });
  }
  for (const e of ev) {
    if (!vale(e.user_id) || !ehMotivo(e.motivo) || !ehTipo(e.tipo)) continue;
    grupo(e.lobby_id, e.user_id).evidencias.push({ id: e.id, tipo: e.tipo, motivo: e.motivo, automatica: e.automatica, detalhe: objeto(e.detalhe) });
  }

  const lobbyIds = [...new Set([...grupos.values()].map((g) => g.lobbyId))];
  const { data: lobbies } = lobbyIds.length ? await db.from("lobbies").select("id, dota_match_id, ended_at").in("id", lobbyIds) : { data: [] };
  const lobbyPor = new Map((lobbies ?? []).map((l) => [l.id, l]));
  const partidas = new Map<string, PendenciaPartida>();
  for (const g of grupos.values()) {
    const historico = historicoDoExtrato(await lerExtratoDe(db, g.userId));
    const degrau = proximoDegrau(historico, degraus, config, agora);
    const l = lobbyPor.get(g.lobbyId);
    const partida = partidas.get(g.lobbyId) ?? { lobbyId: g.lobbyId, dotaMatchId: l?.dota_match_id ?? null, fim: l?.ended_at ?? null, jogadores: [] };
    partida.jogadores.push({
      userId: g.userId,
      pessoa: quem.get(g.userId) ?? { nome: "Jogador", avatar: null },
      denuncias: g.denuncias,
      evidencias: g.evidencias,
      motivoSugerido: motivoSugerido([...g.denuncias.map((d) => d.motivo), ...g.evidencias.map((e) => e.motivo)]),
      degrauSugerido: degrau.degrau,
    });
    partidas.set(g.lobbyId, partida);
  }
  return [...partidas.values()].sort((a, b) => (b.fim ?? "").localeCompare(a.fim ?? ""));
}

/** As últimas punições (inclusive as automáticas), para conferir e revogar. */
export async function lerExtratoRecente(db: Db, teste: boolean, limite = 60): Promise<LinhaAdmin[]> {
  const { data, error } = await db.from("conduta_extrato").select("*").order("criado_em", { ascending: false }).limit(limite * 3);
  if (error) throw new Error(`ler o extrato recente: ${error.message}`);
  const linhas = (data ?? []).flatMap((r) => paraLinha(r) ?? []);
  const ids = linhas.flatMap((l) => (l.userId ? [l.userId] : []));
  const [ehTeste, quem] = await Promise.all([testadores(db, ids), pessoas(db, ids)]);
  return linhas
    .filter((l) => l.userId !== null && (ehTeste.get(l.userId) ?? false) === teste)
    .slice(0, limite)
    .map((l) => ({ ...l, pessoa: quem.get(l.userId!) ?? { nome: "Jogador", avatar: null } }));
}

/** A contagem que a escada usa agora para este jogador (a ação do admin manda junto para o banco conferir). */
export async function contagemAtual(db: Db, userId: string, config: ConfigCompleta, agora = new Date()): Promise<number> {
  return contarDegraus(historicoDoExtrato(await lerExtratoDe(db, userId)), config, agora);
}
