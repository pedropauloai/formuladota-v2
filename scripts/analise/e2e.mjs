// Ponta a ponta de Minhas partidas e do Relatório FORMULADOTA (spec: docs/battlepass/analise.md) no servidor local com o
// banco real: um jogador de teste com a Steam de uma conta pública de verdade pede o relatório grátis da última ranked
// (sem assinar, vendo a lista simples), depois ganha um Battlepass de teste e vê a importação das ranked, a tendência,
// o placar da ranked e o relatório guardado; outro jogador sem assinatura, com a Steam vinculada, vê a lista simples e
// o convite do Battlepass; o visitante só vê o que é e como assinar; com a chave de teste desligada, a página e o
// placar da ranked somem, inclusive para o admin. Tira as capturas em 1920x1080 e 3440x1440.
// O servidor local lê a linha de teste da chave: MINHAS_PARTIDAS_FLAG_KEY=minhas_partidas_e2e (nunca a de produção).
// Rodar: node <scratchpad>/rodar-com-branch.mjs <clone> <cópia principal> scripts/analise/e2e.mjs 3130 MINHAS_PARTIDAS_FLAG_KEY=minhas_partidas_e2e
// Conta pública: ANALISE_CONTA (padrão 1667196039, a conta pública do PPA na live, que ninguém tem vinculada no site).
// Tudo de teste: usuários criados e apagados no fim, com as ranked e os arquivos que só eles tinham. Nunca imprime credencial.

import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
import { BASE, STEAM_BASE, buyerContext, checker, createTestBuyer, db, deleteTestUsers, startServer, stopServer } from "../loja/e2e-comum.mjs";
import { capturar, gunzipJson } from "./e2e-pecas.mjs";

const RUN = randomUUID().slice(0, 8);
const FLAG = "minhas_partidas_e2e";
const CONTA = Number(process.env.ANALISE_CONTA ?? 1667196039);
const CAPTURAS = process.env.ANALISE_CAPTURAS ?? join(tmpdir(), "formuladota-capturas-analise");
process.env.MINHAS_PARTIDAS_FLAG_KEY = FLAG;
const { results, check } = checker();

const setFlag = (enabled) => db.from("feature_flags").upsert({ key: FLAG, enabled, label: "Minhas partidas, só o servidor local do e2e" }, { onConflict: "key" });
const minhas = async (id) => (await db.from("minhas_partidas").select("*").eq("user_id", id)).data ?? [];

async function vincularConta(userId) {
  const steamId = String(STEAM_BASE + BigInt(CONTA));
  const { data: dono } = await db.from("steam_links").select("user_id").eq("steam_id_64", steamId).maybeSingle();
  if (dono) throw new Error(`a conta ${CONTA} já está vinculada a alguém do site: escolha outra em ANALISE_CONTA`);
  const { error } = await db.from("steam_links").update({ steam_id_64: steamId }).eq("user_id", userId);
  if (error) throw new Error(`vincular a conta pública: ${error.message}`);
}

async function assinar(userId) {
  const fim = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();
  const { error } = await db.from("subscriptions").insert({ user_id: userId, status: "authorized", tier: "battlepass", provider: "pix", is_test: true, started_at: new Date().toISOString(), next_payment_date: fim });
  if (error) throw new Error(`Battlepass de teste: ${error.message}`);
}

async function gratis(page, user) {
  await page.goto(`${BASE}/minhas-partidas`);
  check("a lista solta redireciona para a aba Histórico da conta do perfil", page.url().includes("/me?tab=conta"), page.url());
  await page.locator("[data-minhas-partidas='lista']").waitFor({ timeout: 180_000 });
  check("quem não assina, com a Steam, vê a lista simples e o convite do Battlepass", (await page.locator("[data-upsell] [data-relatorio-gratis]").count()) === 1 && (await page.locator("[data-upsell] [data-assinar]").count()) === 1, `upsell ${(await page.locator("[data-upsell]").count())}`);
  await page.locator("[data-relatorio-gratis]").click();
  await page.waitForURL(/\/minhas-partidas\/\d+$/, { timeout: 180_000 });
  await page.locator("[data-relatorio]").waitFor({ timeout: 120_000 });
  const id = await page.locator("[data-relatorio]").getAttribute("data-relatorio");
  const { data: rel } = await db.from("relatorios_partida").select("gratis, versao, completo, fonte").eq("user_id", user.id).eq("dota_match_id", Number(id)).single();
  check("o relatório grátis da última ranked abre e fica guardado como grátis", rel?.gratis === true && rel.versao === 1 && rel.fonte === "ranked", `partida ${id}, completo ${rel?.completo}`);
  check("o relatório mostra os erros, os acertos e a tarefa", (await page.locator("[data-resumo='erros'], [data-resumo='acertos']").count()) >= 1 && (await page.locator("[data-tarefa]").count()) === 1);
  await page.goto(`${BASE}/me?tab=conta`);
  await page.locator("[data-lista-partidas]").waitFor({ timeout: 120_000 });
  await page.locator(`[data-upsell] [data-gratis-link='${id}']`).waitFor({ timeout: 120_000 });
  check("o grátis sai uma vez: depois dele, a página leva ao relatório que já saiu (e a lista simples não mostra o relatório)", (await page.locator("[data-relatorio-link]").count()) === 0);
  return id;
}

async function importar(page, user) {
  await page.goto(`${BASE}/me?tab=conta`);
  await page.locator("[data-minhas-partidas='assinante']").waitFor({ timeout: 180_000 });
  // A lista curta do grátis não conta: o assinante novo tem a importação completa na hora.
  // O aviso some quando a busca termina: a marca fica num parágrafo vazio (existe, mas não aparece).
  await page.locator("[data-atualizacao='pronto']").waitFor({ state: "attached", timeout: 180_000 });
  await page.reload();
  await page.locator("[data-lista-partidas]").waitFor({ timeout: 120_000 });
  const linhas = await minhas(user.id);
  const ids = linhas.map((l) => Number(l.dota_match_id));
  const { data: conta } = await db.from("minhas_partidas_conta").select("account_id, list_ok_at").eq("user_id", user.id).single();
  check("a lista de ranked veio da OpenDota para a conta pública", conta?.account_id === CONTA && !!conta.list_ok_at && ids.length >= 2, `${ids.length} ranked`);
  const { data: guardadas } = await db.from("ranked_partidas").select("dota_match_id, storage_path, parsed, parse_requests").in("dota_match_id", ids);
  const comArquivo = (guardadas ?? []).filter((g) => g.storage_path);
  check("a página buscou partidas inteiras na hora e guardou o JSON no bucket", comArquivo.length >= 2, `${comArquivo.length} com arquivo, ${(guardadas ?? []).filter((g) => g.parse_requests > 0).length} com pedido de análise`);
  const arquivo = await gunzipJson(db, comArquivo[0].storage_path);
  check("o arquivo guardado é a partida inteira da OpenDota", arquivo?.match_id === Number(comArquivo[0].dota_match_id) && arquivo.players?.length === 10);
  const resumidas = linhas.filter((l) => comArquivo.some((g) => Number(g.dota_match_id) === Number(l.dota_match_id)));
  check("o resumo das partidas inteiras tem posição, função e nota", resumidas.length >= 2 && resumidas.every((l) => l.posicao && l.funcao && l.nota !== null));
  const naTela = await page.locator("[data-lista-partidas] > li").count();
  check("Minhas partidas mostra a lista, a tendência por herói e os links", naTela === linhas.length && (await page.locator("[data-tendencia='heroi'] tbody tr").count()) >= 1, `${naTela} linhas`);
  return { linhas, comArquivo };
}

// A rota do placar tem tela de carregamento: o "não encontrada" chega com a tela padrão do Next, não com o status 404.
const naoEncontrada = async (page) => /could not be found|404/i.test(await page.locator("body").innerText());

/** Uma ranked guardada que não é partida da galera; sem nenhuma, cada visita busca mais 4 até achar. */
async function rankedSoDaImportacao(page, user) {
  for (let i = 0; i < 6; i += 1) {
    const ids = (await minhas(user.id)).map((l) => Number(l.dota_match_id));
    const { data: guardadas } = await db.from("ranked_partidas").select("dota_match_id").in("dota_match_id", ids).not("storage_path", "is", null);
    const comArquivo = (guardadas ?? []).map((g) => Number(g.dota_match_id));
    const { data: daGalera } = await db.from("party_match_raw").select("dota_match_id").in("dota_match_id", comArquivo);
    const galera = new Set((daGalera ?? []).map((g) => Number(g.dota_match_id)));
    const so = comArquivo.find((id) => !galera.has(id));
    if (so) return so;
    await page.goto(`${BASE}/me?tab=conta`);
    await page.locator("[data-atualizacao='pronto']").waitFor({ state: "attached", timeout: 180_000 });
  }
  return null;
}

async function placar(page, user) {
  const id = await rankedSoDaImportacao(page, user);
  check("entre as ranked importadas há uma que não é partida da galera", id !== null);
  await page.goto(`${BASE}/partida/historico/${id}`);
  await page.locator("[role='tablist']").first().waitFor({ timeout: 120_000 });
  const titulo = await page.locator("h1").first().innerText();
  check("o placar da ranked importada abre com as abas", /ranked/i.test(titulo), `partida ${id}: ${titulo}`);
  await page.goto(`${BASE}/partida/historico/1000000001`);
  await page.waitForLoadState("networkidle");
  check("ID que não é de partida nenhuma continua não encontrado", (await naoEncontrada(page)) && (await page.locator("[role='tablist']").count()) === 0);
  return { id };
}

async function relatorio(page, user, linhas, comArquivo, idGratis) {
  // Uma partida diferente da do grátis, para o relatório nascer como do assinante.
  const outras = linhas.filter((l) => String(l.dota_match_id) !== String(idGratis) && comArquivo.some((g) => Number(g.dota_match_id) === Number(l.dota_match_id)));
  const escolhida = outras.find((l) => comArquivo.some((g) => Number(g.dota_match_id) === Number(l.dota_match_id) && g.parsed)) ?? outras[0];
  const id = Number(escolhida.dota_match_id);
  await page.goto(`${BASE}/me?tab=conta`);
  await page.locator("[data-lista-partidas]").waitFor({ timeout: 120_000 });
  check("a linha da partida leva ao relatório", (await page.locator(`[data-relatorio-link='${id}']`).count()) === 1);
  await page.goto(`${BASE}/minhas-partidas/${id}`);
  await page.locator(`[data-relatorio='${id}']`).waitFor({ timeout: 120_000 });
  const primeiro = (await db.from("relatorios_partida").select("updated_at, completo, gratis, relatorio").eq("user_id", user.id).eq("dota_match_id", id).single()).data;
  const erros = await page.locator("[data-resumo='erros'] > li").count();
  const acertos = await page.locator("[data-resumo='acertos'] > li").count();
  check("o relatório do assinante: até 3 erros com minuto e custo, até 3 acertos e a tarefa", erros <= 3 && acertos <= 3 && (await page.locator("[data-tarefa]").count()) === 1 && primeiro?.gratis === false, `partida ${id}: ${erros} erros, ${acertos} acertos, completo ${primeiro?.completo}`);
  await page.reload();
  await page.locator(`[data-relatorio='${id}']`).waitFor({ timeout: 120_000 });
  const segundo = (await db.from("relatorios_partida").select("updated_at").eq("user_id", user.id).eq("dota_match_id", id).single()).data;
  check("a segunda visita abre o relatório guardado, sem montar de novo", !primeiro.completo || segundo?.updated_at === primeiro.updated_at);
  return id;
}

async function semAssinatura(browser, outro, relatorioDoAssinante) {
  const page = await (await buyerContext(browser, outro, { desktop: true })).newPage();
  await page.goto(`${BASE}/me?tab=conta`);
  await page.locator("[data-minhas-partidas='lista']").waitFor({ timeout: 180_000 });
  await page.locator("[data-relatorio-gratis]").click();
  await page.locator("[data-relatorio-gratis-erro]").waitFor({ timeout: 120_000 });
  check("sem ranked pública, o grátis diz o que houve e não guarda nada", (await db.from("relatorios_partida").select("dota_match_id").eq("user_id", outro.id)).data?.length === 0);
  await page.goto(`${BASE}/minhas-partidas/${relatorioDoAssinante}`);
  await page.locator("[data-explicacao]").waitFor({ timeout: 120_000 });
  check("quem não assina não abre o relatório de outra pessoa", (await page.locator("[data-relatorio]").count()) === 0);
  const visitante = await (await buyerContext(browser, null, { desktop: true })).newPage();
  await visitante.goto(`${BASE}/minhas-partidas`);
  await visitante.locator("[data-explicacao='visitante']").waitFor({ timeout: 120_000 });
  check("o visitante vê o que é, como assinar e o Entrar com Discord", (await visitante.locator("[data-lista-partidas]").count()) === 0);
}

async function chaveDesligada(page, user, ranked) {
  await setFlag(false);
  await db.from("profiles").update({ is_admin: true }).eq("id", user.id);
  const pagina = await page.goto(`${BASE}/minhas-partidas`);
  const semPagina = pagina?.status() === 404 && (await page.locator("[data-minhas-partidas]").count()) === 0;
  await page.goto(`${BASE}/partida/historico/${ranked.id}`);
  await page.waitForLoadState("networkidle");
  const semPlacar = (await naoEncontrada(page)) && (await page.locator("[role='tablist']").count()) === 0;
  check("chave desligada: a página e o placar da ranked somem, inclusive para o admin", semPagina && semPlacar, `página ${pagina?.status()}, placar ${semPlacar ? "não encontrado" : "abriu"}`);
  await db.from("profiles").update({ is_admin: false }).eq("id", user.id);
  await setFlag(true);
}

async function limpar(state) {
  const ids = state.users.length ? (await db.from("minhas_partidas").select("dota_match_id").in("user_id", state.users)).data?.map((r) => Number(r.dota_match_id)) ?? [] : [];
  await deleteTestUsers(state.users);
  const { data: comDono } = ids.length ? await db.from("minhas_partidas").select("dota_match_id").in("dota_match_id", ids) : { data: [] };
  const restam = new Set((comDono ?? []).map((r) => Number(r.dota_match_id)));
  const orfas = ids.filter((id) => !restam.has(id));
  if (orfas.length) {
    await db.storage.from("ranked-partidas").remove(orfas.map((id) => `${id}.json.gz`));
    await db.from("ranked_partidas").delete().in("dota_match_id", orfas);
  }
  await db.from("feature_flags").delete().eq("key", FLAG);
  return orfas.length;
}

async function run() {
  mkdirSync(CAPTURAS, { recursive: true });
  const server = await startServer();
  const state = { users: [] };
  let browser = null;
  try {
    await setFlag(true);
    const assinante = await createTestBuyer(`e2e.analise.${RUN}@formuladota.com.br`, `Analise E2E ${RUN}`);
    state.users.push(assinante.id);
    await vincularConta(assinante.id);
    const outro = await createTestBuyer(`e2e.analise.b.${RUN}@formuladota.com.br`, `Analise B ${RUN}`);
    state.users.push(outro.id);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await (await buyerContext(browser, assinante, { desktop: true })).newPage();
    const idGratis = await gratis(page, assinante);
    await capturar(browser, assinante, `/minhas-partidas/${idGratis}`, "relatorio-gratis", CAPTURAS, "[data-relatorio]");
    await capturar(browser, outro, "/me?tab=conta", "lista-simples", CAPTURAS, "[data-upsell]");
    await assinar(assinante.id);
    const { linhas, comArquivo } = await importar(page, assinante);
    const ranked = await placar(page, assinante);
    const idRelatorio = await relatorio(page, assinante, linhas, comArquivo, idGratis);
    await semAssinatura(browser, outro, idRelatorio);
    for (const [rota, nome, marca] of [["/me?tab=conta", "minhas-partidas", "[data-lista-partidas]"], [`/minhas-partidas/${idRelatorio}`, "relatorio", "[data-relatorio]"], [`/partida/historico/${ranked.id}`, "placar-ranked", "[role='tablist']"]]) {
      await capturar(browser, assinante, rota, nome, CAPTURAS, marca);
    }
    await chaveDesligada(page, assinante, ranked);
  } finally {
    await browser?.close().catch(() => undefined);
    const apagadas = await limpar(state).catch((err) => console.error("limpeza falhou:", err.message));
    console.log(`limpeza: usuários de teste apagados, ${apagadas ?? "?"} ranked sem dono removidas`);
    stopServer(server);
  }
}

run()
  .then(() => {
    console.log(`\nMinhas partidas: ${results.length} de ${results.length} verificações passaram. Capturas em ${CAPTURAS}`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\nE2E DE MINHAS PARTIDAS FALHOU: ${err.message}`);
    process.exit(1);
  });
