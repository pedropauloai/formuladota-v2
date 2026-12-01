// pnpm loja:e2e, parte da fila da party na regra do saldo de partidas (migration 203): compra de 2
// partidas fora da live, na fila aberta, até a posição com o saldo; o pacote de 10 por R$ 120; a live
// abre com quem comprou fora; a chamada do PPA e o aviso "Chegou a sua vez" na tela em tempo real; a
// partida desconta 1 do saldo e, sem ninguém esperando, a pessoa segue na party; no fim da live o saldo
// continua na fila, que é eterna: sem "Sair da fila", a pessoa segue nela, no mesmo lugar (migration 205).
// A compra durante a live fica no e2e-fila-saidas. Spec: docs/loja/fila-da-party.md (decisões 27 e 29).
// Tudo de teste: live is_test (o site de produção nunca mostra), pedido is_test no sandbox do
// Mercado Pago, aviso [TESTE] no Discord e dois usuários de teste criados e apagados no fim.
// Sai com código diferente de zero se qualquer verificação falhar. Nunca imprime credencial.

import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
import {
  BASE, acquireTestLock, buyerContext, checker, createTestBuyer, db, deleteTestUsers, discordMessageFor, env, openStoreFlag,
  openTestLive as openLive, orderRow, releaseTestLock, resetTestQueue, restoreStoreFlag, sandboxCardPayment, startServer, stopServer, waitFor, webhook,
} from "./e2e-comum.mjs";

const RUN = randomUUID().slice(0, 8);
const EMAIL = `e2e.fila.${RUN}@formuladota.com.br`;
const NAME = `Fila E2E ${RUN}`;
/** Quem espera junto (cortesia do PPA): a party tem dois lugares e a fila tem ordem para o "fim". */
const OTHER_NAME = `Reserva E2E ${RUN}`;
const PRICE_CENTS = 1500;
const PACK = { count: 10, cents: 12000 };
/** Quantidade que a vitrine da loja manda para a fila: passa do pacote, então sai a R$ 12 cada. */
const SHOWCASE_QTY = 12;
/** ID de partida de teste: o extrato de quem comprou leva o link da partida jogada. */
const MATCH_ID = 9_000_000_000 + Math.floor(Math.random() * 100_000_000);
const PARTY_KEYS = "avatarUrl,battlepass,id,lastPurchaseAt,lastPurchaseMatches,name,playedToday";
const QUEUE_KEYS = "avatarUrl,battlepass,id,lastPurchaseAt,lastPurchaseMatches,matchesUntilTurn,name,playedToday,position";
const { results, check } = checker();

const keysOf = (entry) => Object.keys(entry).sort().join(",");
const publicQueue = () => fetch(`${BASE}/api/party/fila`).then((r) => r.json());

/** O JSON público leva nome, foto, selo, partidas de hoje e a última compra (decisão 32): o saldo comprado não sai do servidor. */
function noBalance(body) {
  const shapes = (body.party ?? []).every((e) => keysOf(e) === PARTY_KEYS) && (body.queue ?? []).every((e) => keysOf(e) === QUEUE_KEYS);
  return shapes && !/"matches"|"played"|dayPass/.test(JSON.stringify(body));
}

/** Fila de teste limpa e sem live no ar: a fila aberta de teste com party de 2 lugares (6 vagas antigas, que a compra não ocupa). */
async function prepareOpenQueue() {
  await resetTestQueue();
  const { data, error } = await db
    .from("store_live_sessions")
    .update({ party_seats: 6, seats_per_match: 2 })
    .eq("is_test", true)
    .eq("status", "fila")
    .select("id")
    .single();
  if (error || !data) throw new Error(`preparar a fila aberta de teste: ${error?.message}`);
  return data.id;
}

/** O PPA abre a live depois da venda fora dela: a live herda os lugares da party da fila aberta. */
async function openLiveAfterOfflineSale(page) {
  const liveId = await openLive(null, null);
  const { data: live } = await db.from("store_live_sessions").select("status, seats_per_match").eq("id", liveId).single();
  check("a live abre com os lugares da party da fila aberta", live?.status === "ao_vivo" && live?.seats_per_match === 2, `${live?.seats_per_match} lugares`);
  await page.locator("[data-fila-live='ao_vivo']").waitFor({ timeout: 20_000 });
  check("a página passa sozinha para a live no ar", true);
  return liveId;
}

async function cleanup(state) {
  if (!state.locked) return;
  try {
    // O Pix do pacote fica em aberto de propósito: vence aqui, e pedido de teste nunca fica pendente no banco.
    if (state.userIds.length) await db.from("store_orders").update({ status: "expirado" }).eq("is_test", true).eq("status", "pendente").in("user_id", state.userIds);
    // Live de teste fechada e nenhuma compra de teste esperando, na party ou pausada nas próximas execuções.
    await resetTestQueue();
    await deleteTestUsers(state.userIds);
  } finally {
    if (state.flagWas !== undefined) await restoreStoreFlag(state.flagWas);
    await releaseTestLock(RUN);
  }
}

async function buyTwoMatches(page, buyer, campaign, queueId) {
  await page.goto(`${BASE}/fila?utm_source=live&utm_medium=qr&utm_campaign=${campaign}`);
  await page.locator("[data-fila-live='fila'] [data-fila-comprar='pix']").waitFor({ timeout: 60_000 });
  check("sem live no ar, a página vende partidas na fila aberta", true);
  check(
    "o pacote de 10 vem escolhido e em destaque, com a partida avulsa logo abaixo",
    (await page.locator(`[data-fila-pacote='${PACK.count}'][aria-checked='true']`).isVisible()) && (await page.locator("[data-fila-opcao='1']").isVisible())
  );
  await page.locator("[data-fila-opcao='1']").click();
  await page.getByRole("button", { name: "Mais uma partida" }).click();
  const buy = page.locator("[data-fila-comprar='pix'][data-fila-total='3000']");
  await buy.waitFor({ timeout: 10_000 });
  check("a avulsa e mais uma partida somam no total: 2 partidas por R$ 30", await page.locator("[data-fila-resumo='2']").isVisible());
  check("o cartão é um botão do mesmo tamanho do Pix", await page.locator("[data-fila-comprar='cartao'][data-fila-total='3000']").isVisible());
  await buy.click();
  await page.locator("[data-fila-pix]").waitFor({ timeout: 60_000 });
  check("Pix na própria página depois de um toque", await page.getByText("Copiar código Pix").isVisible());
  const { data: order } = await db.from("store_orders").select("*").eq("user_id", buyer.id).single();
  check("pedido pendente com o Pix do Mercado Pago e sem WhatsApp", order?.status === "pendente" && !!order.mp_payment_id && order.is_test && order.buyer_whatsapp === null);
  check("pedido com o ID do Dota da Steam vinculada", order?.details?.dota_id === buyer.dotaId);
  check("pedido herdou a origem do QR da live", order?.utm_source === "live" && order?.utm_campaign === campaign);
  check("o pedido grava 2 partidas e R$ 30", order?.quantity === 2 && order?.amount_cents === 2 * PRICE_CENTS, `${order?.quantity} / ${order?.amount_cents}`);
  const { data: hold } = await db.from("store_bookings").select("id, status, modo, seats, live_session_id, queue_state, hold_until").eq("order_id", order.id).single();
  check("a reserva nasce como saldo de 2 partidas", hold?.modo === "partidas" && hold?.seats === 2);
  check("reserva na fila aberta, fora da fila até pagar", hold?.status === "reservado" && hold.live_session_id === queueId && hold.queue_state === null && !!hold.hold_until);
  const holdMinutes = (Date.parse(hold.hold_until) - Date.parse(order.created_at)) / 60_000;
  check("Pix abandonado segura a reserva só por 10 minutos", holdMinutes > 9 && holdMinutes < 11, `${holdMinutes.toFixed(1)} min`);
  return { order, bookingId: hold.id };
}

async function payAndQueue(page, order) {
  const payment = await sandboxCardPayment(order.id, order.amount_cents / 100, EMAIL);
  check("pagamento de teste com cartão aprovado no sandbox", payment.status === "approved", `status ${payment.status}`);
  check("webhook assinado aceito", (await webhook(payment.id, env.MP_WEBHOOK_SECRET)) === 200);
  const started = Date.now();
  await page.locator("[data-fila-posicao='1']").waitFor({ timeout: 20_000 });
  check("posição na fila aparece sozinha depois do pagamento", true, `${Date.now() - started} ms`);
  const balance = (await page.locator("[data-fila-vez='aguardando'] [data-fila-saldo='2']").textContent())?.trim();
  check("a pessoa entra na fila com o saldo de 2 partidas na coluna do saldo", balance === "2 partidas", balance);
  check("a compra continua na tela: dá para comprar mais partidas", await page.locator("[data-fila-comprar='pix']").isVisible());
}

/** Um toque no selo "10 por R$ 120" escolhe as 10 partidas; devolve o botão de compra com o total do pacote. */
async function pickPack(page) {
  await page.locator(`[data-fila-pacote='${PACK.count}']`).click();
  const buy = page.locator(`[data-fila-comprar='pix'][data-fila-total='${PACK.cents}']`);
  await buy.waitFor({ timeout: 10_000 });
  return buy;
}

/** Outra pessoa entra na fila depois (cortesia do PPA, 2 partidas): a party fica com dois e a fila tem ordem. */
async function addSecondPlayer(other) {
  const { data, error } = await db.rpc("party_fila_adicionar_cortesia", { p_user_id: other.id, p_matches: 2, p_is_test: true });
  if (error || !data) throw new Error(`cortesia de teste: ${error?.message}`);
  return data;
}

async function checkPublicEndpoint(buyer) {
  const response = await fetch(`${BASE}/api/party/fila`);
  const body = await response.json();
  check(
    "endpoint público mostra a fila aberta, sem data de live, com a pessoa pelo nome público",
    body.live?.status === "fila" && body.live?.startsAt === null && body.queue?.[0]?.name === NAME && body.queue?.[0]?.position === 1 && body.queue?.[1]?.name === OTHER_NAME
  );
  const offer = body.offer ?? {};
  check(
    "endpoint público diz a oferta nova, para os overlays: R$ 15 a partida e, a partir de 10, R$ 12 cada",
    offer.priceCents === PRICE_CENTS && offer.volumeMin === PACK.count && offer.volumePriceCents === PACK.cents / PACK.count && offer.mode === "partidas",
    JSON.stringify(offer)
  );
  check("a compra não ocupa lotação: a fila pública não tem limite", body.live?.semLimite === true && body.live?.seatsOpen === body.live?.queueSize, `${body.live?.seatsOpen} de ${body.live?.queueSize}`);
  check("endpoint público sem o saldo de ninguém: só nome, foto, selo, partidas de hoje e a última compra", noBalance(body) && body.queue.length === 2);
  const [comprou, cortesia] = body.queue;
  check(
    "a última compra sai no JSON para o aviso no chat: 2 partidas de quem pagou, nada para a cortesia",
    comprou.lastPurchaseMatches === 2 && !!comprou.lastPurchaseAt && cortesia.lastPurchaseMatches === null && cortesia.lastPurchaseAt === null,
    `${comprou.lastPurchaseMatches} / ${cortesia.lastPurchaseMatches}`
  );
  const raw = JSON.stringify(body);
  check("endpoint público sem id de usuário, e-mail nem WhatsApp", !raw.includes(buyer.id) && !raw.includes(EMAIL) && !/whatsapp|email|user_?id|steam_?id/i.test(raw));
  check("endpoint público com CORS aberto para o overlay", response.headers.get("access-control-allow-origin") === "*");
}

async function turnInRealTime(page, liveId, ids, buyer) {
  const started = Date.now();
  const { data: called } = await db.rpc("party_fila_chamar", { p_live_id: liveId, p_booking_id: null });
  check("o PPA chama o próximo (a mesma função do painel): quem pagou primeiro", called === ids.booking);
  await page.locator("[data-fila-aviso]").waitFor({ timeout: 15_000 });
  check("aviso 'Chegou a sua vez' na tela em tempo real", true, `${Date.now() - started} ms`);
  const card = page.locator("[data-fila-vez='na_party']");
  check("cartão da vez com o ID do Dota e o saldo de 2 partidas", (await card.getByText(buyer.dotaId).isVisible()) && (await card.locator("[data-fila-saldo='2']").count()) === 1);
  await page.getByRole("button", { name: "Entendi" }).click();
  const { data: second } = await db.rpc("party_fila_chamar", { p_live_id: liveId, p_booking_id: null });
  check("o PPA completa a party com quem espera", second === ids.other);
  // A mesma função do botão "Partida terminou" do painel; ninguém espera, então os dois seguem na party.
  const { data: counted } = await db.rpc("party_fila_partida_terminou", { p_live_id: liveId, p_expected_count: 0, p_dota_match_id: MATCH_ID });
  const { data: after } = await db.from("store_bookings").select("queue_state, seats, matches_played").eq("id", ids.booking).single();
  check("partida terminou sem ninguém esperando: segue na party com 1 partida descontada", counted === 2 && after?.queue_state === "na_party" && after?.seats - after?.matches_played === 1, `${counted} contadas`);
  await card.locator("[data-fila-saldo='1']").waitFor({ timeout: 15_000 });
  check("o cartão da vez mostra o saldo de 1 partida", true);
  await page.locator("li", { hasText: NAME }).getByText("2ª partida hoje", { exact: true }).first().waitFor({ timeout: 15_000 });
  const body = await publicQueue();
  check("a party conta a partida de hoje na página e no JSON público, sem o saldo", body.party?.find((e) => e.name === NAME)?.playedToday === 1 && noBalance(body));
}

async function checkSaleNotice(order) {
  const notified = await waitFor(async () => (await orderRow(order.id))?.notified_at, 30_000);
  check("aviso de venda entregue", !!notified);
  const sale = await discordMessageFor(order.id);
  check("mensagem [TESTE] da compra no canal de teste do Discord, fora do canal de vendas", !!sale);
  const saleText = JSON.stringify(sale ?? {});
  check(
    "o aviso de venda diz as 2 partidas, na fila aberta e sem a data fixa",
    sale?.content?.includes("(2 partidas)") === true && saleText.includes("fila da party, para a próxima live") && !saleText.includes("01/01")
  );
}

async function checkShell(page) {
  await page.goto(`${BASE}/`);
  const { data: busca } = await db.from("feature_flags").select("enabled").eq("key", "fila_competitiva").single();
  const party = page.locator("[data-cta='jogar-com-o-ppa']");
  if (busca?.enabled) {
    // Busca de volta: o JOGAR DOTA abre o menu, e a party do PPA é uma modalidade dentro dele.
    const play = page.locator("[data-cta='jogar-dota']");
    await play.waitFor({ timeout: 30_000 });
    check("com a busca ligada, o botão da barra de baixo é o JOGAR DOTA", (await play.count()) === 1);
    await play.click();
    await page.locator("[data-modalidade='party']").click();
    await party.waitFor({ timeout: 15_000 });
    check("a party do PPA está no menu Jogar e leva para a fila", (await party.getAttribute("href"))?.endsWith("/fila") === true);
  } else {
    // Busca pausada: o botão principal da barra de baixo é o JOGAR COM O PPA, direto para a fila.
    await party.waitFor({ timeout: 30_000 });
    check(
      "com a busca pausada, o botão principal da barra de baixo é o JOGAR COM O PPA e leva para a fila",
      (await party.count()) === 1 && (await party.getAttribute("href"))?.endsWith("/fila") === true
    );
    check("o JOGAR DOTA não disputa o lugar com ele", (await page.locator("[data-cta='jogar-dota']").count()) === 0);
  }
  check("aba Fila com o ponto de ao vivo", (await page.locator("header a[href$='/fila'] [data-aba-ao-vivo]").count()) > 0);
  await checkLiga(page, busca?.enabled === true);
  // Sala de voz: a aba existe só com a flag sala_voz (sem a linha no banco, desligada).
  const { data: sala } = await db.from("feature_flags").select("enabled").eq("key", "sala_voz").maybeSingle();
  const abasSala = await page.locator("header a[href$='/sala']").count();
  check(sala?.enabled ? "com a sala de voz ligada, a barra leva à sala" : "sem a sala de voz, a barra não mostra a aba dela", sala?.enabled ? abasSala > 0 : abasSala === 0, `${abasSala} abas`);
  // A loja já tem a chamada da vaga na caixa de compra: o canto não repete o botão ali.
  await page.goto(`${BASE}/loja`);
  // No celular a aba fica escondida: basta a barra de cima existir.
  await page.locator("[data-aba-ao-vivo]").first().waitFor({ state: "attached", timeout: 30_000 });
  check("na loja, o canto não repete a chamada da vaga", (await page.locator("[data-cta='jogar-com-o-ppa']").count()) === 0);
}

/** A liga (Ranking, Times, Torneios) segue a flag fila_competitiva: sem ela, some da barra e o endereço leva à home. */
async function checkLiga(page, liga) {
  const abas = await page.locator("header a[href$='/ranking'], header a[href$='/times'], header a[href$='/torneios']").count();
  check(liga ? "com a liga ligada, a barra mostra as abas dela" : "sem a liga, a barra não mostra Ranking, Times nem Torneios", liga ? abas > 0 : abas === 0, `${abas} abas`);
  for (const path of ["/ranking", "/times", "/torneios", "/tournaments", "/equipos"]) {
    const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
    const destino = res.headers.get("location") ?? "";
    const ok = liga ? res.status === 200 : res.status === 307 && new URL(destino, BASE).pathname === "/";
    check(`${path} ${liga ? "abre com a liga ligada" : "leva à home com a liga desligada"}`, ok, `${res.status} ${destino}`);
  }
}

/** Fim da live: quem está na party com saldo volta para a fila, que vale para a próxima live. */
async function endOfLive(page, liveId, bookingId) {
  await page.goto(`${BASE}/fila`);
  await page.locator("[data-fila-vez='na_party']").waitFor({ timeout: 30_000 });
  await db.rpc("party_fila_encerrar_live", { p_live_id: liveId });
  await page.locator("[data-fila-live='fila'] [data-fila-vez='aguardando'] [data-fila-saldo='1']").waitFor({ timeout: 20_000 });
  // Empate no revezamento (os dois jogaram a mesma partida): fica na frente quem entrou antes na fila.
  await page.locator("[data-fila-posicao='1']").waitFor({ timeout: 15_000 });
  const { data: row } = await db.from("store_bookings").select("queue_state, seats, matches_played").eq("id", bookingId).single();
  check("fim da live: o saldo de 1 partida continua na fila, para a próxima live", row?.queue_state === "aguardando" && row.seats - row.matches_played === 1);
}

/** Fila eterna (migration 205): quem tem saldo não tem como sair da fila, e continua nela, no mesmo lugar. */
async function staysInQueue(page, bookingId) {
  await page.reload();
  await page.locator("[data-fila-vez='aguardando'] [data-fila-saldo='1']").waitFor({ timeout: 20_000 });
  check("fila eterna: a página não tem 'Sair da fila'", (await page.locator("[data-fila-sair], [data-fila-voltar]").count()) === 0);
  check("nem as regras falam em sair da fila", (await page.getByText("Precisa sair?").count()) === 0);
  const { data: row } = await db.from("store_bookings").select("queue_state, seats, matches_played").eq("id", bookingId).single();
  const body = await publicQueue();
  check(
    "com saldo, a pessoa continua na fila pública, em 1º",
    row?.queue_state === "aguardando" && row.seats - row.matches_played === 1 && body.queue?.[0]?.name === NAME && (await page.locator("[data-fila-posicao='1']").count()) === 1
  );
}

/** O extrato de quem comprou, aberto na coluna do saldo: a compra de 2 partidas e a partida jogada, com o link dela. */
async function checkStatement(page) {
  const lines = page.locator("[data-fila-extrato] [data-fila-extrato-linha]");
  await lines.first().waitFor({ timeout: 15_000 });
  check("a partida jogada leva o link para ver a partida", (await page.locator(`[data-fila-extrato-linha='jogou'] a[href$='/partida/historico/${MATCH_ID}']`).count()) === 1);
  const kinds = await lines.evaluateAll((items) => items.map((li) => li.getAttribute("data-fila-extrato-linha")).join(","));
  const bought = ((await page.locator("[data-fila-extrato-linha='compra']").textContent()) ?? "").replace(/\s+/g, " ");
  check("o extrato mostra a partida jogada e a compra de 2 partidas por R$ 30", kinds === "jogou,compra" && bought.includes("Compra de 2 partidas · R$ 30"), `${kinds} | ${bought.trim()}`);
}

async function checkStoreLinks(page) {
  const withQty = await fetch(`${BASE}/loja/vaga-na-party?qtd=${SHOWCASE_QTY}`, { redirect: "manual" });
  check("a quantidade escolhida na vitrine segue para a fila", (withQty.headers.get("location") ?? "").endsWith(`/fila?qtd=${SHOWCASE_QTY}`));
  await page.goto(`${BASE}/fila?qtd=${SHOWCASE_QTY}`);
  const buy = page.locator("[data-fila-comprar='pix']");
  await buy.waitFor({ timeout: 30_000 });
  const total = await buy.getAttribute("data-fila-total");
  check(
    `a fila abre com as ${SHOWCASE_QTY} partidas da vitrine, a R$ 12 cada a partir de 10`,
    total === String((SHOWCASE_QTY * PACK.cents) / PACK.count) && (await page.locator(`[data-fila-resumo='${SHOWCASE_QTY}']`).isVisible()),
    `${total} centavos`
  );
  const product = await fetch(`${BASE}/loja/vaga-na-party`, { redirect: "manual" });
  check("produto da vaga na loja leva para a fila", product.status >= 300 && product.status < 400 && (product.headers.get("location") ?? "").endsWith("/fila"), `${product.status}`);
}

/** O servidor cobra o pacote: o pedido de 10 por Pix grava R$ 120 (o Pix fica em aberto e a limpeza vence). */
async function packOrder(page, buyer) {
  await (await pickPack(page)).click();
  await page.locator("[data-fila-pix]").waitFor({ timeout: 60_000 });
  const { data: order } = await db.from("store_orders").select("status, amount_cents, quantity").eq("user_id", buyer.id).order("created_at", { ascending: false }).limit(1).single();
  check(
    "o servidor cobra R$ 120 por 10 partidas: o pedido pendente grava 12000 e 10",
    order?.status === "pendente" && order.amount_cents === PACK.cents && order.quantity === PACK.count,
    `${order?.amount_cents} / ${order?.quantity}`
  );
}

async function run() {
  const server = await startServer();
  const state = { userIds: [] };
  let browser = null;
  try {
    await acquireTestLock(RUN);
    state.locked = true;
    state.flagWas = await openStoreFlag();
    const queueId = await prepareOpenQueue();
    const buyer = await createTestBuyer(EMAIL, NAME);
    state.userIds.push(buyer.id);
    const other = await createTestBuyer(`e2e.fila.b.${RUN}@formuladota.com.br`, OTHER_NAME);
    state.userIds.push(other.id);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    // Celular: é de onde a pessoa compra, pelo QR da live ou vendo um vídeo.
    const page = await (await buyerContext(browser, buyer)).newPage();

    const { order, bookingId } = await buyTwoMatches(page, buyer, `e2e-fila-${RUN}`, queueId);
    await payAndQueue(page, order);
    await pickPack(page);
    check(
      "tocar no pacote escolhe 10 partidas por R$ 120 (R$ 12 cada)",
      (await page.locator(`[data-fila-pacote='${PACK.count}'][aria-checked='true']`).isVisible()) && (await page.locator(`[data-fila-resumo='${PACK.count}']`).isVisible())
    );
    const otherBookingId = await addSecondPlayer(other);
    await checkPublicEndpoint(buyer);
    const liveId = await openLiveAfterOfflineSale(page);
    await turnInRealTime(page, liveId, { booking: bookingId, other: otherBookingId }, buyer);
    await checkSaleNotice(order);
    await checkShell(page);
    await endOfLive(page, liveId, bookingId);
    await staysInQueue(page, bookingId);
    await checkStatement(page);
    await checkStoreLinks(page);
    await packOrder(page, buyer);
  } finally {
    await browser?.close().catch(() => undefined);
    await cleanup(state).catch((err) => console.error("limpeza falhou:", err.message));
    stopServer(server);
  }
}

run()
  .then(() => {
    console.log(`\nFila da party: ${results.length} de ${results.length} verificações passaram.`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\nE2E DA FILA FALHOU: ${err.message}`);
    process.exit(1);
  });
