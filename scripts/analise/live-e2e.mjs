// Ponta a ponta do pedido da análise na live (spec: docs/battlepass/analise.md, seção "Análise na live") no servidor
// local com o banco real: um assinante de teste (Battlepass de teste e a Steam de uma conta pública de verdade) pede a
// análise de uma partida com uma linha, o pedido chega à fila do admin e ao canal de teste do Discord, o admin recusa
// (o direito volta), a pessoa pede outra pelo relatório, o admin marca analisada com o link do VOD e a pessoa vê o
// estado; o segundo pedido no período é recusado pelo banco; quem não assina não vê o botão; pelo navegador ninguém
// muda estado. Tira as capturas em 1920x1080 e 3440x1440 e apaga tudo que é de teste no fim.
// O servidor local lê a linha de teste da chave: MINHAS_PARTIDAS_FLAG_KEY=minhas_partidas_e2e (nunca a de produção).
// Rodar: node <scratchpad>/rodar-com-branch.mjs <clone> <cópia principal> scripts/analise/live-e2e.mjs 3131 MINHAS_PARTIDAS_FLAG_KEY=minhas_partidas_e2e
// Conta pública: ANALISE_CONTA (padrão 1667196039, a conta pública do PPA na live). Nunca imprime credencial.

import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
import { BASE, buyerContext, checker, createTestBuyer, db, discordContentWith, startServer, stopServer } from "../loja/e2e-comum.mjs";
import { capturar } from "./e2e-pecas.mjs";
import { assinar, capturarDialogo, limparTeste, navegadorDe, pedidosDe, setFlag, vincularConta } from "./live-e2e-pecas.mjs";

const RUN = randomUUID().slice(0, 8);
const CONTA = Number(process.env.ANALISE_CONTA ?? 1667196039);
const CAPTURAS = process.env.ANALISE_CAPTURAS ?? join(tmpdir(), "formuladota-capturas-analise-live");
process.env.MINHAS_PARTIDAS_FLAG_KEY = "minhas_partidas_e2e";
const NOTA = `e2e ${RUN}: olha a minha rota até os 10`;
const VOD = `https://www.youtube.com/watch?v=e2e${RUN}&t=3600s`;
const { results, check } = checker();

async function importar(page) {
  await page.goto(`${BASE}/minhas-partidas`);
  await page.locator("[data-minhas-partidas='assinante']").waitFor({ timeout: 180_000 });
  await page.locator("[data-atualizacao='pronto']").waitFor({ state: "attached", timeout: 180_000 });
  await page.reload();
  await page.locator("[data-lista-partidas]").waitFor({ timeout: 120_000 });
  const ids = await page.locator("[data-lista-partidas] [data-pedir-live]").evaluateAll((els) => els.map((e) => e.getAttribute("data-pedir-live")));
  check("quem assina vê a análise do mês disponível e o botão nas partidas guardadas", (await page.locator("[data-live-estado='pode']").count()) === 1 && ids.length >= 2, `${ids.length} partidas com o botão`);
  return ids;
}

async function pedirPelaLista(page, assinante, id) {
  await page.locator(`[data-pedir-live='${id}']`).click();
  await page.locator(`[data-live-dialogo='${id}']`).waitFor({ timeout: 30_000 });
  await page.locator("[data-live-nota]").fill(`  ${NOTA}  `);
  await page.locator("[data-live-enviar]").click();
  await page.locator("[data-live-estado='pedido_aberto']").waitFor({ timeout: 90_000 });
  const [p] = await pedidosDe(assinante.id);
  const { data: minha } = await db.from("minhas_partidas").select("hero_id, vitoria").eq("user_id", assinante.id).eq("dota_match_id", Number(id)).single();
  const dias = (Date.parse(p?.periodo_fim) - Date.now()) / 86_400_000;
  check(
    "o pedido entra na fila com a linha, o herói, o resultado e a janela de 30 dias",
    p?.status === "na_fila" && String(p.dota_match_id) === id && p.nota === NOTA && p.heroi_id === minha?.hero_id && p.vitoria === minha?.vitoria && p.is_test && dias > 29 && dias <= 30,
    `partida ${id}, medalha ${p?.rank_tier ?? "sem"}`
  );
  check(
    "com o pedido na fila, a página mostra o estado e some o botão das partidas",
    (await page.locator("[data-live-ultimo='na_fila']").count()) === 1 && (await page.locator("[data-pedir-live]").count()) === 0 && (await page.locator(`[data-partida='${id}'] [data-live-marca='na_fila']`).count()) === 1
  );
  const aviso = await discordContentWith(RUN);
  check("cada pedido avisa o PPA no Discord (canal de teste)", !!aviso && aviso.content.includes("Análise na live") && aviso.content.includes(id) && aviso.content.includes("/admin/loja/analises"));
  return p;
}

async function filaDoAdmin(page, pedido) {
  await page.goto(`${BASE}/admin/loja/fila`);
  const link = page.locator("[data-analises-link]");
  await link.waitFor({ timeout: 120_000 });
  check("a mesa da live leva à fila das análises, com quantos esperam", Number(await link.getAttribute("data-analises-link")) >= 1);
  await link.click();
  const linha = page.locator(`[data-lista='na_fila'] [data-pedido='${pedido.id}']`);
  await linha.waitFor({ timeout: 120_000 });
  const heroi = await linha.locator("[data-heroi]").innerText();
  const medalha = await linha.locator("[data-medalha]").getAttribute("data-medalha");
  const placar = await linha.locator(`[data-placar='${pedido.dota_match_id}']`).getAttribute("href");
  check(
    "a fila do admin mostra nick, medalha, herói, resultado, placar e a linha da pessoa",
    (await linha.locator("[data-nick]").innerText()).length > 0 && heroi !== "-" && (await linha.locator("[data-resultado]").innerText()).length > 0 &&
      medalha === String(pedido.rank_tier ?? "") && placar?.endsWith(`/partida/historico/${pedido.dota_match_id}`) && (await linha.locator("[data-nota]").innerText()).includes(NOTA),
    `${heroi}, medalha ${medalha || "sem"}`
  );
}

async function decidir(page, pedido, acao, texto) {
  const linha = page.locator(`[data-lista='na_fila'] [data-pedido='${pedido.id}']`);
  await linha.locator(`[data-acao='${acao}']`).click();
  await linha.locator(`[data-campo='${acao === "recusar" ? "motivo" : "vod"}']`).fill(texto);
  await linha.locator("[data-confirmar]").click();
  await page.locator(`[data-lista='decididas'] [data-pedido='${pedido.id}']`).waitFor({ timeout: 60_000 });
}

async function recusar(admin, page, assinante, pedido) {
  await decidir(admin, pedido, "recusar", `  Partida sem   replay (e2e ${RUN})  `);
  const [p] = await pedidosDe(assinante.id);
  check("o admin recusa com o motivo numa linha", p?.status === "recusada" && p.motivo === `Partida sem replay (e2e ${RUN})` && !!p.decidido_em);
  await page.goto(`${BASE}/minhas-partidas`);
  await page.locator("[data-live-ultimo='recusada']").waitFor({ timeout: 120_000 });
  check(
    "a recusa aparece com o motivo e devolve o direito do mês",
    (await page.locator("[data-live-estado='pode']").count()) === 1 && (await page.locator("[data-live-ultimo='recusada']").innerText()).includes(`e2e ${RUN}`) && (await page.locator("[data-pedir-live]").count()) >= 2
  );
}

async function pedirPeloRelatorio(page, assinante, id) {
  await page.goto(`${BASE}/minhas-partidas/${id}`);
  await page.locator(`[data-relatorio='${id}'] [data-pedir-live='${id}']`).waitFor({ timeout: 180_000 });
  await capturar(page.context().browser(), assinante, `/minhas-partidas/${id}`, "relatorio-com-pedido", CAPTURAS, `[data-pedir-live='${id}']`);
  await page.locator(`[data-pedir-live='${id}']`).click();
  await page.locator(`[data-live-dialogo='${id}']`).waitFor({ timeout: 30_000 });
  await page.locator("[data-live-enviar]").click();
  await page.locator("[data-live-estado='pedido_aberto']").waitFor({ timeout: 90_000 });
  const [p] = await pedidosDe(assinante.id);
  check("o relatório também pede, e a linha é opcional", p?.status === "na_fila" && String(p.dota_match_id) === id && p.nota === null && (await page.locator("[data-pedir-live]").count()) === 0);
  return p;
}

async function analisada(page, assinante, pedido, outroId) {
  const [p] = await pedidosDe(assinante.id);
  check("o admin marca analisada com o link do VOD", p?.id === pedido.id && p.status === "analisada" && p.vod_url === VOD && !!p.decidido_em);
  await page.goto(`${BASE}/minhas-partidas`);
  await page.locator("[data-live-ultimo='analisada']").waitFor({ timeout: 120_000 });
  const estado = await page.locator("[data-live-estado]").innerText();
  check(
    "quem pediu vê \"analisada em dd/mm\" com o link do VOD e quando vem a próxima",
    /\d{2}\/\d{2}/.test(estado) && (await page.locator("[data-live-vod]").getAttribute("href")) === VOD && (await page.locator("[data-live-estado='periodo_usado']").count()) === 1 &&
      (await page.locator("[data-pedir-live]").count()) === 0 && (await page.locator(`[data-partida='${pedido.dota_match_id}'] [data-live-marca='analisada']`).count()) === 1
  );
  const { data } = await db.rpc("analise_live_pedir", { p_user_id: assinante.id, p_dota_match_id: Number(outroId), p_nota: null, p_rank_tier: null, p_is_test: true });
  check("o segundo pedido no período é recusado pelo banco", data?.resultado === "periodo_usado" && (await pedidosDe(assinante.id)).length === 2);
}

async function pedidoAbertoBloqueia(assinante, outroId) {
  const { data } = await db.rpc("analise_live_pedir", { p_user_id: assinante.id, p_dota_match_id: Number(outroId), p_nota: null, p_rank_tier: null, p_is_test: true });
  check("com um pedido na fila, o banco recusa o segundo", data?.resultado === "pedido_aberto" && (await pedidosDe(assinante.id)).length === 1);
}

async function semBotaoPelasBeiradas(browser, outro, id) {
  const page = await (await buyerContext(browser, outro, { desktop: true })).newPage();
  await page.goto(`${BASE}/minhas-partidas`);
  await page.locator("[data-explicacao='sem_assinatura']").waitFor({ timeout: 180_000 });
  const beneficios = await page.locator("[data-beneficio]").allInnerTexts();
  check("quem não assina vê a frase do benefício e nenhum botão de pedir", beneficios.some((b) => /live do PPA/.test(b)) && (await page.locator("[data-pedir-live], [data-live-estado]").count()) === 0);
  await page.goto(`${BASE}/minhas-partidas/${id}`);
  await page.locator("[data-explicacao]").waitFor({ timeout: 120_000 });
  check("nem no relatório de outra pessoa", (await page.locator("[data-pedir-live], [data-live-estado]").count()) === 0);
  const { data } = await db.rpc("analise_live_pedir", { p_user_id: outro.id, p_dota_match_id: Number(id), p_nota: null, p_rank_tier: null, p_is_test: true });
  check("e o banco recusa o pedido de quem não assina", data?.resultado === "sem_battlepass" && (await pedidosDe(outro.id)).length === 0);
  const visitante = await (await buyerContext(browser, null, { desktop: true })).newPage();
  await visitante.goto(`${BASE}/minhas-partidas`);
  await visitante.locator("[data-explicacao='visitante']").waitFor({ timeout: 120_000 });
  check("o visitante também não vê o botão", (await visitante.locator("[data-pedir-live]").count()) === 0);
}

async function navegadorNaoMuda(assinante, pedido, outroId) {
  const nav = await navegadorDe(assinante);
  const lidos = await nav.from("analise_live_pedidos").select("id, user_id");
  check("pelo navegador, a pessoa lê só os próprios pedidos", !lidos.error && lidos.data.length === 2 && lidos.data.every((r) => r.user_id === assinante.id));
  const muda = await nav.from("analise_live_pedidos").update({ status: "na_fila", decidido_em: null, vod_url: null }).eq("id", pedido.id).select("id");
  const pede = await nav.rpc("analise_live_pedir", { p_user_id: assinante.id, p_dota_match_id: Number(outroId), p_nota: null, p_rank_tier: null, p_is_test: true });
  const decide = await nav.rpc("analise_live_decidir", { p_id: pedido.id, p_status: "recusada", p_vod_url: null, p_motivo: "pelo navegador", p_admin_id: assinante.id });
  const [p] = await pedidosDe(assinante.id);
  check(
    "pelo navegador ninguém muda estado nem chama as funções do pedido",
    (!!muda.error || (muda.data ?? []).length === 0) && !!pede.error && !!decide.error && p?.status === "analisada" && (await pedidosDe(assinante.id)).length === 2,
    [muda.error?.code, pede.error?.code, decide.error?.code].join(", ")
  );
}

async function run() {
  mkdirSync(CAPTURAS, { recursive: true });
  const server = await startServer();
  const state = { users: [] };
  let browser = null;
  try {
    await setFlag(true);
    const assinante = await createTestBuyer(`e2e.live.${RUN}@formuladota.com.br`, `Analise Live ${RUN}`);
    state.users.push(assinante.id);
    await vincularConta(assinante.id, CONTA);
    await assinar(assinante.id);
    const outro = await createTestBuyer(`e2e.live.b.${RUN}@formuladota.com.br`, `Live Sem Passe ${RUN}`);
    state.users.push(outro.id);
    const admin = await createTestBuyer(`e2e.live.admin.${RUN}@formuladota.com.br`, `Admin Live ${RUN}`);
    state.users.push(admin.id);
    await db.from("profiles").update({ is_admin: true }).eq("id", admin.id);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await (await buyerContext(browser, assinante, { desktop: true })).newPage();
    const adminPage = await (await buyerContext(browser, admin, { desktop: true })).newPage();
    const [id1, id2, id3 = id1] = await importar(page);
    await capturar(browser, assinante, "/minhas-partidas", "live-disponivel", CAPTURAS, "[data-live-estado]");
    await capturarDialogo(browser, assinante, id1, CAPTURAS);
    const pedido1 = await pedirPelaLista(page, assinante, id1);
    await pedidoAbertoBloqueia(assinante, id2);
    await capturar(browser, assinante, "/minhas-partidas", "live-na-fila", CAPTURAS, "[data-live-estado]");
    await filaDoAdmin(adminPage, pedido1);
    await capturar(browser, admin, "/admin/loja/analises", "admin-na-fila", CAPTURAS, "[data-analises-live]");
    await recusar(adminPage, page, assinante, pedido1);
    const pedido2 = await pedirPeloRelatorio(page, assinante, id2);
    await adminPage.goto(`${BASE}/admin/loja/analises`);
    await decidir(adminPage, pedido2, "analisada", VOD);
    await analisada(page, assinante, pedido2, id3);
    for (const [user, rota, nome, marca] of [
      [admin, "/admin/loja/analises", "admin-decididas", "[data-lista='decididas']"],
      [assinante, "/minhas-partidas", "live-analisada", "[data-live-vod]"],
      [admin, "/admin/loja/fila", "mesa-com-link", "[data-analises-link]"],
      [outro, "/minhas-partidas", "explicacao-beneficio", "[data-beneficio]"],
    ]) {
      await capturar(browser, user, rota, nome, CAPTURAS, marca);
    }
    await semBotaoPelasBeiradas(browser, outro, id2);
    await navegadorNaoMuda(assinante, pedido2, id3);
  } finally {
    await browser?.close().catch(() => undefined);
    const sobra = await limparTeste(state.users).catch((err) => console.error("limpeza falhou:", err.message));
    console.log(`limpeza: usuários de teste apagados, ${sobra?.orfas ?? "?"} ranked sem dono removidas, ${sobra?.pedidos ?? "?"} pedidos sobrando`);
    if (sobra && sobra.pedidos !== 0) process.exitCode = 1;
    stopServer(server);
  }
}

run()
  .then(() => {
    if (process.exitCode) throw new Error("sobrou pedido de teste no banco");
    console.log(`\nAnálise na live: ${results.length} de ${results.length} verificações passaram. Capturas em ${CAPTURAS}`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\nE2E DA ANÁLISE NA LIVE FALHOU: ${err.message}`);
    process.exit(1);
  });
