"use strict";
// node --test bot-steam/bot-server.test.js
// Executa a entrada de produção com process.env sintético e todos os IOs em memória.
// Sem npm install, .env, Steam, HTTP, jogador, banco ou convite reais.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const path = require("node:path");
const worker = fs.readFileSync(path.join(__dirname, "bot-server.js"), "utf8");
const guards = require("./lobby-guards");

const codec = {
  decode: x => x, create: x => x, fromPartial: x => x,
  encode: x => ({ finish: () => Buffer.from(JSON.stringify(x)) }),
};
const id = i => String(76561197960265729n + BigInt(i));
const CREATE = 7038, INVITE = 4512, LAUNCH = 7041;
const roster = (n = 10) => Array.from({ length: n }, (_, i) => ({ id: id(i), team: i < n / 2 ? 0 : 1 }));

function boot({ n = 10, manual = false, room = true, ack = true, launch = "ok", failRead, failSave } = {}) {
  const writes = [], sent = [], polls = [], timers = [];
  let client, gc, onLoaded;
  const lobby = { id: "fake", password: "dummy", game_mode: "all_pick", region: "BR", status: "open", steam_lobby_id: null };
  const players = Array.from({ length: n }, (_, i) => ({
    user_id: i + 1, lobby_id: lobby.id, team: i < n / 2 ? "radiant" : "dire",
    role: ["safelane", "midlane", "offlane", "support", "support_dedicated"][i % 5],
  }));
  const proposal = {
    status: "confirmed", match_size: n, lobby_id: lobby.id,
    assignments: players.map(p => ({ ...p, accepted: true })),
  };
  const tables = {
    lobbies: room ? [lobby] : [], bots: [], lobby_players: players, match_proposals: manual ? [] : [proposal],
    steam_links: players.map((p, i) => ({ user_id: p.user_id, steam_id_64: id(i), verified_at: "2026-07-01T00:00:00Z" })),
  };
  const db = { from(table) {
    assert(Object.hasOwn(tables, table));
    let rows = tables[table], single = false, update;
    const q = {
      select() { return q; },
      eq(k, v) { rows = rows.filter(r => r[k] === v); return q; },
      is(k, v) { return q.eq(k, v); },
      in(k, list) { rows = rows.filter(r => list.includes(r[k])); return q; },
      order() { return q; },
      limit(n) { rows = rows.slice(0, n); return q; },
      maybeSingle() { single = true; return q; },
      update(obj) { update = obj; return q; },
      upsert(obj) { update = obj; return q; },
      then(cb) {
        if (table === failRead || (failSave && update?.steam_lobby_id)) {
          return Promise.resolve({ data: null, error: { message: "falha simulada" } }).then(cb);
        }
        if (update) {
          writes.push([table, update]);
          for (const row of rows) Object.assign(row, update);
        }
        return Promise.resolve({ data: single ? rows[0] : rows, error: null }).then(cb);
      },
    };
    return q;
  } };

  function snapshot(allMembers = [], changes = {}) {
    const roomState = { lobbyId: "321", gameName: "FORMULADOTA fake", allMembers, state: 0, ...changes };
    client.emit("receivedFromGC", 570, 24, { objects: [{ typeId: 2004, objectData: [roomState] }] });
  }
  class Steam extends EventEmitter {
    constructor() { super(); client = this; this.steamID = id(100); }
    logOn(r) { assert.equal(r.refreshToken, "dummy"); client.emit("loggedOn"); }
    gamesPlayed(a) { assert.equal(a, 570); }
    getPersonas(a, cb) { cb(null, {}); }
  }
  class GC extends EventEmitter {
    static STEAM_APPID = 570;
    constructor() { super(); gc = this; }
    sendRawBuffer(code, buf) {
      const msg = JSON.parse(buf.toString());
      sent.push([code, msg, lobby.steam_lobby_id]);
      if (code === CREATE && ack) snapshot([], typeof ack === "object" ? ack : {});
      if (code === LAUNCH) {
        if (launch === "throw") throw Error("falha simulada");
        if (launch === "ok" || launch === "stale") snapshot([], { state: 2, matchId: "11111", serverId: "22222" });
        if (launch === "stale") snapshot([], { state: 0, matchId: "99999" });
        if (typeof launch === "object") snapshot([], launch);
      }
    }
  }
  const modules = {
    path, readline: { createInterface: () => ({}) }, "steam-user": Steam, "steam-totp": {},
    "./lobby-guards": guards, "dota2-user": { Dota2User: GC },
    "dota2-user/protobufs": { CMsgInviteToLobby: codec, CMsgSOCacheSubscribed: codec, CMsgSOMultipleObjects: codec, CSODOTALobby: codec },
    dotenv: { config() {} }, "@supabase/supabase-js": { createClient: () => db },
    protobufjs: { load: (_, cb) => { onLoaded = cb; } },
  };
  const mock = {
    __dirname, process: {
      env: { STEAM_REFRESH_TOKEN: "dummy", SUPABASE_URL: "local", SUPABASE_SERVICE_ROLE_KEY: "dummy" },
      on() {}, exit() { throw Error("saída inesperada"); },
    },
    require(k) { assert(Object.hasOwn(modules, k)); return modules[k]; },
    Buffer, console: { log() {}, error() {} },
    setInterval(fn, ms) { polls.push({ fn, ms }); return polls.length; },
    clearInterval(i) { polls[i - 1].off = true; },
    setTimeout(fn, ms) { if (ms === 5000) timers.push(fn); else fn(); },
  };
  vm.runInNewContext(worker, mock, { timeout: 2000 });
  onLoaded(null, { lookupType: () => codec });
  gc.emit("connectedToGC");
  assert.equal(polls[0].ms, 5000);
  return {
    tables, sent, writes, polls, timers, snapshot, lobby, gc, poll: polls[0].fn,
    count: code => sent.filter(([n]) => code === n).length,
    trigger: async () => { for (const fn of timers.splice(0)) await fn(); },
  };
}

test("ocioso: não cria nem envia nada; reconectar não duplica o polling", async () => {
  const b = boot({ room: false });
  b.gc.emit("disconnectedFromGC");
  b.gc.emit("connectedToGC");
  await b.poll();
  assert.equal(b.polls.length, 1);
  assert.equal(b.count(CREATE), 0);
  assert.equal(b.count(INVITE), 0);
});

test("Find: uma sala BR, dez convites só após persistir, nove aguardam, dez confirmam uma vez", async () => {
  const b = boot();
  await b.poll();
  await b.poll();
  assert.equal(b.count(CREATE), 1);
  assert.equal(b.sent.find(([code]) => code === CREATE)[1].lobbyDetails.serverRegion, 10);
  assert.equal(b.count(INVITE), 10);
  assert(b.sent.filter(([code]) => code === INVITE).every(([, , roomId]) => roomId === "321"));
  b.snapshot(roster().slice(0, 9));
  assert.equal(b.timers.length, 0);
  b.snapshot(roster());
  b.snapshot(roster());
  await b.trigger();
  assert.equal(b.count(LAUNCH), 1);
  assert.equal(b.lobby.status, "in_progress");
  assert.equal(b.lobby.dota_match_id, "11111");
  assert.equal(b.lobby.server_steam_id, "22222");
  assert.equal(b.writes.at(-1)[1].status, "idle");
});

test("manual sem proposta: ainda cria e inicia 1x1 confirmado", async () => {
  const b = boot({ n: 2, manual: true });
  await b.poll();
  assert.equal(b.count(INVITE), 2);
  b.snapshot(roster(2));
  await b.trigger();
  assert.equal(b.count(LAUNCH), 1);
  assert.equal(b.lobby.status, "in_progress");
});

for (const [nome, opcoes, alterar] of [
  ["proposta ilegível", { failRead: "match_proposals" }],
  ["tamanho insuficiente", { n: 2 }],
  ["proposta não confirmada", {}, t => { t.match_proposals[0].status = "pending"; }],
  ["recusa", {}, t => { t.match_proposals[0].assignments[0].accepted = false; }],
  ["vínculo ausente", {}, t => t.steam_links.pop()],
  ["vínculo repetido", {}, t => { t.steam_links[0].steam_id_64 = id(1); }],
  ["vínculo não verificado", {}, t => { t.steam_links[0].verified_at = null; }],
  ["id do próprio bot", {}, t => { t.steam_links[0].steam_id_64 = id(100); }],
  ["elenco trocado", {}, t => { t.lobby_players[0].team = "dire"; }],
]) test("recusa antes do CREATE: " + nome, async () => {
  const b = boot(opcoes);
  alterar?.(b.tables);
  await b.poll();
  assert.equal(b.count(CREATE), 0);
  assert.equal(b.count(INVITE), 0);
  assert.equal(b.lobby.status, "bot_unavailable");
});

for (const [nome, opcoes] of [
  ["sem GC", { ack: false }], ["snapshot antigo", { ack: { gameName: "outra" } }],
  ["ID zero", { ack: { lobbyId: "0" } }], ["marcador textual", { ack: { lobbyId: "created" } }],
  ["escrita não confirmada", { failSave: true }],
]) test("sem convite: " + nome, async () => {
  const b = boot(opcoes);
  await b.poll();
  assert.equal(b.count(CREATE), 1);
  assert.equal(b.count(INVITE), 0);
  assert.equal(b.lobby.steam_lobby_id, null);
  assert.equal(b.lobby.status, "bot_unavailable");
});

for (const [nome, troca] of [
  ["intruso", r => { r[0].id = id(50); }], ["duplicado", r => { r[0].id = id(1); }],
  ["time trocado", r => { r[0].team = 1; }], ["jogador fora", r => { r[0].team = 4; }],
  ["saída", r => r.pop()], ["extra", r => r.push({ id: id(50), team: 0 })],
]) test("revalida o elenco durante os 5s: " + nome, async () => {
  const b = boot();
  await b.poll();
  b.snapshot(roster());
  const changed = roster();
  troca(changed);
  b.snapshot(changed);
  await b.trigger();
  assert.equal(b.count(LAUNCH), 0);
  assert.equal(b.lobby.status, "open");
});

test("cancelamento antes do lançamento não é sobrescrito", async () => {
  const b = boot();
  await b.poll();
  b.snapshot(roster());
  b.lobby.status = "cancelled";
  await b.trigger();
  assert.equal(b.count(LAUNCH), 0);
  assert.equal(b.lobby.status, "cancelled");
  assert.equal(b.writes.at(-1)[1].status, "idle");
});

test("se ninguém entrar, sala expira e libera o worker", async () => {
  const b = boot();
  await b.poll();
  const clock = b.polls.find(p => p.ms === 60000);
  for (let i = 0; i < 10; i++) await clock.fn();
  assert.equal(b.lobby.status, "cancelled");
  assert.equal(b.count(LAUNCH), 0);
  assert.equal(b.writes.at(-1)[1].status, "idle");
});

for (const [nome, launch] of [
  ["exceção", "throw"], ["timeout", "timeout"], ["ID antes de RUN", { matchId: "11111", state: 1 }],
  ["RUN sem ID", { state: 2, matchId: "0" }], ["outra sala", { state: 2, matchId: "11111", lobbyId: "1234" }],
]) test("não grava em andamento sem confirmação: " + nome, async () => {
  const b = boot({ launch, ack: { matchId: "11111" } });
  await b.poll();
  b.snapshot(roster());
  await b.trigger();
  assert.equal(b.count(LAUNCH), 1);
  assert.equal(b.lobby.status, "bot_unavailable");
  assert(!b.writes.some(([, val]) => val.status === "in_progress"));
  assert.equal(b.writes.at(-1)[1].status, "idle");
});

test("uma sala manual iniciada pelo líder não recebe kick nem sobrescrita", async () => {
  const b = boot({ n: 2, manual: true });
  await b.poll();
  b.snapshot(roster(2));
  b.lobby.status = "in_progress";
  await b.poll();
  await b.trigger();
  assert.equal(b.count(LAUNCH), 0);
  assert.equal(b.count(7081), 0);
  assert.equal(b.lobby.status, "in_progress");
  assert.equal(b.writes.at(-1)[1].status, "idle");
});

test("snapshot atrasado não troca o ID da confirmação de partida", async () => {
  const b = boot({ launch: "stale" });
  await b.poll();
  b.snapshot(roster());
  await b.trigger();
  assert.equal(b.lobby.status, "in_progress");
  assert.equal(b.lobby.dota_match_id, "11111");
});

test("um segundo worker perde a disputa da gravação e não convida", async () => {
  const b = boot();
  const first = b.poll();
  for (let i = 0; !b.count(CREATE) && i < 100; i++) await Promise.resolve();
  assert.equal(b.count(CREATE), 1);
  b.lobby.steam_lobby_id = "999";
  await first;
  assert.equal(b.count(INVITE), 0);
  assert.equal(b.lobby.steam_lobby_id, "999");
  assert.equal(b.lobby.status, "open");
});
