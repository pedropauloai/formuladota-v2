// pnpm conduta:e2e: a conduta da liga de ponta a ponta com uma partida simulada (spec em docs/conduta/spec.md), no
// servidor local com a linha de teste da chave (CONDUTA_FLAG_KEY=conduta_liga_e2e). 10 jogadores de teste e um admin
// de teste; a partida usa o placar de uma partida real como molde, com os jogadores trocados e os times montados pela
// divisão do banco. Confere: a evidência do cron (abandono, desconexão, chat, venda), o abandono de propósito que já
// começa na baixa prioridade, a denúncia pela tela, a anonimidade, a punição aplicada e o descarte pelo admin na tela,
// a revogação, o degrau inicial nas regras do admin, a fila recusando o suspenso, a chance de vitória, o aviso dos 6
// de 10 no canal de teste do Discord e na barra, e a paridade da divisão com o TypeScript.
// Tira as capturas em 1920x1080 e 3440x1440 (CONDUTA_CAPTURAS). Cria e apaga tudo o que usa e devolve a configuração
// da conduta como estava; a chave de produção nunca é tocada. Sai com código diferente de zero se algo falhar. Nunca imprime credencial.
// Rodar a partir da cópia com o .env.local: node <repo>/scripts/conduta/e2e.mjs (ou pnpm conduta:e2e).

import { execSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, openSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright-core";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")])
);
const PORTA = Number(process.env.CONDUTA_E2E_PORT ?? process.env.LOJA_E2E_PORT ?? 3300);
const BASE = `http://localhost:${PORTA}`;
const RUN = randomBytes(3).toString("hex");
const CAPTURAS = process.env.CONDUTA_CAPTURAS ?? join(tmpdir(), "conduta-capturas");
const CHAVE_TESTE = "conduta_liga_e2e";
const MOLDE = "8883379496";
const STEAM_BASE = 76561197960265728n;
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CONFIG_INICIAL = "degrau_inicial_abandono_clicado, degrau_inicial_afk, degrau_inicial_abandono_queda, atualizado_em, atualizado_por";
const PADRAO_INICIAL = { degrau_inicial_abandono_clicado: 2, degrau_inicial_afk: 2, degrau_inicial_abandono_queda: 1 };

const resultados = [];
function check(nome, ok, detalhe = "") {
  resultados.push({ nome, ok });
  console.log(`${ok ? "PASSOU" : "FALHOU"}  ${nome}${detalhe ? `  (${detalhe})` : ""}`);
  if (!ok) throw new Error(`falhou: ${nome}`);
}

async function esperar(fn, ms, cada = 1000) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    const v = await fn();
    if (v) return v;
    await sleep(cada);
  }
  return null;
}

// ---------- Servidor local: o do roteiro de fora, ou um próprio com o ambiente da conduta ----------

async function canalDeTeste() {
  if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_GUILD_ID) return null;
  const canais = await fetch(`https://discord.com/api/v10/guilds/${env.DISCORD_GUILD_ID}/channels`, { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` } }).then((r) => r.json());
  return Array.isArray(canais) ? (canais.find((c) => c.type === 0 && c.name === "🧪丨vendas-teste")?.id ?? null) : null;
}

/** Sobe o servidor com o ambiente da conduta; um que já esteja de pé só vale se quem o subiu passou esse ambiente. */
async function subirServidor(extra, externo) {
  const dePe = () => fetch(`${BASE}/`).then((r) => r.status < 500).catch(() => false);
  if (await dePe()) {
    if (!externo) throw new Error(`a porta ${PORTA} já tem um servidor sem o ambiente da conduta`);
    return null;
  }
  // A saída do servidor vai para um arquivo ao lado das capturas: é onde se lê o erro quando a página dá 500.
  const log = openSync(join(CAPTURAS, "servidor.log"), "w");
  const filho = spawn(`pnpm exec next dev --turbopack --port ${PORTA}`, { cwd: RAIZ, shell: true, stdio: ["ignore", log, log], env: { ...process.env, ...env, ...extra, NEXT_PUBLIC_SITE_URL: BASE } });
  if (!(await esperar(dePe, 180_000, 2000))) {
    derrubar(filho);
    throw new Error(`o servidor local não subiu em 3 minutos (saída em ${join(CAPTURAS, "servidor.log")})`);
  }
  return filho;
}

function derrubar(filho) {
  if (!filho) return;
  try {
    if (process.platform === "win32") execSync(`taskkill /pid ${filho.pid} /T /F`, { stdio: "ignore" });
    else filho.kill();
  } catch {
    // Já tinha saído.
  }
}

// ---------- Jogadores de teste ----------

const MEDALHAS = [80, 75, 65, 54, 45, 35, 25, 15, 52, 61];

async function criarJogador(i, admin = false) {
  const nome = admin ? `PPA Teste ${RUN}` : `Conduta ${i} ${RUN}`;
  const email = `conduta.${RUN}.${admin ? "admin" : i}@formuladota.com.br`;
  const senha = randomBytes(18).toString("base64url");
  // O serviço de autenticação às vezes responde erro passageiro: até 3 tentativas, com o erro inteiro no fim.
  let criado = null;
  for (let tentativa = 1; tentativa <= 3 && !criado; tentativa++) {
    const { data, error } = await db.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { full_name: nome } });
    if (!error) criado = data.user;
    else if (tentativa === 3) throw new Error(`usuário de teste ${nome}: ${JSON.stringify({ status: error.status, code: error.code, message: error.message })}`);
    else await sleep(3000);
  }
  const id = criado.id;
  const steam = STEAM_BASE + 4294000000n + BigInt(Math.floor(Math.random() * 900000));
  const passos = [
    db.from("steam_links").insert({ user_id: id, steam_id_64: String(steam), persona: nome }),
    db.from("profiles").update({ is_tester: true, is_admin: admin, region: "BR", region_chosen: true, doctrine_accepted_at: new Date().toISOString(), doctrine_version: 1 }).eq("id", id),
    db.from("user_stats_extended").upsert({ user_id: id, career: { rankTier: admin ? 80 : MEDALHAS[i], leaderboardRank: null }, source: "opendota", last_synced_at: new Date().toISOString() }, { onConflict: "user_id" }),
  ];
  for (const r of await Promise.all(passos)) if (r.error) throw new Error(`preparar ${nome}: ${r.error.message}`);
  return { id, nome, email, senha, dotaId: Number(steam - STEAM_BASE) };
}

async function cookiesDe(jogador) {
  const pote = new Map();
  const cliente = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...pote.values()].map(({ name, value }) => ({ name, value })), setAll: (l) => l.forEach((c) => pote.set(c.name, c)) },
  });
  const { error } = await cliente.auth.signInWithPassword({ email: jogador.email, password: jogador.senha });
  if (error) throw new Error(`login de teste ${jogador.nome}: ${error.message}`);
  return [...pote.values()].filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, domain: "localhost", path: "/", sameSite: "Lax" }));
}

async function clienteDe(jogador) {
  const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email: jogador.email, password: jogador.senha });
  if (error) throw new Error(`sessão de ${jogador.nome}: ${error.message}`);
  return c;
}

// ---------- A partida simulada ----------

const FUNCOES = ["safelane", "midlane", "offlane", "support", "support_dedicated"];

/** Times pela divisão do banco (a mesma da formação), a partir das medalhas dos 10. */
async function times(jogadores) {
  const forca = (rt) => {
    const medalha = Math.floor(rt / 10);
    const estrelas = rt % 10;
    if (medalha >= 8) return 5620;
    if (medalha === 7) return 4620 + Math.max(0, Math.min(5, estrelas) - 1) * 200 + 100;
    return (medalha - 1) * 770 + Math.max(0, Math.min(5, estrelas) - 1) * 154 + 77;
  };
  const entrada = jogadores.map((j, i) => ({ entry_id: `e${i}`, user_id: j.id, roles: FUNCOES, forca: forca(MEDALHAS[i]), unidade: `e${i}` }));
  const { data, error } = await db.rpc("liga_melhor_divisao", { p_jogadores: entrada });
  if (error || !data) throw new Error(`divisão dos times: ${error?.message ?? "nula"}`);
  return data;
}

async function montarPartida(estado, jogadores, divisao) {
  const { data: molde, error } = await db.from("matches").select("id, radiant_win, radiant_score, dire_score, duracao_min, game_mode, lobby_type, patch").eq("dota_match_id", MOLDE).single();
  if (error) throw new Error(`partida molde: ${error.message}`);
  const [{ data: linhas }, { data: det }] = await Promise.all([
    db.from("match_players").select("*").eq("match_id", molde.id).order("player_slot"),
    db.from("match_details").select("teamfights, objectives, picks_bans, game_mode, lobby_type").eq("match_id", molde.id).single(),
  ]);
  const dota = `99${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  estado.dota = dota;
  const porId = new Map(jogadores.map((j) => [j.id, j]));
  const radiant = divisao.radiant.map((a) => ({ ...porId.get(a.user_id), role: a.role, team: "radiant" }));
  const dire = divisao.dire.map((a) => ({ ...porId.get(a.user_id), role: a.role, team: "dire" }));
  const lugares = [...radiant, ...dire];

  const { data: sala, error: e1 } = await db
    .from("lobbies")
    .insert({ name: `Conduta e2e ${RUN}`, password: randomBytes(4).toString("hex"), game_mode: "all_pick", status: "completed", created_by: lugares[0].id, dota_match_id: dota, ended_at: new Date().toISOString(), result_discord_posted_at: new Date().toISOString(), formed_discord_posted_at: new Date().toISOString() })
    .select("id")
    .single();
  if (e1) throw new Error(`sala: ${e1.message}`);
  estado.lobby = sala.id;
  const assign = lugares.map((l) => ({ user_id: l.id, team: l.team, role: l.role, accepted: true, name: l.nome, is_test: true }));
  const passos = [
    db.from("match_proposals").insert({ status: "confirmed", assignments: assign, expires_at: new Date().toISOString(), lobby_id: sala.id }),
    db.from("lobby_players").insert(lugares.map((l) => ({ lobby_id: sala.id, user_id: l.id, team: l.team, role: l.role, slot: FUNCOES.indexOf(l.role) }))),
  ];
  for (const r of await Promise.all(passos)) if (r.error) throw new Error(`elenco: ${r.error.message}`);

  const { data: partida, error: e2 } = await db
    .from("matches")
    .insert({ lobby_id: sala.id, dota_match_id: dota, data_agendada: new Date().toISOString(), status: "realizada", radiant_win: molde.radiant_win, radiant_score: molde.radiant_score, dire_score: molde.dire_score, duracao_min: molde.duracao_min, game_mode: molde.game_mode, lobby_type: molde.lobby_type, patch: molde.patch, match_dataset: "opendota", enriched_at: new Date().toISOString(), mmr_applied_at: new Date().toISOString() })
    .select("id")
    .single();
  if (e2) throw new Error(`partida: ${e2.message}`);
  estado.match = partida.id;

  // O que cada um "fez": J2 clicou em abandonar, J3 caiu 200 s e voltou, J5 vendeu 6.482 de ouro em itens, J6 xingou.
  const slotDe = {};
  const kDe = {};
  const linhasNovas = linhas.map((orig, k) => {
    const j = lugares[k];
    const idx = jogadores.findIndex((x) => x.id === j.id);
    slotDe[idx] = orig.player_slot;
    kDe[idx] = k;
    const saida = idx === 2 ? 3 : 0;
    const raw = { ...orig.raw_opendota, account_id: j.dotaId, personaname: j.nome, leaver_status: saida };
    raw.connection_log = idx === 3 ? [{ type: "connection_log", event: "disconnect", time: 1200, slot: k, player_slot: orig.player_slot }, { type: "connection_log", event: "reconnect", time: 1400, slot: k, player_slot: orig.player_slot }] : [];
    raw.gold_reasons = { ...(orig.raw_opendota?.gold_reasons ?? {}), 6: idx === 5 ? 6482 : 0 };
    const copia = { ...orig };
    delete copia.id;
    delete copia.enriched_at;
    return { ...copia, match_id: partida.id, user_id: j.id, steam_account_id: j.dotaId, personaname: j.nome, rank_tier: MEDALHAS[idx], leaver_status: saida, raw_opendota: raw };
  });
  estado.slotDe = slotDe;
  const chat = [
    { type: "chatwheel", key: "111010", slot: 0, player_slot: linhas[0].player_slot, time: -80 },
    { type: "chat", key: "glhf", slot: 1, player_slot: linhas[1].player_slot, time: -60 },
    { type: "chat", key: "seu LIXO, se mata", slot: kDe[6], player_slot: slotDe[6], time: 905 },
  ];
  const passos2 = [
    db.from("match_players").insert(linhasNovas),
    db.from("match_details").insert({ match_id: partida.id, dota_match_id: dota, teamfights: det.teamfights, objectives: det.objectives, picks_bans: det.picks_bans, chat, game_mode: det.game_mode, lobby_type: det.lobby_type }),
  ];
  for (const r of await Promise.all(passos2)) if (r.error) throw new Error(`placar: ${r.error.message}`);
}

// ---------- Navegador e capturas ----------

async function abrir(browser, jogador, viewport = { width: 1920, height: 1080 }) {
  const contexto = await browser.newContext({ userAgent: USER_AGENT, locale: "pt-BR", viewport });
  // A coluna de amigos fechada (sidebar_expanded=0): a captura mostra a tela da conduta, não a lista vazia de amigos.
  await contexto.addCookies([
    { name: "NEXT_LOCALE", value: "pt", domain: "localhost", path: "/" },
    { name: "sidebar_expanded", value: "0", domain: "localhost", path: "/" },
    ...(await cookiesDe(jogador)),
  ]);
  return contexto;
}

async function capturar(browser, jogador, url, seletor, nome, preparar) {
  for (const [w, h] of [[1920, 1080], [3440, 1440]]) {
    if (preparar) await preparar();
    const contexto = await abrir(browser, jogador, { width: w, height: h });
    const pagina = await contexto.newPage();
    // Erro de console na tela capturada fica registrado (o selo "Issue" do modo de desenvolvimento vem daqui).
    const erros = new Set();
    pagina.on("console", (m) => m.type() === "error" && erros.add(m.text().slice(0, 300)));
    pagina.on("pageerror", (e) => erros.add(e.message.slice(0, 300)));
    await pagina.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
    await pagina.waitForSelector(seletor, { timeout: 120_000 });
    await sleep(1500);
    for (const e of erros) console.log(`AVISO  console em ${nome} (${w}x${h}): ${e}`);
    await pagina.locator(seletor).first().scrollIntoViewIfNeeded();
    await sleep(800);
    await pagina.screenshot({ path: join(CAPTURAS, `${nome}-${w}x${h}.png`) });
    await contexto.close();
  }
}

async function cron() {
  const r = await fetch(`${BASE}/api/cron/finalize-matches?so=conduta`, { method: "POST", headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}

// ---------- Limpeza ----------

async function limpar(estado) {
  const ids = estado.jogadores.map((j) => j.id);
  const passos = [
    db.from("feature_flags").update({ enabled: false }).eq("key", CHAVE_TESTE),
    ids.length ? db.from("match_queue").delete().in("user_id", ids) : null,
    ids.length ? db.from("conduta_extrato").delete().in("user_id", ids) : null,
    db.from("liga_avisos_fila").delete().eq("is_test", true).gte("criado_em", estado.inicio),
    estado.admin ? db.from("admin_audit_log").delete().eq("admin_user_id", estado.admin.id) : null,
    // A configuração volta a ser a de antes do teste, inclusive quem a salvou por último.
    estado.config ? db.from("conduta_config").update(estado.config).eq("id", 1) : null,
  ].filter(Boolean);
  for (const r of await Promise.all(passos)) if (r.error) console.error("limpeza:", r.error.message);
  if (estado.lobby) {
    for (const [tabela, coluna, valor] of [
      ["conduta_denuncias", "lobby_id", estado.lobby],
      ["conduta_evidencias", "lobby_id", estado.lobby],
      ["conduta_partidas", "lobby_id", estado.lobby],
      ["match_details", "match_id", estado.match],
      ["match_players", "match_id", estado.match],
      ["matches", "id", estado.match],
      ["match_proposals", "lobby_id", estado.lobby],
      ["lobby_players", "lobby_id", estado.lobby],
      ["lobbies", "id", estado.lobby],
    ]) {
      if (!valor) continue;
      const { error } = await db.from(tabela).delete().eq(coluna, valor);
      if (error) console.error(`limpeza ${tabela}:`, error.message);
    }
  }
  for (const j of [...estado.jogadores, ...(estado.admin ? [estado.admin] : [])]) {
    const { error } = await db.auth.admin.deleteUser(j.id);
    if (error) console.error("apagar usuário de teste:", error.message);
  }
}

// ---------- O roteiro ----------

async function main() {
  mkdirSync(CAPTURAS, { recursive: true });
  const estado = { inicio: new Date().toISOString(), jogadores: [], admin: null, lobby: null, match: null, config: null };
  const externo = Boolean(process.env.CRON_SECRET) && process.env.CONDUTA_FLAG_KEY === CHAVE_TESTE;
  const canal = process.env.CONDUTA_AVISO_CANAL_TESTE || (await canalDeTeste());
  const extra = { CONDUTA_FLAG_KEY: CHAVE_TESTE, CRON_SECRET: process.env.CRON_SECRET || randomBytes(24).toString("hex"), ...(canal ? { CONDUTA_AVISO_CANAL_TESTE: canal } : {}) };
  const servidor = await subirServidor(extra, externo);
  Object.assign(process.env, extra);
  let browser = null;
  try {
    await db.from("feature_flags").update({ enabled: true }).eq("key", CHAVE_TESTE);
    // O roteiro confere o padrão dos degraus iniciais (2, 2 e 1); outro valor salvo no admin volta no fim.
    const { data: config, error: eConfig } = await db.from("conduta_config").select(CONFIG_INICIAL).eq("id", 1).single();
    if (eConfig) throw new Error(`configuração da conduta: ${eConfig.message}`);
    estado.config = config;
    await db.from("conduta_config").update(PADRAO_INICIAL).eq("id", 1);
    for (let i = 0; i < 10; i++) estado.jogadores.push(await criarJogador(i));
    estado.admin = await criarJogador(0, true);
    const J = estado.jogadores;
    const divisao = await times(J);
    check("os times da partida saem da divisão do banco, com os dois mais fortes separados", divisao.mais_fortes_separados === true, `diferença ${divisao.diferenca}`);
    await montarPartida(estado, J, divisao);

    // 1. O cron avalia a partida: evidência e punição automática.
    const r1 = await cron();
    check("o cron da conduta responde 200 e avalia 1 partida", r1.status === 200 && r1.corpo?.tasks?.["conduta-partidas"]?.avaliadas === 1, JSON.stringify(r1.corpo?.tasks?.["conduta-partidas"]));
    const { data: ev } = await db.from("conduta_evidencias").select("user_id, tipo, motivo, automatica, status").eq("lobby_id", estado.lobby);
    const tem = (j, tipo, status) => (ev ?? []).some((e) => e.user_id === J[j].id && e.tipo === tipo && e.status === status);
    check("abandono clicado (saída 3) vira evidência aplicada", tem(2, "saida_valve", "aplicada"));
    check("desconexão de 200 s com volta vira evidência aplicada", tem(3, "desconexao", "aplicada"));
    check("venda de 6.482 de ouro fica pendente para o PPA", tem(5, "venda_itens", "pendente"));
    check("chat com palavra da lista fica pendente para o PPA", tem(6, "chat", "pendente"));
    check("ninguém mais ganhou evidência", (ev ?? []).length === 4, `${(ev ?? []).length} evidências`);
    const { data: ext } = await db.from("conduta_extrato").select("user_id, punicao, degrau, tolerancia, partidas, origem").eq("lobby_id", estado.lobby);
    const doJ = (j) => (ext ?? []).find((e) => e.user_id === J[j].id);
    check(
      "o abandono de propósito pune sozinho e já começa na baixa prioridade (degrau 2, 3 partidas)",
      doJ(2)?.punicao === "baixa_prioridade" && doJ(2)?.degrau === 2 && doJ(2)?.partidas === 3 && !doJ(2)?.tolerancia,
      JSON.stringify(doJ(2))
    );
    check("a desconexão com volta é só aviso tolerado", doJ(3)?.punicao === "aviso" && doJ(3)?.degrau === null && doJ(3)?.tolerancia === true);
    const r2 = await cron();
    const { count: depois } = await db.from("conduta_extrato").select("id", { count: "exact", head: true }).eq("lobby_id", estado.lobby);
    check("rodar o cron de novo não pune de novo", r2.status === 200 && depois === 2);

    // 2. Denúncia pela tela (J0 denuncia J6), com a captura.
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const ctx0 = await abrir(browser, J[0]);
    const p0 = await ctx0.newPage();
    await p0.goto(`${BASE}/partida/historico/${estado.dota}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
    await p0.waitForSelector("[data-conduta-partida]", { timeout: 120_000 });
    check("o placar mostra a conduta da partida para quem jogou, sem a própria linha", (await p0.locator("[data-conduta-jogador]").count()) === 9);
    await p0.click(`[data-conduta-denunciar="${J[6].id}"]`);
    await p0.waitForSelector("[data-conduta-dialogo]");
    await p0.check('[data-conduta-motivo="comunicacao_toxica"]');
    await p0.fill("[data-conduta-texto]", "Xingou o time no chat depois do primeiro abate.");
    await p0.screenshot({ path: join(CAPTURAS, "denuncia-dialogo-1920x1080.png") });
    await p0.click("[data-conduta-enviar]");
    await p0.waitForSelector(`[data-conduta-jogador="${J[6].id}"] [data-conduta-denunciado]`, { timeout: 60_000 });
    await ctx0.close();
    const { data: den } = await db.from("conduta_denuncias").select("denunciante_id, motivo, texto, status").eq("lobby_id", estado.lobby).eq("denunciado_id", J[6].id);
    check("a denúncia pela tela ficou gravada, pendente", den?.length === 1 && den[0].motivo === "comunicacao_toxica" && den[0].status === "pendente" && den[0].denunciante_id === J[0].id);
    const c1 = await clienteDe(J[1]);
    const { data: d1 } = await c1.rpc("conduta_denunciar", { p_lobby: estado.lobby, p_denunciado: J[6].id, p_motivo: "comunicacao_toxica", p_texto: "" });
    const { data: d2 } = await c1.rpc("conduta_denunciar", { p_lobby: estado.lobby, p_denunciado: J[6].id, p_motivo: "afk", p_texto: "" });
    check("a segunda pessoa denuncia uma vez só", d1 === "ok" && d2 === "ja_denunciou", `${d1}, ${d2}`);
    const c6 = await clienteDe(J[6]);
    const { data: vistas } = await c6.from("conduta_denuncias").select("id");
    check("o denunciado não vê denúncia nenhuma", (vistas ?? []).length === 0);
    const cFora = await clienteDe(estado.admin);
    const { data: fora } = await cFora.rpc("conduta_denunciar", { p_lobby: estado.lobby, p_denunciado: J[6].id, p_motivo: "afk", p_texto: "" });
    check("quem não jogou não denuncia", fora === "nao_jogou", fora);
    await capturar(browser, J[0], `/partida/historico/${estado.dota}`, "[data-conduta-partida]", "denuncia-placar");

    // 3. O admin decide na tela: suspensão para J6, descarte para J5, revogação do aviso tolerado de J3.
    await capturar(browser, estado.admin, "/admin/conduta", `[data-conduta-pendencia="${J[6].id}"]`, "admin-conduta");
    const ctxA = await abrir(browser, estado.admin);
    const pa = await ctxA.newPage();
    await pa.goto(`${BASE}/admin/conduta`, { waitUntil: "domcontentloaded", timeout: 180_000 });
    const linha6 = pa.locator(`[data-conduta-pendencia="${J[6].id}"]`);
    await linha6.waitFor({ timeout: 120_000 });
    check("a fila do admin traz as 2 denúncias e o chat de J6", (await linha6.locator("[data-conduta-denuncia]").count()) === 2 && (await linha6.locator('[data-conduta-evidencia="chat"]').count()) === 1);
    check("o degrau sugerido para J6 é o 1 (sem histórico)", (await linha6.locator("[data-conduta-aplicar-degrau]").inputValue()) === "1");
    await linha6.locator("[data-conduta-aplicar-motivo]").selectOption("comunicacao_toxica");
    await linha6.locator("[data-conduta-aplicar-degrau]").selectOption("3");
    await linha6.locator("[data-conduta-aplicar-nota]").fill("Xingou o time no chat.");
    await linha6.locator("[data-conduta-aplicar]").click();
    await pa.locator(`[data-conduta-pendencia="${J[6].id}"]`).waitFor({ state: "detached", timeout: 60_000 });
    const { data: susp } = await db.from("conduta_extrato").select("punicao, degrau, origem, ate, observacao, decidido_por").eq("user_id", J[6].id).single();
    const diasAte = susp ? (new Date(susp.ate).getTime() - Date.now()) / 86_400_000 : 0;
    check("o admin aplicou a suspensão de 7 dias pela tela", susp?.punicao === "suspensao" && susp.degrau === 3 && susp.origem === "admin" && susp.decidido_por === estado.admin.id && diasAte > 6.9 && diasAte < 7.01, susp?.ate);
    const { data: aplicadas } = await db.from("conduta_denuncias").select("status").eq("denunciado_id", J[6].id);
    check("as denúncias de J6 viraram aplicadas", (aplicadas ?? []).length === 2 && aplicadas.every((d) => d.status === "aplicada"));
    await pa.locator(`[data-conduta-pendencia="${J[5].id}"] [data-conduta-descartar]`).click();
    await pa.locator(`[data-conduta-pendencia="${J[5].id}"]`).waitFor({ state: "detached", timeout: 60_000 });
    const { data: venda } = await db.from("conduta_evidencias").select("status").eq("user_id", J[5].id).single();
    check("o admin descartou a venda de itens de J5", venda?.status === "descartada");
    const linhaJ3 = pa.locator('[data-conduta-extrato-admin="aviso"]', { hasText: J[3].nome });
    await linhaJ3.locator("[data-conduta-revogar]").click();
    await linhaJ3.locator("[data-conduta-revogar-motivo]").fill("Queda de internet confirmada.");
    await linhaJ3.locator("[data-conduta-revogar-confirmar]").click();
    const revogada = await esperar(async () => (await db.from("conduta_extrato").select("revogado_em, revogado_motivo").eq("user_id", J[3].id).single()).data?.revogado_em, 30_000);
    check("o admin revogou o aviso de J3, com o motivo", Boolean(revogada));
    // O degrau inicial de cada saída aparece nas regras e muda pela tela; o roteiro devolve o padrão em seguida.
    const inicial = (q) => pa.locator(`[data-conduta-inicial="${q}"]`);
    const vistos = [await inicial("abandono-clicado").inputValue(), await inicial("afk").inputValue(), await inicial("abandono-queda").inputValue()];
    check("as regras mostram o degrau inicial de cada saída (2, 2 e 1)", vistos.join(",") === "2,2,1", vistos.join(","));
    const salvarRegras = async (afk) => {
      await inicial("afk").selectOption(afk);
      await pa.click("[data-conduta-salvar-regras]");
      const gravado = await esperar(async () => (await db.from("conduta_config").select("degrau_inicial_afk").eq("id", 1).single()).data?.degrau_inicial_afk === Number(afk), 30_000);
      await pa.waitForFunction(() => !document.querySelector("[data-conduta-salvar-regras]")?.hasAttribute("disabled"), null, { timeout: 30_000 });
      return Boolean(gravado);
    };
    check("o admin muda pela tela o degrau em que o AFK começa", await salvarRegras("3"));
    check("e devolve o AFK ao degrau 2", await salvarRegras("2"));
    await ctxA.close();
    await capturar(browser, estado.admin, "/admin/conduta", '[data-conduta-inicial="afk"]', "admin-regras");

    // 4. A chance de vitória na tela da partida é a do Elo sobre as médias da divisão.
    const mediaR = divisao.soma_radiant / 5;
    const mediaD = divisao.soma_dire / 5;
    const esperado = Math.round(100 / (1 + 10 ** ((mediaD - mediaR) / 400)));
    const ctxC = await abrir(browser, J[0]);
    const pc = await ctxC.newPage();
    await pc.goto(`${BASE}/partida/${estado.dota}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
    await pc.waitForSelector("[data-conduta-chance]", { timeout: 120_000 });
    const chances = await pc.locator("[data-conduta-chance]").allInnerTexts();
    check("a tela da partida mostra a chance de cada time", chances[0]?.startsWith(`${esperado}%`) && chances[1]?.startsWith(`${100 - esperado}%`), chances.join(" / "));
    await ctxC.close();
    await capturar(browser, J[0], `/partida/${estado.dota}`, "[data-conduta-chance]", "chance-de-vitoria");

    // 5. A fila recusa o suspenso; a situação aparece na aba Conduta dele.
    const { error: eFila } = await c6.from("match_queue").insert({ user_id: J[6].id, roles: FUNCOES, game_mode: "all_pick", game_modes: ["all_pick"], status: "waiting" });
    check("a fila recusa o suspenso (policy do banco)", eFila?.code === "42501", eFila?.code);
    const { data: bloq } = await c6.rpc("conduta_eu_bloqueado");
    check("o próprio suspenso sabe que está bloqueado", bloq === true);
    const c0 = await clienteDe(J[0]);
    const { error: eLivre } = await c0.from("match_queue").insert({ user_id: J[0].id, roles: FUNCOES, game_mode: "all_pick", game_modes: ["all_pick"], status: "waiting" });
    check("quem não está suspenso entra na fila", !eLivre, eLivre?.message);
    await db.from("match_queue").delete().eq("user_id", J[0].id);
    await capturar(browser, J[6], "/me?tab=conduta", '[data-conduta-liga="suspenso"]', "jogador-suspenso");
    await capturar(browser, J[2], "/me?tab=conduta", '[data-conduta-liga="baixa_prioridade"]', "jogador-baixa-prioridade");

    // 6. O aviso dos 6 de 10: uma entrada por vez, um aviso só, no canal de teste e na barra. J2 fica de fora: a baixa
    // prioridade dele não conta para o aviso.
    for (const j of [0, 1, 3, 4, 5, 7]) await db.from("match_queue").insert({ user_id: J[j].id, roles: FUNCOES, game_mode: "all_pick", game_modes: ["all_pick"], status: "waiting" });
    const { data: avisos } = await db.from("liga_avisos_fila").select("jogadores, is_test").gte("criado_em", estado.inicio).eq("is_test", true);
    check("a fila em 6 de 10 cria o aviso de teste", avisos?.length === 1 && avisos[0].jogadores === 6);
    await db.from("match_queue").insert({ user_id: J[9].id, roles: FUNCOES, game_mode: "all_pick", game_modes: ["all_pick"], status: "waiting" });
    const { count: nAvisos } = await db.from("liga_avisos_fila").select("id", { count: "exact", head: true }).gte("criado_em", estado.inicio).eq("is_test", true);
    check("a sétima entrada não repete o aviso", nAvisos === 1);
    const r3 = await cron();
    if (canal) {
      check("o cron posta o aviso no Discord", r3.corpo?.tasks?.["conduta-aviso-fila"]?.postados === 1, JSON.stringify(r3.corpo?.tasks?.["conduta-aviso-fila"]));
      const msg = await esperar(async () => {
        const m = await fetch(`https://discord.com/api/v10/channels/${canal}/messages?limit=10`, { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` } }).then((r) => r.json());
        return Array.isArray(m) ? m.find((x) => x.content?.startsWith("[TESTE] A fila da liga chegou a 6 de 10")) : null;
      }, 30_000, 2000);
      check("a mensagem chegou ao canal de teste do Discord", Boolean(msg));
    } else {
      console.log("AVISO  sem o canal de teste do Discord: o post não foi conferido");
    }
    // O sinal de vida da fila vale 45 s: renova antes de cada captura, como o navegador de quem espera faria.
    await capturar(browser, J[8], "/dashboard", "[data-conduta-aviso-fila]", "aviso-fila-barra", async () => {
      await db.from("match_queue").update({ last_heartbeat: new Date().toISOString() }).in("user_id", [0, 1, 3, 4, 5, 7, 9].map((j) => J[j].id));
    });
    await db.from("match_queue").update({ status: "cancelled" }).in("user_id", J.map((j) => j.id));

    // 7. A divisão do banco é a do TypeScript em 200 cenários sorteados.
    const paridade = await new Promise((resolve) => {
      const p = spawn(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--config", "scripts/conduta/vitest.config.ts", "paridade"], {
        cwd: RAIZ,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY },
      });
      let saida = "";
      p.stdout.on("data", (d) => (saida += d));
      p.on("exit", (codigo) => resolve({ codigo, linha: saida.split("\n").find((l) => l.includes("cenários;")) ?? "" }));
    });
    check("a divisão do banco e a do TypeScript escolhem igual", paridade.codigo === 0, paridade.linha.trim());
  } finally {
    if (browser) await browser.close();
    await limpar(estado);
    derrubar(servidor);
  }
  const { count: sobras } = await db.from("lobbies").select("id", { count: "exact", head: true }).eq("name", `Conduta e2e ${RUN}`);
  check("a limpeza não deixou a partida de teste no banco", sobras === 0);
  console.log(`\n${resultados.length} verificações passaram. Capturas em ${CAPTURAS}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
