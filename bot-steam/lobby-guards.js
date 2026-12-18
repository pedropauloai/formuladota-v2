"use strict";

// A migração 222 identifica a sala manual pela AUSÊNCIA de proposta.
// Falha de leitura ou proposta inválida não são permissão para cair nesse fluxo.
function validarElenco(propostas, jogadores, vinculos, botId) {
  if (!Array.isArray(propostas) || !Array.isArray(jogadores) || !Array.isArray(vinculos)) {
    throw new Error("Não foi possível verificar o elenco.");
  }
  if (!propostas.length) return null;
  const [proposta] = propostas;
  const escala = proposta.assignments;
  if (
    propostas.length !== 1 || proposta.status !== "confirmed" || proposta.match_size !== 10 ||
    !Array.isArray(escala) || escala.length !== 10 || jogadores.length !== 10 || vinculos.length !== 10
  ) throw new Error("O Find exige uma proposta confirmada e dez jogadores.");

  const esperados = new Map();
  const usuarios = new Set();
  let radiant = 0;
  for (const jogador of jogadores) {
    const { user_id: id, team, role } = jogador;
    const escolha = escala.find((a) => a.user_id === id);
    if (
      !id || usuarios.has(id) || escolha?.accepted !== true ||
      escolha.team !== team || escolha.role !== role || !["radiant", "dire"].includes(team)
    ) throw new Error("Escalação diferente da proposta aceita.");
    usuarios.add(id);
    const link = vinculos.find((v) => v.user_id === id);
    const steamId = link?.steam_id_64;
    // SteamID64 individual público: base + account ID não nulo de 32 bits.
    if (
      typeof steamId !== "string" || !/^\d{17}$/.test(steamId) ||
      BigInt(steamId) <= 76561197960265728n || BigInt(steamId) > 76561202255233023n ||
      !Number.isFinite(Date.parse(link.verified_at)) || steamId === botId || esperados.has(steamId)
    ) throw new Error("Vínculo Steam inválido ou repetido.");
    if (team === "radiant") radiant++;
    esperados.set(steamId, team === "radiant" ? 0 : 1);
  }
  if (radiant !== 5) throw new Error("Os dois times do Find precisam de cinco jogadores.");
  return esperados;
}

function elencoPronto(job) {
  if (!job.publicado || job.encerrando || job.launched) return false;
  if (!job.esperados) {
    // Salas manuais mantêm o tamanho da sala, inclusive as de 1x1.
    const ativos = job.membros.filter((m) => m.team === 0 || m.team === 1);
    return job.expectedPlayers > 0 && ativos.length >= job.expectedPlayers;
  }
  // Não comparar só contagens: um estranho ou dois IDs iguais não substituem um titular.
  // A posição visual dentro do time é livre (não religar o lock por slot).
  if (job.membros.length !== 10) return false;
  const presentes = new Set();
  for (const m of job.membros) {
    const id = String(m.id);
    if (!job.esperados.has(id) || job.esperados.get(id) !== m.team || presentes.has(id)) return false;
    presentes.add(id);
  }
  return true;
}

function idGC(valor) {
  const id = String(valor);
  return /^[1-9]\d{0,19}$/.test(id) && BigInt(id) <= 18446744073709551615n ? id : null;
}

// CSODOTALobby: UI=0, RUN=2. Um matchId sozinho já pode existir no lobby de liga.
// O primeiro snapshot deve identificar a sala que pedimos e não um SO antigo.
function registrarSnapshot(job, lobby) {
  const id = idGC(lobby?.lobbyId);
  if (!job.criacaoPedida || !id || job.encerrando || job.confirmada) return false;
  if (!job.steamLobbyId) {
    if (lobby.gameName !== job.nome || (lobby.state != null && lobby.state !== 0)) return false;
    job.steamLobbyId = id;
  } else if (id !== job.steamLobbyId || (lobby.gameName && lobby.gameName !== job.nome)) return false;
  const partida = idGC(lobby.matchId);
  if (partida) job.matchId = partida;
  if (job.launched && lobby.state === 2 && partida) {
    job.confirmada = true;
    job.serverSteamId = idGC(lobby.serverId || lobby.serverSteamId || lobby.gameServerSteamId || lobby.serverSteamID);
  }
  return true;
}

module.exports = { validarElenco, elencoPronto, registrarSnapshot };
