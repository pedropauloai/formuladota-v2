// Capturas reais da /planos (public/planos, WebP), tiradas no servidor local com o banco real:
// - o Relatório FORMULADOTA e Minhas partidas de um assinante de teste com a Steam de uma conta pública de verdade
//   (PLANOS_CONTA, padrão 1667196039: a conta pública do PPA na live, que ninguém tem vinculada no site), com as ranked
//   reais dela importadas da OpenDota;
// - a confirmação do pedido de análise na live (aberta e fechada sem enviar: nenhum pedido chega ao PPA);
// - o selo Battlepass no perfil e o bônus de 1.500 Shards no extrato de um segundo assinante de teste, "Seu nick".
// Tudo de teste: os dois usuários (com Battlepass is_test) são criados e apagados, com as ranked e os arquivos que só
// eles tinham; a chave de teste minhas_partidas_e2e volta ao estado de antes. Nunca imprime credencial.
// Rodar com o servidor de pé lendo a chave de teste (MINHAS_PARTIDAS_FLAG_KEY=minhas_partidas_e2e), da cópia que tem o
// .env.local (o rodar-com-branch.mjs da sessão passa LOJA_E2E_PORT):
//   node scripts/planos/capturas.mjs [preparar|fotografar|limpar]   (sem argumento: as três, em ordem)

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")])
);
const BASE = `http://localhost:${process.env.LOJA_E2E_PORT ?? "3431"}`;
const SAIDA = new URL("../../public/planos/", import.meta.url);
const ESTADO = join(tmpdir(), "formuladota-planos-capturas.json");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const CONTA = Number(process.env.PLANOS_CONTA ?? 1667196039);
const STEAM_BASE = 76561197960265728n;
const FLAG = "minhas_partidas_e2e";
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const lerEstado = () => (existsSync(ESTADO) ? JSON.parse(readFileSync(ESTADO, "utf8")) : null);
const gravarEstado = (estado) => writeFileSync(ESTADO, JSON.stringify(estado, null, 2));

// ---------- dados de teste ----------

async function criarUsuario(email, nome, steamId) {
  const password = randomBytes(18).toString("base64url");
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: nome } });
  if (error) throw new Error(`usuário de teste ${nome}: ${error.message}`);
  const { error: steamError } = await db.from("steam_links").insert({ user_id: data.user.id, steam_id_64: steamId, persona: nome });
  if (steamError) throw new Error(`Steam de teste ${nome}: ${steamError.message}`);
  return { id: data.user.id, email };
}

async function assinar(userId) {
  const fim = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();
  const { error } = await db.from("subscriptions").insert({ user_id: userId, status: "authorized", tier: "battlepass", provider: "pix", is_test: true, started_at: new Date().toISOString(), next_payment_date: fim });
  if (error) throw new Error(`Battlepass de teste: ${error.message}`);
}

/** Senha nova a cada rodada: nenhuma credencial fica guardada no arquivo de estado. */
async function sessao(browser, usuario, largura, altura = 2200) {
  const password = randomBytes(18).toString("base64url");
  const { error } = await db.auth.admin.updateUserById(usuario.id, { password });
  if (error) throw new Error(`senha de teste: ${error.message}`);
  const jar = new Map();
  const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...jar.values()].map(({ name, value }) => ({ name, value })), setAll: (list) => list.forEach((c) => jar.set(c.name, c)) },
  });
  const { error: loginError } = await client.auth.signInWithPassword({ email: usuario.email, password });
  if (loginError) throw new Error(`login de teste: ${loginError.message}`);
  const ctx = await browser.newContext({ userAgent: UA, viewport: { width: largura, height: altura }, deviceScaleFactor: 2, locale: "pt-BR" });
  const cookies = [...jar.values()].filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, domain: "localhost", path: "/", sameSite: "Lax" }));
  // A coluna de amigos recolhida (a preferência do botão dela): aberta, ela cobre o começo da página em tela estreita.
  const preferencias = [
    { name: "NEXT_LOCALE", value: "pt", domain: "localhost", path: "/" },
    { name: "sidebar_expanded", value: "0", domain: "localhost", path: "/" },
  ];
  await ctx.addCookies([...preferencias, ...cookies]);
  return ctx;
}

async function importarRanked(browser, assinante) {
  const ctx = await sessao(browser, assinante, 1600);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/minhas-partidas`);
  await page.locator("[data-minhas-partidas='assinante']").waitFor({ timeout: 180_000 });
  await page.locator("[data-atualizacao='pronto']").waitFor({ state: "attached", timeout: 180_000 });
  await page.reload();
  await page.locator("[data-lista-partidas]").waitFor({ timeout: 120_000 });
  const ids = ((await db.from("minhas_partidas").select("dota_match_id").eq("user_id", assinante.id)).data ?? []).map((l) => Number(l.dota_match_id));
  const { data: guardadas } = await db.from("ranked_partidas").select("dota_match_id, parsed").in("dota_match_id", ids).not("storage_path", "is", null);
  // O relatório mais completo entre as partidas inteiras já analisadas: 3 erros e o máximo de acertos.
  let melhor = null;
  for (const { dota_match_id: id } of (guardadas ?? []).filter((g) => g.parsed).slice(0, 8)) {
    await page.goto(`${BASE}/minhas-partidas/${id}`);
    await page.locator(`[data-relatorio='${id}']`).waitFor({ timeout: 120_000 });
    const erros = await page.locator("[data-resumo='erros'] > li").count();
    const acertos = await page.locator("[data-resumo='acertos'] > li").count();
    const nota = erros * 10 + acertos;
    console.log(`relatório ${id}: ${erros} erros, ${acertos} acertos`);
    if (!melhor || nota > melhor.nota) melhor = { id: Number(id), nota };
  }
  await ctx.close();
  if (!melhor) throw new Error(`nenhuma ranked analisada entre as ${ids.length} importadas`);
  return { importadas: ids.length, relatorio: melhor.id };
}

async function preparar() {
  if (lerEstado()) throw new Error(`já existe uma rodada preparada (${ESTADO}): rode "limpar" antes`);
  const { data: antes } = await db.from("feature_flags").select("enabled").eq("key", FLAG).maybeSingle();
  const estado = { flagAntes: antes ? antes.enabled : null, usuarios: {} };
  gravarEstado(estado);
  await db.from("feature_flags").upsert({ key: FLAG, enabled: true, label: "Minhas partidas, só o servidor local de teste" }, { onConflict: "key" });
  const steamDaConta = String(STEAM_BASE + BigInt(CONTA));
  const { data: dono } = await db.from("steam_links").select("user_id").eq("steam_id_64", steamDaConta).maybeSingle();
  if (dono) throw new Error(`a conta ${CONTA} já está vinculada a alguém do site: escolha outra em PLANOS_CONTA`);
  const run = Date.now().toString(36);
  estado.usuarios.assinante = await criarUsuario(`capturas.planos.${run}@formuladota.com.br`, `Capturas Planos ${run}`, steamDaConta);
  gravarEstado(estado);
  const steamDoSelo = String(STEAM_BASE + 4294000000n + BigInt(Math.floor(Math.random() * 900000)));
  estado.usuarios.selo = await criarUsuario(`capturas.planos.selo.${run}@formuladota.com.br`, "Seu nick", steamDoSelo);
  gravarEstado(estado);
  await assinar(estado.usuarios.assinante.id);
  await assinar(estado.usuarios.selo.id);
  // O crédito do mês como o cron grava (origem battlepass, sem XP), com uma chave só desta rodada.
  const { error } = await db.rpc("conceder_progresso", { p_user_id: estado.usuarios.selo.id, p_xp: 0, p_shards: 1500, p_origem: "battlepass", p_chave: `capturas-planos:${run}`, p_descricao: "Plano mensal" });
  if (error) throw new Error(`bônus de teste: ${error.message}`);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    Object.assign(estado, await importarRanked(browser, estado.usuarios.assinante));
  } finally {
    await browser.close();
  }
  gravarEstado(estado);
  console.log(`preparado: ${estado.importadas} ranked importadas, relatório da partida ${estado.relatorio}`);
}

async function limpar() {
  const estado = lerEstado();
  if (!estado) return console.log("nada a limpar");
  const ids = Object.values(estado.usuarios).map((u) => u.id);
  const ranked = ids.length ? ((await db.from("minhas_partidas").select("dota_match_id").in("user_id", ids)).data ?? []).map((r) => Number(r.dota_match_id)) : [];
  for (const id of ids) {
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) console.error("apagar usuário de teste falhou:", error.message);
  }
  const { data: comDono } = ranked.length ? await db.from("minhas_partidas").select("dota_match_id").in("dota_match_id", ranked) : { data: [] };
  const restam = new Set((comDono ?? []).map((r) => Number(r.dota_match_id)));
  const orfas = ranked.filter((id) => !restam.has(id));
  if (orfas.length) {
    await db.storage.from("ranked-partidas").remove(orfas.map((id) => `${id}.json.gz`));
    await db.from("ranked_partidas").delete().in("dota_match_id", orfas);
  }
  if (estado.flagAntes === null) await db.from("feature_flags").delete().eq("key", FLAG);
  else await db.from("feature_flags").update({ enabled: estado.flagAntes }).eq("key", FLAG);
  rmSync(ESTADO);
  console.log(`limpo: ${ids.length} usuários de teste, ${orfas.length} ranked sem dono; chave ${FLAG} como estava`);
}

// ---------- fotografia ----------

/** PNG da captura (2x) para WebP no próprio Chrome, reduzido para no máximo `largura` px. */
async function paraWebp(browser, png, nome, largura = 1600) {
  const pagina = await browser.newPage();
  const r = await pagina.evaluate(
    async ({ dataUrl, largura }) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const escala = Math.min(1, largura / img.naturalWidth);
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * escala);
      c.height = Math.round(img.naturalHeight * escala);
      const ctx = c.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return { dados: c.toDataURL("image/webp", 0.86), largura: c.width, altura: c.height };
    },
    { dataUrl: `data:image/png;base64,${png.toString("base64")}`, largura }
  );
  await pagina.close();
  const buffer = Buffer.from(r.dados.split(",")[1], "base64");
  writeFileSync(new URL(`${nome}.webp`, SAIDA), buffer);
  console.log(`${nome}.webp  ${r.largura}x${r.altura}  ${Math.round(buffer.length / 1024)} KB`);
}

/** Recorte de um elemento (ou da caixa que junta dois) com folga em volta; "altura" corta o que passa dela. */
async function recorte(pagina, de, ate = de, { folga = 0, altura = Infinity } = {}) {
  await de.scrollIntoViewIfNeeded();
  const a = await de.boundingBox();
  const b = await ate.boundingBox();
  if (!a || !b) throw new Error("elemento da captura sem caixa");
  const rolado = await pagina.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  const x = Math.max(0, Math.min(a.x, b.x) + rolado.x - folga);
  const y = Math.max(0, a.y + rolado.y - folga);
  const direita = Math.max(a.x + a.width, b.x + b.width) + rolado.x + folga;
  const baixo = b.y + b.height + rolado.y + folga;
  return pagina.screenshot({ clip: { x, y, width: direita - x, height: Math.min(altura, baixo - y) }, fullPage: true });
}

async function abrir(ctx, rota, marca) {
  const page = await ctx.newPage();
  await page.goto(`${BASE}${rota}`);
  await page.locator(marca).first().waitFor({ timeout: 120_000 });
  // O selo do Next do servidor de desenvolvimento não existe no site no ar; os botões flutuantes do rodapé (jogar com o
  // PPA e o chat) ficam presos à janela e cairiam no meio do recorte.
  await page.addStyleTag({ content: "nextjs-portal{display:none!important} [data-fd-flutuante]{display:none!important}" });
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("body *")) {
      const s = getComputedStyle(el);
      if (s.position === "fixed" && Number.parseFloat(s.bottom) >= 0 && Number.parseFloat(s.bottom) < 120 && el.getBoundingClientRect().top > window.innerHeight / 2) {
        el.setAttribute("data-fd-flutuante", "");
      }
    }
  });
  await page.waitForTimeout(1200);
  return page;
}

/** O painel inteiro (a moldura com a sombra, Panel do kit 2.0) da lista que mora direto nele. */
const painelDe = (locator) => locator.locator("xpath=../..");

async function fotografar() {
  const estado = lerEstado();
  if (!estado?.relatorio) throw new Error('rode "preparar" antes de fotografar');
  mkdirSync(SAIDA, { recursive: true });
  const { assinante, selo } = estado.usuarios;
  const id = estado.relatorio;
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    // O relatório numa coluna de 760 px: perto da largura em que a primeira dobra da /planos o mostra, com a letra legível.
    const estreito = await sessao(browser, assinante, 860);
    const rel = await abrir(estreito, `/minhas-partidas/${id}`, "[data-relatorio]");
    // O pedido na live: a confirmação aberta e fechada sem enviar (nenhum pedido chega ao PPA), com o campo vazio.
    await rel.locator(`[data-pedir-live='${id}']`).first().click();
    const dialogo = rel.locator(`[data-live-dialogo='${id}']`);
    await dialogo.waitFor({ timeout: 30_000 });
    // Sem o foco no campo: a borda de foco vermelha pareceria erro na vitrine.
    await rel.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    await rel.waitForTimeout(600);
    await paraWebp(browser, await recorte(rel, dialogo, dialogo, { folga: 24 }), "analise-na-live", 1200);
    await rel.keyboard.press("Escape");
    await dialogo.waitFor({ state: "detached", timeout: 10_000 }).catch(() => {});
    // A faixa da live é de quem já assina e tem um botão verde: na vitrine, o relatório aparece como ele é para todos.
    await rel.evaluate(() => {
      const faixa = document.querySelector("[data-live-estado]");
      const artigo = document.querySelector("[data-relatorio]");
      let topo = faixa;
      while (topo && topo.parentElement !== artigo) topo = topo.parentElement;
      if (topo) topo.style.display = "none";
    });
    await rel.waitForTimeout(400);
    const erros = painelDe(rel.locator("[data-resumo='erros']"));
    await paraWebp(browser, await recorte(rel, rel.locator("[data-relatorio] > header"), erros, { folga: 10 }), "relatorio-formuladota", 1520);
    const acertos = painelDe(rel.locator("[data-resumo='acertos']"));
    await paraWebp(browser, await recorte(rel, acertos, rel.locator("[data-tarefa]"), { folga: 10 }), "relatorio-acertos-e-tarefa", 1520);
    const largo = await sessao(browser, assinante, 1600);
    const lista = await abrir(largo, "/minhas-partidas", "[data-lista-partidas]");
    await paraWebp(browser, await recorte(lista, lista.locator("#mp-tendencia"), lista.locator("[data-lista-partidas]"), { folga: 16, altura: 1100 }), "minhas-partidas");
    const doSelo = await sessao(browser, selo, 1600);
    const perfil = await abrir(doSelo, `/perfil/u/${selo.id}`, "[data-selo-battlepass]");
    // Só a identidade (avatar, nick, selo e redes): o resto do cabeçalho é do dono do perfil (editar, vincular).
    const cabecalho = perfil.locator("header", { has: perfil.locator("[data-selo-battlepass]") }).first();
    const caixa = await cabecalho.boundingBox();
    const seloCaixa = await perfil.locator("[data-selo-battlepass]").first().boundingBox();
    if (!caixa || !seloCaixa) throw new Error("cabeçalho do perfil sem caixa");
    const fotoSelo = await perfil.screenshot({ clip: { x: caixa.x, y: caixa.y, width: seloCaixa.x + seloCaixa.width + 48 - caixa.x, height: caixa.height } });
    await paraWebp(browser, fotoSelo, "selo-no-perfil", 1000);
    const extrato = await abrir(doSelo, "/progresso", "[data-progresso-linha='battlepass']");
    await paraWebp(browser, await recorte(extrato, extrato.locator("[data-progresso]"), extrato.locator("[data-progresso]"), { folga: 12 }), "bonus-no-extrato");
  } finally {
    await browser.close();
  }
}

const passo = process.argv[2];
const passos = { preparar, fotografar, limpar };
try {
  if (passo) {
    if (!passos[passo]) throw new Error(`passo desconhecido: ${passo} (use preparar, fotografar ou limpar)`);
    await passos[passo]();
  } else {
    try {
      await preparar();
      await fotografar();
    } finally {
      await limpar();
    }
  }
} catch (err) {
  console.error(`capturas da /planos falharam: ${err.message}`);
  process.exitCode = 1;
}
