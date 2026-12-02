// pnpm chat:e2e: o chat global de ponta a ponta (spec em docs/comunicacao/chat-global.md), no servidor local com a linha de
// teste da chave (CHAT_GLOBAL_FLAG_KEY=chat_global_e2e), que só lê e grava mensagem de teste no tópico chat-global-teste.
// Dois jogadores de teste (A e B, amigos e no mesmo grupo), um admin de teste e um visitante, cada um no seu Chrome sem
// janela. Confere: a Global abre primeiro; a mensagem chega em tempo real aos outros três; o Broadcast leva só o público e
// o que um navegador forja não chega; o ritmo recusa (no navegador e no servidor); a repetição recusa (nos dois); a palavra
// da lista bloqueia e fica no registro; o visitante só lê e vê o botão do Discord; a denúncia chega ao /admin/chat; o
// admin apaga (some na hora para todos) e silencia (pelo chat, por 1 hora); o silenciado não escreve; tirar o silêncio
// libera; as abas da conversa individual e do grupo continuam funcionando, com a marca de não lida; a largura do painel
// em 1920, 3440, 1366 e 390 sem cobrir o mini perfil nem o botão de jogar. Tira as capturas em 1920x1080, 3440x1440,
// 1366x768 e 390x844.
// Cria e apaga tudo o que usa e devolve a linha de teste da chave como estava; a chave de produção nunca é tocada. Sai com
// código diferente de zero se algo falhar. Nunca imprime credencial.
// Rodar a partir da cópia com o .env.local: node <repo>/scripts/chat-global/e2e.mjs (ou pnpm chat:e2e).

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
const PORTA = Number(process.env.CHAT_E2E_PORT ?? process.env.LOJA_E2E_PORT ?? 3410);
const BASE = `http://localhost:${PORTA}`;
const RUN = randomBytes(3).toString("hex");
const CAPTURAS = process.env.CHAT_CAPTURAS ?? join(tmpdir(), "chat-global-capturas");
const CHAVE_TESTE = "chat_global_e2e";
const TOPICO = "chat-global-teste";
const PUBLICO = "autorId,em,foto,id,nick,texto";
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const STEAM_BASE = 76561197960265728n;
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const resultados = [];
function check(nome, ok, detalhe = "") {
  resultados.push({ nome, ok });
  console.log(`${ok ? "PASSOU" : "FALHOU"}  ${nome}${detalhe ? `  (${detalhe})` : ""}`);
  if (!ok) throw new Error(`falhou: ${nome}`);
}

async function esperar(fn, ms, cada = 500) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    const v = await fn();
    if (v) return v;
    await sleep(cada);
  }
  return null;
}

// ---------- Servidor local: o do roteiro de fora, ou um próprio com a linha de teste da chave ----------

async function subirServidor(externo) {
  const dePe = () => fetch(`${BASE}/`).then((r) => r.status < 500).catch(() => false);
  if (await dePe()) {
    if (!externo) throw new Error(`a porta ${PORTA} já tem um servidor sem CHAT_GLOBAL_FLAG_KEY=${CHAVE_TESTE}`);
    return null;
  }
  const log = openSync(join(CAPTURAS, "servidor.log"), "w");
  const filho = spawn(`pnpm exec next dev --turbopack --port ${PORTA}`, {
    cwd: RAIZ, shell: true, stdio: ["ignore", log, log],
    env: { ...process.env, ...env, CHAT_GLOBAL_FLAG_KEY: CHAVE_TESTE, NEXT_PUBLIC_SITE_URL: BASE },
  });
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

// ---------- Contas de teste ----------

async function criarJogador(rotulo, admin = false) {
  const nome = `${rotulo} ${RUN}`;
  const email = `chat.${RUN}.${rotulo.toLowerCase().replace(/\W+/g, "")}@formuladota.com.br`;
  const senha = randomBytes(18).toString("base64url");
  let criado = null;
  for (let tentativa = 1; tentativa <= 3 && !criado; tentativa++) {
    const { data, error } = await db.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { full_name: nome } });
    if (!error) criado = data.user;
    else if (tentativa === 3) throw new Error(`usuário de teste ${nome}: ${JSON.stringify({ status: error.status, code: error.code, message: error.message })}`);
    else await sleep(3000);
  }
  const id = criado.id;
  const steam = STEAM_BASE + 4295000000n + BigInt(Math.floor(Math.random() * 900000));
  const passos = [
    db.from("steam_links").insert({ user_id: id, steam_id_64: String(steam), persona: nome }),
    db.from("profiles").update({ username: nome, is_tester: true, is_admin: admin, region: "BR", region_chosen: true, doctrine_accepted_at: new Date().toISOString(), doctrine_version: 1 }).eq("id", id),
  ];
  for (const r of await Promise.all(passos)) if (r.error) throw new Error(`preparar ${nome}: ${r.error.message}`);
  return { id, nome, email, senha };
}

async function cookiesDe(j) {
  const pote = new Map();
  const cliente = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...pote.values()].map(({ name, value }) => ({ name, value })), setAll: (l) => l.forEach((c) => pote.set(c.name, c)) },
  });
  let erro = null;
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    const { error } = await cliente.auth.signInWithPassword({ email: j.email, password: j.senha });
    if (!error) {
      erro = null;
      break;
    }
    erro = error;
    await sleep(2000);
  }
  if (erro) throw new Error(`login de teste ${j.nome}: ${erro.message}`);
  return [...pote.values()].filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, domain: "localhost", path: "/", sameSite: "Lax" }));
}

// ---------- Navegador ----------

async function abrir(browser, j, viewport = { width: 1920, height: 1080 }) {
  const contexto = await browser.newContext({ userAgent: USER_AGENT, locale: "pt-BR", viewport });
  // A coluna de amigos fechada (sidebar_expanded=0): a captura mostra a página com o chat, não a lista de amigos.
  await contexto.addCookies([
    { name: "NEXT_LOCALE", value: "pt", domain: "localhost", path: "/" },
    { name: "sidebar_expanded", value: "0", domain: "localhost", path: "/" },
    ...(j ? await cookiesDe(j) : []),
  ]);
  return contexto;
}

async function pagina(contexto, url = "/") {
  const p = await contexto.newPage();
  const erros = new Set();
  p.on("pageerror", (e) => erros.add(e.message.slice(0, 300)));
  p.erros = erros;
  await p.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await p.waitForSelector("[data-chat-abrir]", { timeout: 120_000 });
  // O selo do modo de desenvolvimento do Next fica no canto de baixo à esquerda, onde mora o botão do chat no celular;
  // em produção ele não existe.
  await semSeloDoNext(p);
  return p;
}

async function semSeloDoNext(p) {
  await p.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
}

async function abrirChat(p) {
  if ((await p.locator('[data-chat-bar="aberto"]').count()) === 0) await p.click("[data-chat-abrir]");
  await p.waitForSelector('[data-chat-global-pronto="sim"]', { timeout: 60_000 });
}

const linha = (p, texto) => p.locator("[data-chat-global] [data-chat-linha]", { hasText: texto });
const aviso = (p) => p.locator("[data-chat-global] [data-chat-aviso]");
/** O aviso em uma linha embaixo do campo, ou "" quando não há. */
const textoDoAviso = (p) => aviso(p).first().textContent({ timeout: 1000 }).then((t) => (t ?? "").trim(), () => "");

async function mandar(p, texto) {
  await p.fill("[data-chat-global] [data-chat-campo]", texto);
  await p.click("[data-chat-global] [data-chat-enviar]");
}

async function noBanco(texto) {
  const { data } = await db.from("chat_global_mensagens").select("id, autor_id, texto, is_test").eq("texto", texto);
  return data ?? [];
}

async function caixa(p, seletor) {
  const l = p.locator(seletor).first();
  return (await l.count()) ? l.boundingBox() : null;
}

const cruza = (a, b) => !!a && !!b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** O painel aberto mede o que a spec diz e não cobre o mini perfil nem o botão de jogar. */
async function medirPainel(p, largura, nome) {
  const painel = await caixa(p, "[data-chat-painel]");
  const mini = await caixa(p, "div.fixed.left-4.bottom-4");
  const jogar = await caixa(p, '[data-cta="jogar-com-o-ppa"], [data-cta="jogar-dota"]');
  const detalhe = `painel ${Math.round(painel?.width ?? 0)}x${Math.round(painel?.height ?? 0)} em x=${Math.round(painel?.x ?? 0)}`;
  check(`${nome}: o painel tem ${largura} px de largura`, !!painel && Math.abs(painel.width - largura) <= 2, detalhe);
  check(`${nome}: o painel não cobre o mini perfil nem o botão de jogar`, !cruza(painel, mini) && !cruza(painel, jogar), detalhe);
}

async function capturar(p, nome) {
  await sleep(800);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
}

// ---------- O Realtime visto de fora (chave anon, como um navegador qualquer) ----------

async function ouvinteAnonimo() {
  const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const recebidos = [];
  const canal = c.channel(TOPICO, { config: { private: true } });
  canal.on("broadcast", { event: "mensagem" }, (m) => recebidos.push(m.payload));
  const estado = await new Promise((res) => {
    canal.subscribe((s) => (s === "SUBSCRIBED" || s === "CHANNEL_ERROR" || s === "TIMED_OUT") && res(s));
    setTimeout(() => res("sem resposta"), 15_000);
  });
  return { c, canal, recebidos, estado };
}

async function forjar(texto) {
  const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const falsa = { id: 999_999_999, autorId: "00000000-0000-4000-8000-000000000000", nick: "Forjada", foto: null, texto, em: new Date().toISOString() };
  for (const privado of [true, false]) {
    const canal = c.channel(TOPICO, { config: { private: privado } });
    await new Promise((res) => {
      canal.subscribe((s) => s === "SUBSCRIBED" && res(s));
      setTimeout(res, 10_000);
    });
    await canal.send({ type: "broadcast", event: "mensagem", payload: falsa });
    await c.removeChannel(canal);
  }
}

// ---------- Limpeza ----------

async function limpar(estado) {
  const ids = [estado.a, estado.b, estado.admin].filter(Boolean).map((j) => j.id);
  if (ids.length) {
    const lista = `(${ids.join(",")})`;
    // Em fila, na ordem das chaves estrangeiras: o grupo leva os membros e as mensagens dele; a conversa, as dela.
    const passos = [
      () => db.from("chat_global_denuncias").delete().or(`denunciante_id.in.${lista},autor_id.in.${lista}`),
      () => db.from("chat_global_moderacao").delete().or(`admin_id.in.${lista},alvo_id.in.${lista}`),
      () => db.from("chat_global_silencios").delete().in("user_id", ids),
      () => db.from("chat_global_mensagens").delete().in("autor_id", ids),
      () => (estado.party ? db.from("parties").delete().eq("id", estado.party) : Promise.resolve({ error: null })),
      () => db.from("dm_conversations").delete().or(`user_a.in.${lista},user_b.in.${lista}`),
      () => db.from("friendships").delete().or(`requester_id.in.${lista},addressee_id.in.${lista}`),
    ];
    for (const passo of passos) {
      const { error } = await passo();
      if (error) console.error("limpeza:", error.message);
    }
  }
  const { error } = await db.from("feature_flags").update({ enabled: estado.chaveAntes ?? false }).eq("key", CHAVE_TESTE);
  if (error) console.error("limpeza da chave:", error.message);
  for (const j of [estado.a, estado.b, estado.admin].filter(Boolean)) {
    const { error: e } = await db.auth.admin.deleteUser(j.id);
    if (e) console.error("apagar usuário de teste:", e.message);
  }
}

// ---------- O roteiro ----------

async function preparar(estado) {
  const { data: chave } = await db.from("feature_flags").select("enabled").eq("key", CHAVE_TESTE).single();
  estado.chaveAntes = chave?.enabled ?? false;
  await db.from("feature_flags").update({ enabled: true }).eq("key", CHAVE_TESTE);
  const { data: producao } = await db.from("feature_flags").select("enabled").eq("key", "chat_global").single();
  estado.producaoAntes = producao?.enabled ?? false;
  estado.a = await criarJogador("Chat A");
  estado.b = await criarJogador("Chat B");
  estado.admin = await criarJogador("PPA Chat", true);
  const { error: e1 } = await db.from("friendships").insert({ requester_id: estado.a.id, addressee_id: estado.b.id, status: "accepted" });
  if (e1) throw new Error(`amizade: ${e1.message}`);
  const { data: party, error: e2 } = await db.from("parties").insert({ leader_id: estado.a.id, region: "BR" }).select("id").single();
  if (e2) throw new Error(`grupo: ${e2.message}`);
  estado.party = party.id;
  const { error: e3 } = await db.from("party_members").insert([{ party_id: party.id, user_id: estado.a.id }, { party_id: party.id, user_id: estado.b.id }]);
  if (e3) throw new Error(`membros do grupo: ${e3.message}`);
}

async function tempoReal(estado, pg, ouvinte) {
  const { a } = estado;
  const ordem = await pg.A.locator("[data-chat-aba]").evaluateAll((els) => els.map((e) => e.getAttribute("data-chat-aba")));
  check("as abas de A: a Global primeiro, depois o Grupo", ordem.join(",") === "global,party", ordem.join(","));
  check("a Global abre primeiro", (await pg.A.locator('[data-chat-aba="global"][data-chat-aba-ativa="sim"]').count()) === 1);
  const vis = await pg.V.locator("[data-chat-aba]").evaluateAll((els) => els.map((e) => e.getAttribute("data-chat-aba")));
  check("o visitante vê só a Global", vis.join(",") === "global", vis.join(","));
  check("o visitante não tem campo e vê o botão do Discord", (await pg.V.locator("[data-chat-global] [data-chat-campo]").count()) === 0 && (await pg.V.locator("[data-chat-entrar]").count()) === 1);
  check("o visitante não abre conversa nova", (await pg.V.locator("[data-chat-nova-conversa]").count()) === 0);

  const t1 = `Oi do e2e ${RUN}`;
  const inicio = Date.now();
  await mandar(pg.A, t1);
  const chegou = await Promise.all(["B", "V", "Adm"].map((k) => linha(pg[k], t1).first().waitFor({ timeout: 15_000 }).then(() => Date.now() - inicio, () => null)));
  check("a mensagem de A chega a B, ao visitante e ao admin em tempo real, sem recarregar", chegou.every((ms) => ms !== null), `${chegou.join(" ms, ")} ms`);
  const [msg] = await noBanco(t1);
  check("a mensagem ficou no banco como de teste, com o autor A", msg?.autor_id === a.id && msg?.is_test === true);
  estado.m1 = msg.id;
  const recebida = await esperar(async () => ouvinte.recebidos.find((p) => p?.id === msg.id), 10_000);
  check("o Broadcast leva só o público (id, autor, nick, foto, texto e hora)", Object.keys(recebida ?? {}).sort().join(",") === PUBLICO, Object.keys(recebida ?? {}).sort().join(","));
  check("e com a identidade do site (o nick do perfil)", recebida?.nick === a.nome, recebida?.nick);
  check("a linha de B mostra o nick de A", (await linha(pg.B, t1).first().innerText()).includes(a.nome));
  await forjar(`forjada ${RUN}`);
  await sleep(4000);
  check("o que um navegador forja no canal não chega a ninguém", (await linha(pg.B, `forjada ${RUN}`).count()) === 0 && (await linha(pg.V, `forjada ${RUN}`).count()) === 0);
  check("B não marca a Global como não lida enquanto está nela", (await pg.B.locator('[data-chat-aba="global"] [data-chat-nao-lidas]').count()) === 0);
}

async function ritmoRepeticaoPalavra(estado, pg) {
  // Duas seguidas: a segunda sai antes dos 3 s.
  const t2 = `Segunda ${RUN}`;
  await mandar(pg.A, t2);
  await linha(pg.A, t2).first().waitFor({ timeout: 10_000 });
  const t2b = `Segunda e meia ${RUN}`;
  await mandar(pg.A, t2b);
  await aviso(pg.A).first().waitFor({ timeout: 10_000 });
  check("o ritmo recusa no navegador (uma a cada 3 s)", (await textoDoAviso(pg.A)).startsWith("Espere"), await textoDoAviso(pg.A));
  check("a recusada não chega ao banco", (await noBanco(t2b)).length === 0);

  // Segunda aba de A, sem a memória da primeira: quem recusa é o servidor (o banco, na trava da pessoa).
  await sleep(3200);
  const t3 = `Terceira ${RUN}`;
  await mandar(pg.A, t3);
  await linha(pg.A, t3).first().waitFor({ timeout: 10_000 });
  await mandar(pg.A2, `Quarta ${RUN}`);
  await aviso(pg.A2).first().waitFor({ timeout: 10_000 });
  check("o ritmo recusa no servidor, para outra aba da mesma pessoa", (await textoDoAviso(pg.A2)).startsWith("Espere") && (await noBanco(`Quarta ${RUN}`)).length === 0, await textoDoAviso(pg.A2));

  await sleep(3200);
  await mandar(pg.A, t3);
  await esperar(async () => (await textoDoAviso(pg.A)).includes("acabou de mandar"), 10_000);
  check("a repetição recusa no navegador", (await textoDoAviso(pg.A)).includes("acabou de mandar"), await textoDoAviso(pg.A));
  await mandar(pg.A2, `TERCEIRA, ${RUN}!!`);
  await esperar(async () => (await textoDoAviso(pg.A2)).includes("acabou de mandar"), 10_000);
  check("a repetição recusa no servidor, mesmo com maiúscula e pontuação", (await textoDoAviso(pg.A2)).includes("acabou de mandar") && (await noBanco(t3)).length === 1, await textoDoAviso(pg.A2));

  await sleep(3200);
  const feia = `seu lixoooo ${RUN}`;
  await mandar(pg.A, feia);
  await esperar(async () => (await textoDoAviso(pg.A)).includes("palavra"), 10_000);
  check("a palavra da lista bloqueia antes de publicar, com o aviso em uma linha", (await textoDoAviso(pg.A)) === "A mensagem tem uma palavra que o chat não aceita.", await textoDoAviso(pg.A));
  await sleep(2500);
  check("a bloqueada não chega ao banco nem a B", (await noBanco(feia)).length === 0 && (await linha(pg.B, feia).count()) === 0);
  const { data: reg } = await db.from("chat_global_moderacao").select("detalhe, texto").eq("alvo_id", estado.a.id).eq("acao", "palavra_bloqueada");
  check("o bloqueio fica no registro, só com o termo", reg?.length === 1 && JSON.stringify(reg[0].detalhe?.termos) === '["lixo"]' && reg[0].texto === null, JSON.stringify(reg));
}

async function denunciaEApagar(estado, pg, browser) {
  const t1 = `Oi do e2e ${RUN}`;
  const l1 = linha(pg.B, t1).first();
  await l1.hover();
  await l1.locator(`[data-chat-global-denunciar="${estado.m1}"]`).click();
  await pg.B.waitForSelector("[data-sala-denuncia]");
  await pg.B.fill("[data-sala-denuncia] textarea", "Teste do e2e do chat global.");
  await pg.B.click("[data-sala-denuncia-enviar]");
  await pg.B.getByText("Denúncia enviada").waitFor({ timeout: 15_000 });
  await pg.B.keyboard.press("Escape");
  const { data: den } = await db.from("chat_global_denuncias").select("id, autor_id, status, texto, is_test").eq("denunciante_id", estado.b.id);
  check("a denúncia de B ficou gravada, aberta, com a cópia do texto", den?.length === 1 && den[0].autor_id === estado.a.id && den[0].status === "aberta" && den[0].texto === t1 && den[0].is_test === true);

  const ctxAdm = await abrir(browser, estado.admin);
  const adm = await ctxAdm.newPage();
  await adm.goto(`${BASE}/admin/chat`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await semSeloDoNext(adm);
  const linhaDen = adm.locator(`[data-admin-chat-denuncia="${den[0].id}"]`);
  await linhaDen.waitFor({ timeout: 120_000 });
  check("a denúncia chega ao admin no /admin/chat, com o texto", (await linhaDen.innerText()).includes(t1));
  await capturar(adm, "admin-chat-denuncia-1920x1080");
  await linhaDen.locator("[data-admin-chat-apagar]").click();
  const sumiu = await Promise.all(["B", "V", "A"].map((k) => linha(pg[k], t1).first().waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false)));
  check("o admin apaga e a mensagem some na hora para todos", sumiu.every(Boolean), sumiu.join(","));
  const { data: log } = await db.from("chat_global_moderacao").select("texto, admin_id").eq("acao", "apagar").eq("mensagem_id", estado.m1);
  const { data: den2 } = await db.from("chat_global_denuncias").select("status").eq("id", den[0].id).single();
  check("a apagada fica no registro com a cópia e a denúncia vira resolvida", log?.[0]?.texto === t1 && log[0].admin_id === estado.admin.id && den2?.status === "resolvida");
  await linhaDen.waitFor({ state: "detached", timeout: 30_000 });
  await ctxAdm.close();
}

async function silencio(estado, pg, browser) {
  const t3 = `Terceira ${RUN}`;
  const [m3] = await noBanco(t3);
  const l3 = linha(pg.Adm, t3).first();
  await l3.hover();
  await l3.locator(`[data-chat-global-silenciar="${m3.id}"]`).click();
  await pg.Adm.waitForSelector("[data-chat-silenciar-dialogo]");
  await pg.Adm.check('[data-chat-silenciar-duracao="1h"]');
  check("o silêncio pelo chat já marca apagar a mensagem junto", await pg.Adm.isChecked("[data-chat-silenciar-apagar]"));
  await pg.Adm.fill("[data-chat-silenciar-motivo]", "Teste do e2e.");
  await pg.Adm.click("[data-chat-silenciar-confirmar]");
  await pg.Adm.waitForSelector("[data-chat-silenciar-dialogo]", { state: "detached", timeout: 15_000 });
  const sumiu = await linha(pg.B, t3).first().waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
  const { data: sil } = await db.from("chat_global_silencios").select("id, duracao, ate, revogado_em, criado_por").eq("user_id", estado.a.id);
  const horas = sil?.[0] ? (Date.parse(sil[0].ate) - Date.now()) / 3_600_000 : 0;
  check("o admin silencia A por 1 hora pelo chat, e a mensagem sai junto", sumiu && sil?.length === 1 && sil[0].duracao === "1h" && sil[0].criado_por === estado.admin.id && horas > 0.95 && horas < 1.01, `${horas.toFixed(3)} h`);

  await sleep(500);
  await mandar(pg.A, `Silenciado? ${RUN}`);
  await pg.A.waitForSelector("[data-chat-global-silenciado]", { timeout: 15_000 });
  const textoSil = await pg.A.locator("[data-chat-global-silenciado]").innerText();
  check("o silenciado não escreve: o campo vira o aviso com o prazo", textoSil.startsWith("Você está silenciado no chat global até") && (await noBanco(`Silenciado? ${RUN}`)).length === 0, textoSil);
  await capturar(pg.A, "chat-global-silenciado-1920x1080");

  const ctxAdm = await abrir(browser, estado.admin);
  const adm = await ctxAdm.newPage();
  await adm.goto(`${BASE}/admin/chat`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  await semSeloDoNext(adm);
  const linhaSil = adm.locator(`[data-admin-chat-silencio="${estado.a.id}"]`);
  await linhaSil.waitFor({ timeout: 120_000 });
  await capturar(adm, "admin-chat-silenciado-1920x1080");
  await linhaSil.locator("[data-admin-chat-tirar]").click();
  await linhaSil.waitFor({ state: "detached", timeout: 30_000 });
  const { data: revogado } = await db.from("chat_global_silencios").select("revogado_em, revogado_por").eq("id", sil[0].id).single();
  check("o admin tira o silêncio no /admin/chat, com quem tirou", !!revogado?.revogado_em && revogado.revogado_por === estado.admin.id);
  const { data: regs } = await db.from("chat_global_moderacao").select("acao").eq("alvo_id", estado.a.id).in("acao", ["silenciar", "remover_silencio", "apagar"]);
  check("silenciar, apagar e tirar o silêncio ficam no registro", ["silenciar", "remover_silencio", "apagar"].every((x) => regs?.some((r) => r.acao === x)), (regs ?? []).map((r) => r.acao).join(","));
  await ctxAdm.close();

  // A fecha e abre o chat: a leitura nova traz o silêncio já tirado, e o campo volta.
  await pg.A.click("[data-chat-abrir]");
  await pg.A.click("[data-chat-abrir]");
  await pg.A.waitForSelector("[data-chat-global] [data-chat-campo]", { timeout: 30_000 });
  await sleep(3200);
  const t4 = `Voltei ${RUN}`;
  await mandar(pg.A, t4);
  check("tirado o silêncio, A volta a escrever e B recebe", await linha(pg.B, t4).first().waitFor({ timeout: 15_000 }).then(() => true, () => false));
}

async function abasIndividualEGrupo(estado, pg) {
  await pg.A.click("[data-chat-nova-conversa]");
  await pg.A.getByRole("button", { name: new RegExp(estado.b.nome) }).first().click();
  await pg.A.waitForSelector(`[data-chat-aba="dm:${estado.b.id}"][data-chat-aba-ativa="sim"]`, { timeout: 15_000 });
  const tDm = `Conversa individual ${RUN}`;
  await pg.A.waitForSelector('[data-chat-painel] [data-chat-dm="pronta"]', { timeout: 30_000 });
  await pg.A.fill("[data-chat-painel] [data-chat-campo]", tDm);
  await pg.A.click("[data-chat-painel] [data-chat-enviar]");
  await pg.A.locator("[data-chat-painel] [data-chat-linha]", { hasText: tDm }).first().waitFor({ timeout: 15_000 });
  const abaDm = pg.B.locator(`[data-chat-aba="dm:${estado.a.id}"]`);
  await abaDm.waitFor({ timeout: 20_000 });
  check("a conversa individual chega a B numa aba própria, marcada como não lida", (await abaDm.locator("[data-chat-nao-lidas]").count()) === 1);
  await abaDm.locator("button").first().click();
  check("B abre a aba e lê a mensagem", await pg.B.locator("[data-chat-painel] [data-chat-linha]", { hasText: tDm }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false));

  await pg.B.locator('[data-chat-aba="party"] button').first().click();
  const tGrupo = `Conversa do grupo ${RUN}`;
  await pg.B.waitForSelector("[data-chat-painel] [data-chat-campo]", { timeout: 30_000 });
  await pg.B.fill("[data-chat-painel] [data-chat-campo]", tGrupo);
  await pg.B.click("[data-chat-painel] [data-chat-enviar]");
  const marca = await pg.A.locator('[data-chat-aba="party"] [data-chat-nao-lidas]').first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
  check("a mensagem do grupo marca a aba Grupo de A como não lida", marca);
  await pg.A.locator('[data-chat-aba="party"] button').first().click();
  check("A abre o Grupo e lê a mensagem", await pg.A.locator("[data-chat-painel] [data-chat-linha]", { hasText: tGrupo }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false));
  await pg.A.locator('[data-chat-aba="global"] button').first().click();
  await pg.A.waitForSelector('[data-chat-global-pronto="sim"]');
}

async function larguraECapturas(estado, browser) {
  for (const [w, h, largura] of [[1920, 1080, 640], [3440, 1440, 860], [1366, 768, 638], [390, 844, 374]]) {
    const ctx = await abrir(browser, estado.b, { width: w, height: h });
    const p = await pagina(ctx);
    await abrirChat(p);
    await linha(p, `Voltei ${RUN}`).first().waitFor({ timeout: 30_000 });
    await medirPainel(p, largura, `${w}x${h}`);
    await capturar(p, `chat-global-${w}x${h}`);
    for (const e of p.erros) console.log(`AVISO  erro de página em ${w}x${h}: ${e}`);
    await ctx.close();
  }
  const ctxV = await abrir(browser, null);
  const v = await pagina(ctxV);
  await abrirChat(v);
  await capturar(v, "chat-global-visitante-1920x1080");
  await ctxV.close();
}

async function main() {
  mkdirSync(CAPTURAS, { recursive: true });
  const estado = {};
  const externo = process.env.CHAT_GLOBAL_FLAG_KEY === CHAVE_TESTE;
  const servidor = await subirServidor(externo);
  let browser = null;
  let ouvinte = null;
  try {
    await preparar(estado);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const ctx = { A: await abrir(browser, estado.a), B: await abrir(browser, estado.b), V: await abrir(browser, null), Adm: await abrir(browser, estado.admin) };
    const pg = { A: await pagina(ctx.A), B: await pagina(ctx.B), V: await pagina(ctx.V), Adm: await pagina(ctx.Adm) };
    pg.A2 = await pagina(ctx.A, "/novidades");
    estado.pg = pg;
    for (const k of ["A", "B", "V", "Adm", "A2"]) await abrirChat(pg[k]);
    ouvinte = await ouvinteAnonimo();
    check("um navegador anônimo assina o canal privado do chat", ouvinte.estado === "SUBSCRIBED", ouvinte.estado);

    await tempoReal(estado, pg, ouvinte);
    await ritmoRepeticaoPalavra(estado, pg);
    await denunciaEApagar(estado, pg, browser);
    await silencio(estado, pg, browser);
    await abasIndividualEGrupo(estado, pg);
    await larguraECapturas(estado, browser);
    for (const k of Object.keys(pg)) for (const e of pg[k].erros) console.log(`AVISO  erro de página (${k}): ${e}`);
  } catch (err) {
    // A tela de cada um no momento da falha, para ver o porquê.
    for (const [k, p] of Object.entries(estado.pg ?? {})) await p.screenshot({ path: join(CAPTURAS, `falha-${k}.png`) }).catch(() => null);
    throw err;
  } finally {
    if (ouvinte) await ouvinte.c.removeAllChannels();
    if (browser) await browser.close();
    await limpar(estado);
    derrubar(servidor);
  }
  const ids = [estado.a, estado.b, estado.admin].filter(Boolean).map((j) => j.id);
  const { count: sobras } = await db.from("chat_global_mensagens").select("id", { count: "exact", head: true }).in("autor_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const { data: producao } = await db.from("feature_flags").select("enabled").eq("key", "chat_global").single();
  check("a limpeza não deixou mensagem de teste no banco", sobras === 0);
  check("a chave de produção ficou como estava", (producao?.enabled ?? false) === (estado.producaoAntes ?? false));
  console.log(`\n${resultados.length} verificações passaram. Capturas em ${CAPTURAS}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
