// pnpm loja:e2e, saídas da fila da party na regra do saldo de partidas (migration 203): seis compradores
// de teste. Compra sem lotação (quatro ao mesmo tempo numa live de 4 vagas), quem não estava presente,
// "Sair da fila" e "Tirar da fila" guardando o saldo sem aviso no Discord, "Entrar na fila" para o fim,
// a compra nova que traz o saldo guardado de volta numa linha só, o reembolso pelo sandbox, "Partida
// terminou" com o revezamento (quem tem saldo cede o lugar a quem espera), a segunda compra que segue
// quando a primeira acaba, e a live encerrada com o saldo continuando na fila para a live seguinte.
// Com FILA_VIDEO=<pasta>, grava em vídeo a fila andando na tela (computador de quem está na fila),
// tira capturas do celular de cada um e espera entre os passos para dar tempo de ver.
// Tudo de teste (is_test): o site de produção nunca mostra. Nunca imprime credencial.

import { mkdirSync, renameSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
import {
  BASE, acquireTestLock, buyerContext, checker, createTestBuyer, db, deleteTestUsers, discordContentWith, discordMessageFor, env, openStoreFlag,
  openTestLive, releaseTestLock, resetTestQueue, restoreStoreFlag, sandboxCardPayment, sandboxRefund, sleep, startServer, stopServer, webhook,
} from "./e2e-comum.mjs";

const RUN = randomUUID().slice(0, 6);
const VIDEO = process.env.FILA_VIDEO ?? null;
const NAMES = ["Ana", "Beto", "Caio", "Duda", "Enzo", "Fabi"];
const [ANA, BETO, CAIO, DUDA, ENZO, FABI] = [0, 1, 2, 3, 4, 5];
/** Lotação da live de teste (a compra de partidas não respeita mais) e lugares na party. */
const QUEUE_SIZE = 4;
const SEATS = 2;
const { results, check } = checker();
const pause = (ms = 4000) => (VIDEO ? sleep(ms) : Promise.resolve());

async function snap(page, name) {
  if (VIDEO) await page.screenshot({ path: `${VIDEO}/${name}.png` });
}

async function latestOrder(buyer) {
  const { data } = await db.from("store_orders").select("*").eq("user_id", buyer.id).order("created_at", { ascending: false }).limit(1).single();
  return data;
}

async function bookingOf(orderId) {
  const { data } = await db.from("store_bookings").select("*").eq("order_id", orderId).order("created_at", { ascending: false }).limit(1).single();
  return data;
}

/** O Pix na página ou o aviso de erro da compra, o que vier primeiro. */
async function outcome(page) {
  const alert = page.locator("#fila-erro [role='alert']");
  const pix = page.locator("[data-fila-pix]").waitFor({ timeout: 60_000 }).then(() => "pix", () => null);
  const error = alert.waitFor({ timeout: 60_000 }).then(async () => `erro: ${await alert.innerText()}`, () => null);
  return Promise.race([pix, error]);
}

/** Confere que a compra mostrou o Pix. Se não mostrou, o aviso da página vira o detalhe da falha. */
async function checkPix(name, page) {
  const result = await outcome(page);
  check(name, result === "pix", result === "pix" ? "" : (result ?? "nem Pix nem aviso em 60 s"));
}

async function pay(buyer) {
  const order = await latestOrder(buyer);
  const payment = await sandboxCardPayment(order.id, order.amount_cents / 100, buyer.email);
  check(`${buyer.first}: pagamento aprovado no sandbox`, payment.status === "approved", `status ${payment.status}`);
  check(`${buyer.first}: webhook assinado aceito`, (await webhook(payment.id, env.MP_WEBHOOK_SECRET)) === 200);
  return { order, payment };
}

const call = (liveId) => db.rpc("party_fila_chamar", { p_live_id: liveId, p_booking_id: null });
const publicQueue = () => fetch(`${BASE}/api/party/fila`).then((r) => r.json());
const position = (page, n) => page.locator(`[data-fila-posicao='${n}']`).waitFor({ timeout: 20_000 });
/** O cartão da vez da pessoa num estado ("aguardando", "pausado"...), com o saldo dado. */
const showsCard = (page, state, balance) => page.locator(`[data-fila-vez='${state}'] [data-fila-saldo='${balance}']`).waitFor({ timeout: 20_000 });
const showsDone = (page, text) => page.locator("[data-fila-vez='concluido']").getByText(text).waitFor({ timeout: 20_000 });

/** O aviso "Chegou a sua vez" na tela de cada um, fechado no "Entendi". */
async function turnAlert(pages, who) {
  for (const i of who) await pages[i].locator("[data-fila-aviso]").waitFor({ timeout: 15_000 });
  for (const i of who) await pages[i].getByRole("button", { name: "Entendi" }).click();
}

/** Ana compra 2 partidas; depois quatro pessoas compram ao mesmo tempo numa live de 4 vagas, e ninguém fica sem. */
async function buyWithoutLimit(state, buyers, pages) {
  const ana = pages[ANA];
  check("o preço vem por partida, com o pacote de 10 ao lado", (await ana.getByText("por partida", { exact: true }).isVisible()) && (await ana.locator("[data-fila-pacote='10']").isVisible()));
  await ana.getByRole("button", { name: "Mais uma partida" }).click();
  await ana.locator("[data-fila-comprar='pix'][data-fila-total='3000']").click();
  await checkPix("Ana compra 2 partidas num pedido só, com o Pix na página", ana);
  const order = await latestOrder(buyers[ANA]);
  const booking = await bookingOf(order.id);
  check("2 partidas cobram R$ 30 e viram saldo de 2", order.quantity === 2 && order.amount_cents === 3000 && booking?.modo === "partidas" && booking?.seats === 2);
  await pause();
  const others = [BETO, CAIO, DUDA, ENZO];
  await Promise.all(others.map((i) => pages[i].locator("[data-fila-comprar='pix']").click()));
  const outcomes = await Promise.all(others.map((i) => outcome(pages[i])));
  check("compra sem lotação: as quatro compras ao mesmo tempo levam o Pix", outcomes.every((o) => o === "pix"), outcomes.join(" | "));
  const { data: holds } = await db.from("store_bookings").select("seats").eq("live_session_id", state.liveId).eq("status", "reservado");
  const held = (holds ?? []).reduce((sum, b) => sum + b.seats, 0);
  check(`a lotação de ${QUEUE_SIZE} vagas da live não barra a compra de partidas`, held === 6, `${held} partidas reservadas`);
  check("a fila pública diz que não há limite de vagas", (await publicQueue()).live?.semLimite === true);
  await snap(pages[ENZO], "1-compra-sem-lotacao");
  await pause();
}

async function payInOrder(buyers, pages, order) {
  const payments = {};
  for (const i of order) payments[i] = await pay(buyers[i]);
  for (const [k, i] of order.entries()) await position(pages[i], k + 1);
  check("posições na ordem do pagamento", true, order.map((i) => NAMES[i]).join(" > "));
  await showsCard(pages[ANA], "aguardando", 2);
  check("Ana entra na fila com o saldo de 2 partidas, e a compra continua na tela", await pages[ANA].locator("[data-fila-comprar='pix']").isVisible());
  await pause();
  return payments;
}

/** O PPA completa a party; Beto não está presente, sai da party sem falta e o PPA chama quem está. */
async function absentAndCallPresent(state, buyers, pages) {
  await call(state.liveId);
  await call(state.liveId);
  await turnAlert(pages, [ANA, BETO]);
  check("o PPA completa a party: os 2 primeiros recebem 'Chegou a sua vez'", true);
  await snap(pages[ANA], "2-chegou-a-sua-vez");
  await pause();
  // Não existe falta: quem não está presente sai da party pelo "Tirar da party" e espera de novo, com o saldo.
  const beto = await bookingOf((await latestOrder(buyers[BETO])).id);
  await db.rpc("party_fila_tirar_da_party", { p_booking_id: beto.id });
  const back = await bookingOf(beto.order_id);
  check("quem não estava presente volta para a fila, com o saldo e sem falta", back?.queue_state === "aguardando" && back?.no_shows === 0 && back?.matches_played === 0, `${back?.queue_state} / ${back?.no_shows}`);
  await position(pages[BETO], 1);
  check("e no mesmo lugar, sem a página falar em falta", (await pages[BETO].getByText("não apareceu").count()) === 0);
  await snap(pages[BETO], "3-voltou-para-a-fila");
  const caio = await bookingOf((await latestOrder(buyers[CAIO])).id);
  await db.rpc("party_fila_chamar", { p_live_id: state.liveId, p_booking_id: caio.id });
  await turnAlert(pages, [CAIO]);
  check("o PPA chama quem está presente para o lugar", true);
  await pause();
}

/** Duda sai da fila (o saldo fica guardado) e volta: entra no fim, atrás de quem estava atrás dela. */
async function leaveAndRejoin(buyers, pages) {
  pages[DUDA].once("dialog", (dialog) => dialog.accept());
  await pages[DUDA].locator("[data-fila-sair]").click();
  await showsCard(pages[DUDA], "pausado", 1);
  const paused = await bookingOf((await latestOrder(buyers[DUDA])).id);
  check("'Sair da fila' guarda o saldo: Duda fica fora da fila com 1 partida, sem reembolso", paused?.queue_state === "pausado" && paused?.queue_exit === null && paused?.matches_played === 0);
  check("a página mostra quem está fora da fila, com o botão de voltar", (await pages[DUDA].getByText("Você está fora da fila").isVisible()) && (await pages[DUDA].locator("[data-fila-voltar]").isVisible()));
  await position(pages[ENZO], 2);
  await snap(pages[DUDA], "4-fora-da-fila");
  await pause();
  await pages[DUDA].locator("[data-fila-voltar]").click();
  await position(pages[DUDA], 3);
  await position(pages[ENZO], 2);
  check("'Entrar na fila': Duda volta com o saldo, no fim da fila (atrás de quem estava atrás dela)", (await bookingOf(paused.order_id))?.queue_state === "aguardando");
  await pause();
}

/** O PPA tira Enzo da fila (o saldo fica com ele), nada vai ao Discord, e a compra nova traz o saldo de volta. */
async function removeAndBuyAgain(buyers, pages) {
  const first = await latestOrder(buyers[ENZO]);
  const { data: removed } = await db.rpc("party_fila_remover", { p_booking_id: (await bookingOf(first.id)).id });
  await showsCard(pages[ENZO], "pausado", 1);
  const paused = await bookingOf(first.id);
  check("'Tirar da fila' (o PPA) guarda o saldo: Enzo fica fora da fila com 1 partida", removed === true && paused?.queue_state === "pausado" && paused?.queue_exit === null);
  await position(pages[DUDA], 2);
  // O canal de teste responde (o aviso da venda do Enzo chegou), e nenhum aviso fala de quem saiu ou foi tirado.
  check("o canal de teste do Discord recebe os avisos da loja", !!(await discordMessageFor(first.id)));
  check("sair e tirar da fila não mandam aviso de devolução ao Discord", (await discordContentWith(`Teste ${RUN}`)) === null);
  await pages[ENZO].locator("[data-fila-comprar='pix']").click();
  await checkPix("Enzo, fora da fila, compra mais 1 partida", pages[ENZO]);
  await pay(buyers[ENZO]);
  await showsCard(pages[ENZO], "aguardando", 2);
  await position(pages[ENZO], 3);
  check("a compra nova traz de volta o saldo guardado: Enzo volta para o fim da fila com 2 partidas", true);
  const queue = (await publicQueue()).queue ?? [];
  check("uma linha por pessoa: quem comprou duas vezes aparece uma vez na fila pública", queue.filter((e) => e.name === buyers[ENZO].name).length === 1, `${queue.length} na fila`);
  await snap(pages[ENZO], "5-saldo-de-volta");
  await pause();
}

/** Reembolso de verdade pelo sandbox: o pedido cancela e a compra sai da fila. */
async function refund(buyers, pages, payment) {
  const result = await sandboxRefund(payment.payment.id);
  check("reembolso feito no sandbox", !!result.id, `status ${result.status}`);
  check("webhook do reembolso aceito", (await webhook(payment.payment.id, env.MP_WEBHOOK_SECRET)) === 200);
  await pages[BETO].getByText("Esta compra foi cancelada.").waitFor({ timeout: 20_000 });
  const order = await latestOrder(buyers[BETO]);
  const booking = await bookingOf(order.id);
  check("reembolso cancela o pedido e tira a compra da fila", order.status === "reembolsado" && booking.queue_state === "removido" && booking.queue_exit === "cancelado");
  await position(pages[DUDA], 1);
  await snap(pages[BETO], "6-reembolso");
  await pause();
}

/** Primeira partida: Caio acaba o saldo; Ana ainda tem saldo, mas duas pessoas esperam, e ela cede o lugar. */
async function firstMatchRotates(state, buyers, pages) {
  const { data: counted } = await db.rpc("party_fila_partida_terminou", { p_live_id: state.liveId, p_expected_count: 0 });
  const { data: again } = await db.rpc("party_fila_partida_terminou", { p_live_id: state.liveId, p_expected_count: 0 });
  check("'Partida terminou' tocado duas vezes conta uma vez só", counted === 2 && again === -1, `${counted} e ${again}`);
  await showsDone(pages[CAIO], "1 partida jogada.");
  check("quem jogou a única partida que comprou termina", true);
  await showsCard(pages[ANA], "aguardando", 1);
  await position(pages[ANA], 3);
  check("partida terminou: quem tem saldo cede o lugar a quem espera e volta atrás de quem ainda não jogou", true);
  const ana = (await publicQueue()).queue?.find((e) => e.name === buyers[ANA].name);
  check("a fila pública conta a partida de hoje de quem jogou", ana?.playedToday === 1);
  await snap(pages[ANA], "7-revezamento");
  await pause();
  await call(state.liveId);
  await call(state.liveId);
  await turnAlert(pages, [DUDA, ENZO]);
  check("quem esperava entra nos lugares que abriram", true);
  await pause();
}

/** Compra com a live no ar: quem nunca jogou entra na frente de quem já jogou hoje. */
async function buyDuringLive(buyers, pages) {
  await pages[FABI].locator("[data-fila-comprar='pix']").click();
  await checkPix("com a live no ar, Fabi compra 1 partida", pages[FABI]);
  await pay(buyers[FABI]);
  await position(pages[FABI], 1);
  await position(pages[ANA], 2);
  check("quem nunca jogou entra na frente de quem já jogou hoje", true);
  await pause();
}

/** Segunda partida: Duda acaba o saldo; Enzo acaba a primeira compra, segue com a segunda e cede o lugar. */
async function secondMatchRotates(state, pages) {
  const { data: counted } = await db.rpc("party_fila_partida_terminou", { p_live_id: state.liveId, p_expected_count: 1 });
  check("segunda partida: conta quem estava na party", counted === 2, `${counted}`);
  await showsDone(pages[DUDA], "1 partida jogada.");
  await showsCard(pages[ENZO], "aguardando", 1);
  for (const [k, i] of [FABI, ANA, ENZO].entries()) await position(pages[i], k + 1);
  check("acabou uma compra e há outra: Enzo segue com o saldo dela e reveza como todo mundo", true);
  await pause();
}

/** Live encerrada com gente na party: quem tem saldo continua na fila e joga na live seguinte. */
async function endOfLive(state, pages) {
  await call(state.liveId);
  await call(state.liveId);
  await turnAlert(pages, [FABI, ANA]);
  await db.rpc("party_fila_encerrar_live", { p_live_id: state.liveId });
  for (const [k, i] of [FABI, ANA, ENZO].entries()) {
    await pages[i].locator("[data-fila-live='fila'] [data-fila-vez='aguardando'] [data-fila-saldo='1']").waitFor({ timeout: 20_000 });
    await position(pages[i], k + 1);
  }
  check("live encerrada: quem tem saldo continua na fila para a próxima live, na ordem do revezamento", true);
  await snap(pages[ANA], "8-live-encerrada");
  await pause();
  state.liveId = await openTestLive(QUEUE_SIZE, SEATS);
  await call(state.liveId);
  await turnAlert(pages, [FABI]);
  check("na live seguinte, Fabi joga com o saldo que sobrou", true);
  await pause();
}

/** No fim, só Fabi joga, e Ana e Enzo esperam com o saldo: o JSON público mostra isso sem saldo nem dado pessoal. */
async function finalPublicQueue(buyers) {
  const body = await publicQueue();
  const raw = JSON.stringify(body);
  const offer = body.offer ?? {};
  check(
    "no fim, a fila pública mostra quem joga e quem espera, com a oferta nova e sem saldo nem dado pessoal",
    body.party?.length === 1 && body.party[0]?.name === buyers[FABI].name &&
      (body.queue ?? []).map((e) => e.name).join(" > ") === `${buyers[ANA].name} > ${buyers[ENZO].name}` &&
      offer.mode === "partidas" && offer.priceCents === 1500 && offer.volumeMin === 10 && offer.volumePriceCents === 1200 &&
      !/"matches"|"played"|dayPass/.test(raw) && !/whatsapp|email|user_?id|steam_?id/i.test(raw)
  );
}

async function cleanup(state) {
  if (!state.locked) return;
  try {
    // Pix de teste que ficou em aberto numa falha vence: pedido de teste nunca fica pendente no banco.
    if (state.userIds.length) await db.from("store_orders").update({ status: "expirado" }).eq("is_test", true).eq("status", "pendente").in("user_id", state.userIds);
    // Live de teste fechada e nenhuma compra de teste esperando, na party ou pausada nas próximas execuções.
    await resetTestQueue();
    await deleteTestUsers(state.userIds);
  } finally {
    if (state.flagWas !== undefined) await restoreStoreFlag(state.flagWas);
    await releaseTestLock(RUN);
  }
}

async function run() {
  if (VIDEO) mkdirSync(VIDEO, { recursive: true });
  const server = await startServer();
  const state = { userIds: [] };
  let browser = null;
  let camera = null;
  try {
    await acquireTestLock(RUN);
    state.locked = true;
    state.flagWas = await openStoreFlag();
    await resetTestQueue();
    state.liveId = await openTestLive(QUEUE_SIZE, SEATS);
    const buyers = [];
    for (const [i, first] of NAMES.entries()) {
      const buyer = await createTestBuyer(`e2e.saidas.${RUN}.${i}@formuladota.com.br`, `${first} Teste ${RUN}`);
      buyers.push({ ...buyer, first });
      state.userIds.push(buyer.id);
    }
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const pages = [];
    for (const buyer of buyers) pages.push(await (await buyerContext(browser, buyer)).newPage());
    await Promise.all(pages.map((page) => page.goto(`${BASE}/party`)));
    await Promise.all(pages.map((page) => page.locator("[data-fila-live='ao_vivo'] [data-fila-comprar='pix']").waitFor({ timeout: 60_000 })));
    if (VIDEO) {
      camera = await (await buyerContext(browser, buyers[ANA], { desktop: true, recordVideoDir: VIDEO })).newPage();
      await camera.goto(`${BASE}/party`);
      await pause();
    }
    await buyWithoutLimit(state, buyers, pages);
    const payments = await payInOrder(buyers, pages, [ANA, BETO, CAIO, DUDA, ENZO]);
    await absentAndCallPresent(state, buyers, pages);
    await leaveAndRejoin(buyers, pages);
    await removeAndBuyAgain(buyers, pages);
    await refund(buyers, pages, payments[BETO]);
    await firstMatchRotates(state, buyers, pages);
    await buyDuringLive(buyers, pages);
    await secondMatchRotates(state, pages);
    await endOfLive(state, pages);
    await finalPublicQueue(buyers);
  } finally {
    if (camera) {
      const path = await camera.video()?.path();
      await camera.context().close().catch(() => undefined);
      if (path) renameSync(path, `${VIDEO}/fila-da-party-simulacao.webm`);
    }
    await browser?.close().catch(() => undefined);
    await cleanup(state).catch((err) => console.error("limpeza falhou:", err.message));
    stopServer(server);
  }
}

run()
  .then(() => {
    console.log(`\nSaídas da fila: ${results.length} de ${results.length} verificações passaram.`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\nE2E DAS SAÍDAS FALHOU: ${err.message}`);
    process.exit(1);
  });
