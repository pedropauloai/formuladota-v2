// pnpm busca:e2e: a busca do site (Ctrl+K) de ponta a ponta no servidor local, com o banco de verdade. Confere: o
// Ctrl+K abre de várias páginas e o Esc fecha; "am" leva ao Anti-Mage; na ficha do Tinker no meio em Imortal, o nome
// abre a busca filtrada em heróis e o Invoker abre no meio em Imortal (a Crystal Maiden, na função dela); o ID de uma
// partida real abre o placar; o nick de um jogador de teste abre o perfil dele; as setas mudam a linha escolhida; o
// foco fica preso na busca e volta a quem abriu; o admin vê as páginas do admin; a barra cabe em 1920, 3440 e 390.
// Tira as capturas (BUSCA_CAPTURAS). Cria três usuários de teste e apaga todos no fim. Sai com código diferente de zero
// se algo falhar. Nunca imprime credencial.
// Rodar a partir da cópia com o .env.local: node <repo>/scripts/busca/e2e.mjs (ou pnpm busca:e2e).

import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { apagarJogadores, BASE, check, contexto, criarJogador, db, derrubar, medirBarra, resultados, RUN, subirServidor } from "./e2e-pecas.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CAPTURAS = process.env.BUSCA_CAPTURAS ?? join(tmpdir(), "busca-capturas");
// Primeira visita de cada rota compila no servidor de desenvolvimento: a espera é longa de propósito.
const CARREGAR = { waitUntil: "domcontentloaded", timeout: 180_000 };

async function ir(page, caminho) {
  await page.goto(`${BASE}${caminho}`, CARREGAR);
  // O atalho só escuta depois de hidratar: o campo ganha data-pronta nessa hora.
  await page.locator("[data-busca-campo][data-pronta]").waitFor({ timeout: 120_000 });
}

const dialogo = (page) => page.locator('[data-slot="command-dialog"]');
const campo = (page) => dialogo(page).getByRole("combobox");

/** O foco no campo da busca, como a pessoa vê: dá para digitar direto, sem clicar no campo. */
function focoNoCampo(page) {
  return page
    .waitForFunction(() => document.activeElement?.getAttribute("role") === "combobox" && Boolean(document.activeElement.closest('[data-slot="command-dialog"]')), null, { timeout: 30_000 })
    .then(() => true, () => false);
}

async function abrirComAtalho(page) {
  await page.keyboard.press("Control+K");
  if (!(await focoNoCampo(page))) throw new Error(`o Ctrl+K não abriu a busca com o foco no campo em ${page.url()}`);
}

/** Digita como a pessoa digita (tecla por tecla, no foco atual), não preenche o campo por fora. */
async function digitar(page, texto) {
  await page.keyboard.type(texto, { delay: 30 });
}

async function fechar(page) {
  await page.keyboard.press("Escape");
  await dialogo(page).waitFor({ state: "detached", timeout: 10_000 });
}

/** A linha escolhida (aria-selected) depois que a lista assenta. */
async function escolhida(page) {
  await page.waitForTimeout(150);
  return (await page.locator('[role="option"][aria-selected="true"]').first().innerText().catch(() => "")).trim();
}

async function realPartida() {
  const { data } = await db.from("party_match_raw").select("dota_match_id").not("data", "is", null).order("fetched_at", { ascending: false }).limit(1);
  if (data?.[0]) return String(data[0].dota_match_id);
  const { data: site } = await db.from("match_details").select("dota_match_id").not("dota_match_id", "is", null).limit(1);
  return site?.[0]?.dota_match_id ? String(site[0].dota_match_id) : null;
}

async function atalhoEmVariasPaginas(page, partida) {
  const paginas = ["/", "/meta", "/partidas", "/novidades", "/liga", "/planos", "/codigo-de-conduta", `/partida/historico/${partida}`];
  for (const caminho of paginas) {
    await ir(page, caminho);
    await page.keyboard.press("Control+K");
    const focado = await focoNoCampo(page);
    await fechar(page);
    check(`Ctrl+K abre a busca em ${caminho}, com o foco no campo, e o Esc fecha`, focado);
  }
}

async function heroisEPartida(page, partida) {
  await ir(page, "/partidas");
  await abrirComAtalho(page);
  await digitar(page, "am");
  const primeira = await escolhida(page);
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => u.pathname === "/meta/anti-mage", { timeout: 120_000 });
  check('"am" deixa o Anti-Mage escolhido em primeiro e o Enter abre a ficha dele', primeira.startsWith("Anti-Mage"), primeira);

  await ir(page, "/meta");
  await abrirComAtalho(page);
  await digitar(page, "es");
  const antes = await escolhida(page);
  await page.keyboard.press("ArrowDown");
  const depois = await escolhida(page);
  check("a seta para baixo muda a linha escolhida", antes !== "" && depois !== "" && antes !== depois, `${antes} > ${depois}`);
  await fechar(page);

  await abrirComAtalho(page);
  await digitar(page, partida);
  const linha = await escolhida(page);
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => u.pathname === `/partida/historico/${partida}`, { timeout: 120_000 });
  const titulo = await page.waitForFunction((id) => document.title.includes(id), partida, { timeout: 120_000 }).then(() => true, () => false);
  const naoAchou = await page.getByText(/could not be found|não encontrad/i).first().isVisible().catch(() => false);
  check(`o ID da partida real ${partida} vira "Abrir partida" e abre o placar`, linha.includes(partida) && titulo && !naoAchou, linha);
}

async function trocaDeHeroi(page) {
  await ir(page, "/meta/tinker?position=2&faixa=imm");
  await page.locator('[data-troca-heroi="nome"]').click();
  check("o clique no nome do herói abre a busca com o foco no campo", await focoNoCampo(page));
  const filtro = await dialogo(page).getByRole("button", { name: /filtro de heróis/i }).isVisible();
  const grupos = await dialogo(page).locator("[cmdk-group-heading]").allInnerTexts();
  check("o nome do herói abre a busca já filtrada em heróis", filtro && grupos.length === 1 && /her/i.test(grupos[0] ?? ""), grupos.join(", "));
  await digitar(page, "invoker");
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => u.pathname === "/meta/invoker", { timeout: 120_000 });
  const url = new URL(page.url());
  check(
    "Tinker no meio em Imortal vira Invoker no meio em Imortal",
    url.searchParams.get("position") === "2" && url.searchParams.get("faixa") === "imm",
    url.search,
  );

  await ir(page, "/meta/tinker?position=2&faixa=imm");
  await page.locator('[data-troca-heroi="foto"]').click();
  await focoNoCampo(page);
  await digitar(page, "crystal");
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => u.pathname === "/meta/crystal-maiden", { timeout: 120_000 });
  const cm = new URL(page.url());
  check(
    "a foto também abre a troca; sem o meio, a Crystal Maiden abre na função dela, na mesma faixa",
    ["4", "5"].includes(cm.searchParams.get("position") ?? "") && cm.searchParams.get("faixa") === "imm",
    cm.search,
  );

  // Esc devolve o foco ao nome do herói, e o Tab não sai da busca enquanto ela está aberta.
  await ir(page, "/meta/tinker?position=2&faixa=imm");
  await page.locator('[data-troca-heroi="nome"]').click();
  await focoNoCampo(page);
  for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
  const preso = await page.evaluate(() => Boolean(document.querySelector('[data-slot="command-dialog"]')?.contains(document.activeElement)));
  await fechar(page);
  const voltou = await page.evaluate(() => document.activeElement?.getAttribute("data-troca-heroi"));
  check("o foco fica preso na busca e o Esc devolve o foco ao nome do herói", preso && voltou === "nome", `preso=${preso} foco=${voltou}`);

  // Aberta pela foto (só do mouse), o foco volta ao nome, o botão que o teclado e o leitor de tela conhecem.
  await page.locator('[data-troca-heroi="foto"]').click();
  await focoNoCampo(page);
  await fechar(page);
  const daFoto = await page.evaluate(() => document.activeElement?.getAttribute("data-troca-heroi"));
  check("aberta pela foto, o Esc devolve o foco ao nome do herói", daFoto === "nome", `foco=${daFoto}`);

  await page.locator("[data-busca-campo]").click();
  await focoNoCampo(page);
  await fechar(page);
  const noCampo = await page.evaluate(() => document.activeElement?.hasAttribute("data-busca-campo"));
  check("aberta pelo campo da barra, o Esc devolve o foco ao campo", noCampo === true);
}

async function jogador(browser, quem, alvo) {
  const ctx = await contexto(browser, quem);
  const page = await ctx.newPage();
  try {
    await ir(page, "/meta");
    // "Configurações" abre o modal da engrenagem; com ele aberto, o Ctrl+K não empilha a busca por cima.
    await abrirComAtalho(page);
    await digitar(page, "config");
    await page.keyboard.press("Enter");
    const modal = page.getByRole("dialog", { name: "Configurações" });
    await modal.waitFor({ timeout: 30_000 });
    await page.keyboard.press("Control+K");
    await page.waitForTimeout(600);
    const empilhou = await campo(page).isVisible().catch(() => false);
    await page.keyboard.press("Escape");
    await modal.waitFor({ state: "detached", timeout: 10_000 });
    check("a página Configurações abre o modal da engrenagem, e o Ctrl+K não abre a busca por cima dele", !empilhou);

    await abrirComAtalho(page);
    await digitar(page, alvo.nome.slice(0, -2));
    const opcao = dialogo(page).getByRole("option", { name: new RegExp(alvo.nome) });
    await opcao.waitFor({ timeout: 30_000 });
    await opcao.click();
    await page.waitForURL((u) => u.pathname === `/perfil/${alvo.handle}`, { timeout: 120_000 });
    const nick = await page.getByText(alvo.nome).first().isVisible({ timeout: 120_000 }).catch(() => false);
    check(`o nick do jogador de teste abre o perfil dele (/perfil/${alvo.handle})`, nick);
  } finally {
    await ctx.close();
  }
}

async function admin(browser, quem) {
  const ctx = await contexto(browser, quem);
  const page = await ctx.newPage();
  try {
    await ir(page, "/meta");
    const barra = await medirBarra(page);
    await page.screenshot({ path: join(CAPTURAS, "1920-admin-barra.png"), clip: { x: 0, y: 0, width: 1920, height: 120 } });
    check("na barra do admin em 1920 o campo cabe inteiro sem sobrepor nem cortar nada", barra.ok, JSON.stringify(barra));
    // Notebook: a barra do admin é a mais cheia; o campo encolhe e nada passa da tela.
    for (const largura of [1280, 1440, 1536]) {
      await page.setViewportSize({ width: largura, height: 900 });
      await page.waitForTimeout(400);
      const b = await medirBarra(page);
      check(`na barra do admin em ${largura} nada passa da tela nem se sobrepõe`, b.ok, `campo de ${b.larguraCampo} px`);
    }
    await page.setViewportSize({ width: 1920, height: 1080 });
    // As abas da liga e o Subir MMR (4 a mais) voltam quando as chaves ligarem: o campo encolhe em vez de empurrar.
    await page.evaluate(() => {
      const nav = document.querySelector("header nav");
      const aba = nav?.lastElementChild;
      for (let i = 0; i < 4 && nav && aba; i++) nav.append(aba.cloneNode(true));
    });
    await page.waitForTimeout(400);
    const apertada = await medirBarra(page);
    await page.screenshot({ path: join(CAPTURAS, "1920-admin-barra-com-4-abas-a-mais.png"), clip: { x: 0, y: 0, width: 1920, height: 120 } });
    check(
      "com 4 abas a mais na barra do admin em 1920, o campo encolhe e nada é empurrado",
      apertada.ok && apertada.larguraCampo < barra.larguraCampo,
      `campo de ${barra.larguraCampo} para ${apertada.larguraCampo} px`,
    );
    await ir(page, "/meta");
    await abrirComAtalho(page);
    await digitar(page, "compras");
    const linha = await escolhida(page);
    check("o admin acha as páginas do admin", linha.includes("Compras"), linha);
    await fechar(page);
  } finally {
    await ctx.close();
  }
}

async function capturas(browser) {
  for (const [w, h] of [[1920, 1080], [3440, 1440]]) {
    const ctx = await contexto(browser, null, { width: w, height: h });
    const page = await ctx.newPage();
    await ir(page, "/meta/tinker?position=2&faixa=imm");
    const barra = await medirBarra(page);
    check(`em ${w}x${h} o campo cabe inteiro na barra sem empurrar nada`, barra.ok, `campo de ${barra.larguraCampo} px`);
    await page.screenshot({ path: join(CAPTURAS, `${w}-ficha.png`) });
    await abrirComAtalho(page);
    await digitar(page, "am");
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(CAPTURAS, `${w}-busca-am.png`) });
    await fechar(page);
    await page.locator('[data-troca-heroi="nome"]').click();
    await focoNoCampo(page);
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(CAPTURAS, `${w}-troca-de-heroi.png`) });
    await ctx.close();
  }
  const ctx = await contexto(browser, null, { width: 390, height: 844 });
  const page = await ctx.newPage();
  await ir(page, "/meta");
  const barra = await medirBarra(page);
  check("no celular (390) a barra não quebra: só a lupa, sem rolagem lateral", barra.ok && barra.larguraCampo <= 40, JSON.stringify(barra));
  await page.screenshot({ path: join(CAPTURAS, "390-barra.png") });
  await page.locator("[data-busca-campo]").click();
  await focoNoCampo(page);
  await digitar(page, "cm");
  await page.waitForTimeout(800);
  const cabe = await page.evaluate(() => {
    const r = document.querySelector('[data-slot="command-dialog"]')?.getBoundingClientRect();
    return Boolean(r && r.left >= 0 && r.right <= window.innerWidth);
  });
  await page.screenshot({ path: join(CAPTURAS, "390-busca.png") });
  check("no celular a busca abre pela lupa e cabe na tela", cabe);
  await ctx.close();
}

async function roteiro(jogadores, partida) {
  jogadores.push(await criarJogador(`Busca ${RUN}`));
  jogadores.push(await criarJogador(`Alvo${RUN}`));
  jogadores.push(await criarJogador(`Admin Busca ${RUN}`, { admin: true }));
  const [quem, alvo, adm] = jogadores;
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const visitante = await contexto(browser, null);
    const page = await visitante.newPage();
    await atalhoEmVariasPaginas(page, partida);
    await heroisEPartida(page, partida);
    await trocaDeHeroi(page);
    await visitante.close();
    await jogador(browser, quem, alvo);
    await admin(browser, adm);
    await capturas(browser);
  } finally {
    await browser.close();
  }
}

async function main() {
  mkdirSync(CAPTURAS, { recursive: true });
  const servidor = await subirServidor(RAIZ, CAPTURAS);
  const jogadores = [];
  let falha = null;
  try {
    const partida = await realPartida();
    if (!partida) throw new Error("nenhuma partida real no banco para testar o ID");
    await roteiro(jogadores, partida);
  } catch (erro) {
    falha = erro;
  }
  // A limpeza roda mesmo com o roteiro quebrado no meio, e o erro do roteiro não se perde.
  const limpo = await apagarJogadores(jogadores).catch(() => false);
  console.log(`${limpo ? "PASSOU" : "FALHOU"}  limpeza: os ${jogadores.length} usuários de teste foram apagados`);
  derrubar(servidor);
  if (falha) console.error(falha instanceof Error ? falha.message : falha);
  console.log(`\n${resultados.filter((r) => r.ok).length + (limpo ? 1 : 0)} de ${resultados.length + 1} conferências passaram. Capturas em ${CAPTURAS}`);
  if (falha || !limpo) process.exit(1);
}

await main();
