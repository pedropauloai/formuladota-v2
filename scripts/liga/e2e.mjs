// Ponta a ponta da /liga e da lista de quem quer jogar (migration 260), num servidor local de pé com a enquete de
// teste (ENQUETE_CHAVE=liga_gratis_24h_e2e: o número e a lista de verdade não mudam). Confere a página com todas as
// seções e imagens; um Sim de antes do aviso fora da lista; o visitante contando sem aparecer; o Sim logado com o nick
// na lista e no card; o tirar o nome; o número igual ao do banco; o registro só para o admin. Fotografa em 1920x1080,
// 3440x1440 e 390x844. Apaga os votos e os usuários de teste no fim, mesmo se falhar. Sai com 1 na primeira falha.
// Rodar (o rodar-com-branch.mjs da sessão passa LOJA_E2E_PORT e ENQUETE_CHAVE ao servidor), da cópia com o .env.local:
//   node scripts/liga/e2e.mjs [pasta das capturas]

import { mkdirSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")])
);
const BASE = `http://localhost:${process.env.LOJA_E2E_PORT ?? "3311"}`;
const SHOTS = process.argv[2] ?? null;
const POLL = "liga_gratis_24h_e2e";
const POLL_REAL = "liga_gratis_24h";
const AVISO = "liga-2026-12-02";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const HEROI = (nome) => `https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/${nome}.png`;
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const anon = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const RUN = Date.now().toString(36);
const usuarios = [];

function check(nome, ok, detalhe = "") {
  console.log(`${ok ? "PASSOU" : "FALHOU"}  ${nome}${detalhe ? `  (${detalhe})` : ""}`);
  if (!ok) throw new Error(`falhou: ${nome}`);
}

async function contarSim(chave) {
  const { count, error } = await db.from("poll_votes").select("voter_key", { count: "exact", head: true }).eq("poll_key", chave).eq("answer", "sim");
  if (error) throw new Error(`contar: ${error.message}`);
  return count ?? 0;
}

async function voto(chaveDoVoto) {
  const { data } = await db.from("poll_votes").select("answer, user_id, lista_publica_em, lista_publica_aviso").eq("poll_key", POLL).eq("voter_key", chaveDoVoto).maybeSingle();
  return data;
}

const STEAM_BASE = 76561197960265728n;

/**
 * Usuário de teste com nick e foto conhecidos (o perfil nasce do gatilho do cadastro). Com Steam, para abrir as
 * rotas que pedem o vínculo (o /admin): ID perto do teto de 32 bits, acima de qualquer conta real (como na loja).
 */
async function criarUsuario(apelido, heroi, { admin = false, steam = false } = {}) {
  const email = `e2e.liga.${apelido.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${RUN}@formuladota.com.br`;
  const password = randomBytes(18).toString("base64url");
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: apelido } });
  if (error) throw new Error(`usuário ${apelido}: ${error.message}`);
  const id = data.user.id;
  usuarios.push(id);
  const nick = `${apelido} ${RUN}`;
  const { error: perfil } = await db.from("profiles").update({ username: nick, avatar_url: HEROI(heroi), is_admin: admin }).eq("id", id);
  if (perfil) throw new Error(`perfil ${apelido}: ${perfil.message}`);
  if (steam) {
    const steamId = String(STEAM_BASE + 4294000000n + BigInt(Math.floor(Math.random() * 900000)));
    const { error: vinculo } = await db.from("steam_links").insert({ user_id: id, steam_id_64: steamId, persona: nick });
    if (vinculo) throw new Error(`Steam de teste ${apelido}: ${vinculo.message}`);
  }
  return { id, email, password, nick };
}

async function cookiesDe(u) {
  const jar = new Map();
  const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => [...jar.values()].map(({ name, value }) => ({ name, value })),
      setAll: (list) => list.forEach((c) => jar.set(c.name, c)),
    },
  });
  const { error } = await client.auth.signInWithPassword({ email: u.email, password: u.password });
  if (error) throw new Error(`login de teste: ${error.message}`);
  return [...jar.values()].filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, domain: "localhost", path: "/", sameSite: "Lax" }));
}

async function contexto(browser, tamanho = { width: 1920, height: 1080 }, extra = {}) {
  const ctx = await browser.newContext({ userAgent: UA, viewport: tamanho, deviceScaleFactor: 1, locale: "pt-BR", ...extra });
  await ctx.addCookies([{ name: "NEXT_LOCALE", value: "pt", domain: "localhost", path: "/" }]);
  return ctx;
}

async function abrirLiga(pagina) {
  await pagina.goto(`${BASE}/liga`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await pagina.locator("[data-liga-voto]").waitFor({ state: "visible", timeout: 120_000 });
  await pagina.addStyleTag({ content: "nextjs-portal{display:none!important}" });
}

const simNaTela = async (pagina) => Number(await pagina.locator("[data-liga-voto]").getAttribute("data-liga-sim"));
const nicksNaLista = async (pagina, onde = "[data-liga-lista-curta]") => (await pagina.locator(onde).innerText().catch(() => "")).trim();

/** Clica e espera a resposta da server action e o fim do "ocupado". */
async function clicarEsperando(pagina, seletor) {
  const resposta = pagina.waitForResponse((r) => r.request().method() === "POST" && "next-action" in r.request().headers(), { timeout: 60_000 });
  await pagina.locator(seletor).first().click();
  await resposta;
  await pagina.locator('[data-liga-voto][aria-busy="false"]').waitFor({ timeout: 30_000 });
}

/** A primeira dobra e a página inteira, rolando o painel do shell (ele rola por dentro). */
async function fotografar(pagina, nome) {
  if (!SHOTS) return;
  await pagina.waitForTimeout(800);
  await pagina.screenshot({ path: `${SHOTS}/${nome}-dobra.png` });
  const rolador = await pagina.evaluateHandle(() => {
    const alvo = document.querySelector("[data-liga-pagina]");
    const todos = [...document.querySelectorAll("*")].filter((el) => /(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 50 && el.contains(alvo));
    return todos.sort((a, b) => b.scrollHeight - a.scrollHeight)[0] ?? document.scrollingElement;
  });
  const total = await rolador.evaluate((el) => el.scrollHeight);
  const passo = pagina.viewportSize().height - 100;
  let i = 0;
  for (let y = 0; y < total; y += passo) {
    await rolador.evaluate((el, alvo) => el.scrollTo(0, alvo), y);
    await pagina.waitForTimeout(500);
    i += 1;
    await pagina.screenshot({ path: `${SHOTS}/${nome}-${String(i).padStart(2, "0")}.png` });
  }
  await rolador.evaluate((el) => el.scrollTo(0, 0));
  console.log(`capturas: ${nome} (${i} telas)`);
}

const { data: flag } = await db.from("feature_flags").select("enabled").eq("key", "enquete_liga").maybeSingle();
if (flag?.enabled !== true) throw new Error("A flag enquete_liga está desligada no banco: o voto da /liga não abre.");
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
await db.from("poll_votes").delete().eq("poll_key", POLL);
const realAntes = await contarSim(POLL_REAL);
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const A = await criarUsuario("Liga A", "axe", { steam: true });
  const B = await criarUsuario("Antigo B", "lina");
  const C = await criarUsuario("Admin C", "zuus", { admin: true, steam: true });
  // B votou Sim antes do aviso da lista (o voto de antes da mudança): Sim pela conta, sem aceite.
  await db.from("poll_votes").insert({ poll_key: POLL, voter_key: `u:${B.id}`, user_id: B.id, answer: "sim" });
  // Cinco que votaram Sim com o aviso (só para a lista das capturas ter fotos).
  const extras = [];
  for (const [i, heroi] of ["juggernaut", "crystal_maiden", "windrunner", "tinker", "pudge"].entries()) {
    const u = await criarUsuario(`Lista ${i + 1}`, heroi);
    extras.push(u);
    await db.from("poll_votes").insert({ poll_key: POLL, voter_key: `u:${u.id}`, user_id: u.id, answer: "sim", lista_publica_em: new Date(Date.now() - (i + 1) * 60_000).toISOString(), lista_publica_aviso: AVISO });
  }

  // ---------- Visitante: a página inteira, sem login ----------
  const visitante = await contexto(browser);
  const pv = await visitante.newPage();
  await abrirLiga(pv);
  for (const sel of ["[data-liga-voto]", "#liga-passos", "[data-liga-fila]", "[data-liga-divisao]", "#liga-mmr", "#liga-conduta", "#liga-placar", "#liga-perguntas", "[data-liga-fim]"]) {
    check(`a seção ${sel} aparece`, (await pv.locator(sel).count()) > 0);
  }
  check("os cinco passos da partida", (await pv.locator("[data-liga-passo]").count()) === 5);
  const imagens = await pv.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img[src*="/liga/"]')];
    for (const img of imgs) img.loading = "eager";
    await Promise.all(imgs.map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
    return imgs.map((img) => ({ src: img.getAttribute("src"), ok: img.naturalWidth > 0, alt: img.alt.length > 0 }));
  });
  const distintas = new Set(imagens.map((i) => i.src));
  check("as cinco capturas reais carregam, com texto alternativo", distintas.size === 5 && imagens.every((i) => i.ok && i.alt), [...distintas].join(" "));
  check("a ilustração do balanceamento tem as 126 divisões", (await pv.locator("[data-liga-grade] li").count()) === 126);
  const og = await fetch(`${BASE}/liga/opengraph-image`);
  check("a imagem de prévia responde PNG", og.ok && (og.headers.get("content-type") ?? "").startsWith("image/png"), String(og.status));
  check("o número na tela é o do banco (o Sim antigo e os cinco da lista)", (await simNaTela(pv)) === (await contarSim(POLL)), `${await simNaTela(pv)} Sim`);
  const listaVisitante = await nicksNaLista(pv);
  check("a lista mostra quem votou com o aviso", extras.every((u) => listaVisitante.includes(u.nick)));
  check("o voto de antes da mudança não aparece na lista", !(await pv.locator("body").innerText()).includes(B.nick));
  await fotografar(pv, "1920-visitante");

  await clicarEsperando(pv, "[data-liga-votar]");
  const aparelho = (await visitante.cookies()).find((c) => c.name === "fd_aparelho");
  const votoVisitante = aparelho ? await voto(`d:${aparelho.value}`) : null;
  check("o visitante vota sem login e o voto conta no banco", votoVisitante?.answer === "sim" && votoVisitante.lista_publica_em === null);
  check("o número na tela sobe com o visitante e é o do banco", (await simNaTela(pv)) === (await contarSim(POLL)));
  check("o visitante não entra na lista: a página chama para entrar com o Discord", (await pv.locator("[data-liga-votou] [data-liga-entrar]").count()) === 1);
  const { data: publica } = await anon.rpc("quem_quer_jogar", { p_enquete: POLL });
  check("a leitura pública devolve só nick e foto, e só quem aceitou", (publica ?? []).length === 5 && (publica ?? []).every((l) => Object.keys(l).sort().join(",") === "foto,nick"));
  await visitante.close();

  // ---------- Logado: o Sim com o aviso põe o nick na lista ----------
  const logado = await contexto(browser);
  await logado.addCookies(await cookiesDe(A));
  const pa = await logado.newPage();
  await abrirLiga(pa);
  check("logado, o aviso da lista está ao lado do botão", (await pa.locator("[data-liga-aviso]").count()) === 1);
  await clicarEsperando(pa, "[data-liga-votar]");
  const votoA = await voto(`u:${A.id}`);
  check("o Sim logado grava o aceite com a versão do aviso", votoA?.answer === "sim" && votoA.lista_publica_em !== null && votoA.lista_publica_aviso === AVISO);
  check("o nick aparece na lista da primeira dobra", (await nicksNaLista(pa)).includes(A.nick));
  check("a tela diz que você está na lista", (await pa.locator("[data-liga-na-lista]").count()) === 1);
  check("o número na tela é o do banco depois do Sim logado", (await simNaTela(pa)) === (await contarSim(POLL)));
  check("o Sim antigo continua fora da lista", !(await nicksNaLista(pa)).includes(B.nick));
  await fotografar(pa, "1920-logado");

  // O card da coluna direita: o mesmo voto, as fotos e o link para a /liga.
  await pa.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  const card = pa.locator('[data-enquete="liga"]');
  await card.waitFor({ state: "visible", timeout: 120_000 });
  check("o card mostra o resultado e quem quer jogar", (await card.locator("[data-liga-lista='fileira'] li").count()) > 0 && (await card.locator("[data-enquete-na-lista]").count()) === 1);
  check("o nick está na fileira do card", (await card.locator(`li[title="${A.nick}"]`).count()) === 1);
  check("o card leva para a /liga", (await card.locator("[data-enquete-como-funciona]").getAttribute("href")) === "/liga");
  if (SHOTS) await card.screenshot({ path: `${SHOTS}/1920-card-logado.png` });

  // Tirar o nome mantém o voto.
  await abrirLiga(pa);
  await clicarEsperando(pa, "[data-liga-tirar]");
  const depois = await voto(`u:${A.id}`);
  check("tirar o nome apaga o aceite e mantém o Sim", depois?.answer === "sim" && depois.lista_publica_em === null);
  check("o nick sai da lista", !(await nicksNaLista(pa)).includes(A.nick));
  await clicarEsperando(pa, "[data-liga-por]");
  check("pôr o nome de novo volta à lista", (await nicksNaLista(pa)).includes(A.nick) && (await voto(`u:${A.id}`))?.lista_publica_em !== null);

  // Quem não é admin não vê o registro.
  await pa.goto(`${BASE}/admin/enquetes`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await pa.waitForURL((url) => !url.pathname.startsWith("/admin"), { timeout: 60_000 }).catch(() => undefined);
  check("quem não é admin não vê o registro (o admin manda embora)", !new URL(pa.url()).pathname.startsWith("/admin") && (await pa.locator("[data-admin-enquetes]").count()) === 0, pa.url());
  await logado.close();

  // ---------- Admin: quem votou em cada enquete ----------
  const admin = await contexto(browser);
  await admin.addCookies(await cookiesDe(C));
  const pc = await admin.newPage();
  await pc.goto(`${BASE}/admin/enquetes`, { waitUntil: "domcontentloaded", timeout: 240_000 });
  await pc.locator("[data-admin-enquetes]").waitFor({ state: "visible", timeout: 120_000 });
  const secao = pc.locator(`[data-admin-enquete="${POLL}"]`);
  const textoAdmin = await secao.innerText();
  check("o admin vê quem votou, com o nick", textoAdmin.includes(A.nick) && textoAdmin.includes(B.nick));
  check("o admin vê o voto de antes da mudança fora da lista e os votos sem conta", (await secao.locator(`[data-admin-voto="${B.id}"]`).innerText()).includes("Não") && (await secao.getAttribute("data-admin-enquete")) === POLL && (await secao.locator("[data-admin-sem-conta]").getAttribute("data-admin-sem-conta")) === "1");
  check("o admin vê também a enquete antiga", (await pc.locator('[data-admin-enquete="liga_formuladota"]').count()) === 1);
  if (SHOTS) await pc.screenshot({ path: `${SHOTS}/1920-admin-enquetes.png`, fullPage: true });
  await admin.close();

  // ---------- 3440x1440 e celular, logado com o nome na lista ----------
  if (SHOTS) {
    for (const [nome, tamanho, extra] of [
      ["3440", { width: 3440, height: 1440 }, {}],
      ["celular", { width: 390, height: 844 }, { isMobile: true, hasTouch: true }],
    ]) {
      const ctx = await contexto(browser, tamanho, extra);
      await ctx.addCookies(await cookiesDe(A));
      const p = await ctx.newPage();
      await abrirLiga(p);
      const largo = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      check(`${nome}: sem rolagem para o lado`, !largo);
      await fotografar(p, `${nome}-logado`);
      await ctx.close();
    }
  }
} finally {
  await db.from("poll_votes").delete().eq("poll_key", POLL);
  for (const id of usuarios) {
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) console.error("apagar usuário de teste falhou:", error.message);
  }
  await browser.close();
}

check("limpeza: nenhum voto de teste ficou", (await contarSim(POLL)) === 0);
const { count: restantes } = await db.from("profiles").select("id", { count: "exact", head: true }).in("id", usuarios);
check("limpeza: nenhum usuário de teste ficou", (restantes ?? 0) === 0);
check("a enquete de verdade não mudou", (await contarSim(POLL_REAL)) === realAntes, `${realAntes} Sim`);
