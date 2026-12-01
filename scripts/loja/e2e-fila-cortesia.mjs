// pnpm loja:e2e, parte da mesa de operação: o Pedro, no painel da fila, acha um jogador e põe na fila
// sem pagamento, muda o saldo de uma vez (digitando no saldo da linha e pelo "Mudar saldo" do menu, com
// desfazer), põe na party com a live fora do ar (o que abre a live sozinho) e tira de volta, completa a
// party, troca quem está nela por quem espera e conta a partida sem o ID. A pessoa vê a própria posição
// na /party, e no fim o saldo zero, com o segundo toque, tira a pessoa da fila.
// Tudo de teste: o admin e os jogadores são usuários de teste criados e apagados aqui. Spec:
// docs/loja/fila-da-party.md. Sai com código diferente de zero se qualquer verificação falhar.
// Nunca imprime credencial.

import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
import {
  BASE, acquireTestLock, buyerContext, checker, createTestBuyer, db, deleteTestUsers, openStoreFlag,
  releaseTestLock, resetTestQueue, restoreStoreFlag, startServer, stopServer, waitFor,
} from "./e2e-comum.mjs";

const RUN = randomUUID().slice(0, 8);
const { results, check } = checker();

const bookingOf = async (userId) =>
  (await db.from("store_bookings").select("id, source, order_id, seats, queue_state").eq("user_id", userId).eq("source", "cortesia").maybeSingle()).data;
const bookingState = async (id) => (await db.from("store_bookings").select("queue_state, no_shows, called_at, matches_played").eq("id", id).single()).data;
const seatsOpen = async () => (await fetch(`${BASE}/api/party/fila`).then((r) => r.json())).live?.seatsOpen ?? null;
const onAirLive = async () => (await db.from("store_live_sessions").select("id, seats_per_match").eq("is_test", true).eq("status", "ao_vivo").maybeSingle()).data;

/** O grupo do site em que a pessoa está (o espelho da party da fila), com quem lidera; null sem grupo. */
async function groupOf(userId) {
  const member = (await db.from("party_members").select("party_id").eq("user_id", userId).maybeSingle()).data;
  if (!member) return null;
  const party = (await db.from("parties").select("leader_id").eq("id", member.party_id).maybeSingle()).data;
  return party ? { partyId: member.party_id, leaderId: party.leader_id } : null;
}

/** Lugares na party da fila aberta de teste (a live que abre sozinha herda); devolve o valor de antes. */
async function setOpenQueueSeats(seats) {
  const { data, error } = await db.from("store_live_sessions").select("id, seats_per_match").eq("is_test", true).eq("status", "fila").single();
  if (error) throw new Error(`ler a fila aberta de teste: ${error.message}`);
  await db.from("store_live_sessions").update({ seats_per_match: seats }).eq("id", data.id);
  return data.seats_per_match;
}

/** Abre o menu "⋯" de um jogador (linha da fila ou lugar da party) e escolhe o item. */
async function menu(page, scope, name, item) {
  await scope.getByRole("button", { name: `Ações de ${name}` }).click();
  await page.locator(`[data-fila-menu='${item}']`).click();
}

async function giveCourtesy(page, player) {
  await page.goto(`${BASE}/admin/loja/fila`);
  await page.locator("[data-fila-por-na-fila]").click();
  await page.getByPlaceholder("Nome do Discord, nome da Steam ou ID do Dota").fill(player.name);
  await page.getByRole("button", { name: new RegExp(`^${player.name}`) }).click();
  check("busca acha o jogador pelo nome da Steam", true);
  await page.getByRole("button", { name: "Uma partida a mais" }).click();
  await page.locator("[data-fila-dar-cortesia]").click();
  const booking = await waitFor(async () => {
    const row = await bookingOf(player.id);
    return row?.queue_state === "aguardando" ? row : null;
  }, 20_000);
  check("cortesia entra na fila sem pedido, com 2 partidas", booking?.order_id === null && booking?.seats === 2);
  return booking;
}

const seatsOf = async (id) => (await db.from("store_bookings").select("seats").eq("id", id).single()).data?.seats ?? null;
const adjustsOf = async (id, motivo = "ajuste") =>
  (await db.from("store_saldo_ajustes").select("saldo_antes, saldo_depois, admin_id").eq("booking_id", id).eq("motivo", motivo).order("created_at", { ascending: true })).data ?? [];
/** O número do editor de saldo está com o foco (dá para digitar direto). */
const balanceFocused = async (page) => page.locator("[data-fila-saldo-numero]").evaluate((el) => el === document.activeElement);

/**
 * Muda o saldo de uma vez: clicando no saldo da linha, digitando 7 e Enter; pelo "Mudar saldo" do menu,
 * digitando 2 e "Salvar"; e o "Desfazer" do aviso volta para 7. Cada mudança fica no histórico, com quem
 * mudou, e o extrato nos detalhes da linha mostra a cortesia e cada mudança.
 */
async function adjust(page, player, bookingId, adminId) {
  const row = page.locator("[data-fila-linha]", { hasText: player.name }).filter({ hasText: "Cortesia" });
  await row.getByText("saldo 2").waitFor({ timeout: 20_000 });
  check("o painel mostra a cortesia na fila com o saldo de partidas", true);
  await row.click({ button: "right" });
  await page.locator("[data-fila-menu='mudar-saldo']").waitFor({ timeout: 10_000 });
  check("o botão direito na linha da fila abre as mesmas ações do ⋯", true);
  await page.keyboard.press("Escape");

  await row.locator("[data-fila-saldo]").click();
  await page.locator("[data-fila-saldo-numero]").waitFor({ timeout: 10_000 });
  check("clicar no saldo abre o editor com o número pronto para digitar", await balanceFocused(page));
  await page.keyboard.type("7");
  await page.keyboard.press("Enter");
  await row.getByText("saldo 7").waitFor({ timeout: 20_000 });
  check("saldo de 2 para 7 de uma vez, digitando no saldo da linha", (await seatsOf(bookingId)) === 7);

  await menu(page, row, player.name, "mudar-saldo");
  await page.locator("[data-fila-saldo-numero]").waitFor({ timeout: 10_000 });
  check('"Mudar saldo" no menu abre o mesmo editor, com o foco no número', await balanceFocused(page));
  await page.keyboard.type("2");
  await page.locator("[data-fila-saldo-salvar]").click();
  await row.getByText("saldo 2").waitFor({ timeout: 20_000 });
  check("saldo de 7 para 2 de uma vez, pelo menu", (await seatsOf(bookingId)) === 2);

  await page.locator("[data-sonner-toast]", { hasText: "saldo de 7 para 2" }).getByRole("button", { name: "Desfazer" }).click();
  await row.getByText("saldo 7").waitFor({ timeout: 20_000 });
  check("desfazer volta o saldo de antes", (await seatsOf(bookingId)) === 7);

  const history = await adjustsOf(bookingId);
  const steps = history.map((h) => `${h.saldo_antes}>${h.saldo_depois}`).join(",");
  check("cada mudança fica no histórico, com quem mudou", steps === "2>7,7>2,2>7" && history.every((h) => h.admin_id === adminId), steps);
  await row.getByText(player.name, { exact: true }).click();
  const gift = await adjustsOf(bookingId, "cortesia");
  check("a cortesia também entra no histórico, com quem deu", gift.length === 1 && gift[0].saldo_antes === 0 && gift[0].saldo_depois === 2 && gift[0].admin_id === adminId);
  const statement = row.locator("[data-fila-extrato-mesa] [data-fila-extrato]");
  await statement.waitFor({ timeout: 15_000 });
  const kinds = await statement.locator("[data-fila-extrato-linha]").evaluateAll((items) => items.map((li) => li.getAttribute("data-fila-extrato-linha")).join(","));
  const first = ((await statement.locator("[data-fila-extrato-linha]").first().textContent()) ?? "").trim();
  check("o extrato nos detalhes da linha mostra cada mudança e a cortesia, da mais nova para a mais antiga", kinds === "ajuste,ajuste,ajuste,cortesia" && first.includes("O PPA mudou o saldo de 2 para 7"), kinds);
}

/** Saldo zero pede o segundo toque e tira a pessoa da fila. */
async function zeroOut(page, player, bookingId) {
  await page.goto(`${BASE}/admin/loja/fila`);
  const row = page.locator("[data-fila-linha]", { hasText: player.name });
  await row.locator("[data-fila-saldo]").click();
  await page.locator("[data-fila-saldo-numero]").fill("0");
  await page.locator("[data-fila-saldo-salvar]").click();
  await page.getByRole("button", { name: "Confirmar: tirar da fila" }).click();
  await row.waitFor({ state: "detached", timeout: 20_000 });
  const gone = (await db.from("store_bookings").select("queue_state, queue_exit").eq("id", bookingId).single()).data;
  check("saldo zero pede confirmação e tira da fila", gone?.queue_state === "removido" && gone.queue_exit === "tirado", gone?.queue_state);
}

/**
 * Com a live fora do ar: a mesa não tem "Abrir a live"; "Pôr na party agora" pelo menu da linha abre a
 * live sozinho, com os lugares da fila aberta, e põe a pessoa no grupo do PPA no site, que o mini
 * perfil dela mostra; "Tirar da party" pelo menu do lugar tira do grupo. Devolve a live.
 */
async function putAndTakeBack(page, player, bookingId, admin, openPlayerPage) {
  await page.reload();
  await page.locator("[data-fila-passo='completar']").waitFor({ timeout: 20_000 });
  const noButton = (await page.locator("[data-fila-abrir-live]").count()) === 0;
  check("fora do ar, a mesa pede para completar a party e não tem botão de abrir a live", noButton && (await onAirLive()) === null);
  const row = page.locator("[data-fila-linha]", { hasText: player.name });
  await menu(page, row, player.name, "por-na-party");
  const seat = page.locator("[data-fila-lugar='ocupado']", { hasText: player.name });
  await seat.waitFor({ timeout: 20_000 });
  const live = await onAirLive();
  check("pôr na party com a live fora do ar abre a live sozinha, com os lugares da fila aberta", live?.seats_per_match === 1, `${live?.seats_per_match ?? "sem live"} lugar(es)`);
  await page.getByText("A live abriu sozinha").first().waitFor({ timeout: 10_000 });
  check("o aviso diz que a live abriu sozinha", true);
  check("pôr na party pelo menu da linha", (await bookingState(bookingId))?.queue_state === "na_party");
  const [group, adminGroup] = await Promise.all([groupOf(player.id), groupOf(admin.id)]);
  check("quem entra na party da fila entra no grupo do PPA no site", group?.leaderId === admin.id && adminGroup?.partyId === group.partyId);
  const playerPage = await openPlayerPage();
  await playerPage.goto(`${BASE}/party`);
  await playerPage.locator(`[aria-label="${admin.name}"]`).first().waitFor({ timeout: 60_000 });
  check("o mini perfil de quem entrou mostra o PPA no grupo", true);
  await playerPage.context().close();
  await menu(page, seat, player.name, "tirar-da-party");
  await row.waitFor({ timeout: 20_000 });
  const back = await bookingState(bookingId);
  check("tirar da party devolve para a fila sem falta", back?.queue_state === "aguardando" && back.no_shows === 0 && back.called_at === null);
  check("quem sai da party sai do grupo, e o grupo vazio some", (await groupOf(player.id)) === null && (await groupOf(admin.id)) === null);
  return live.id;
}

/** Completar a party (1 lugar), trocar quem entrou por quem espera e contar a partida sem o ID. */
async function swapAndCount(page, player, other, ids) {
  await page.locator("[data-fila-completar]").click();
  const seat = page.locator("[data-fila-lugar='ocupado']", { hasText: player.name });
  await seat.waitFor({ timeout: 20_000 });
  check("completar a party chama o primeiro da fila", (await bookingState(ids.player))?.queue_state === "na_party");
  check("completar a party põe quem entrou no grupo do PPA", (await groupOf(player.id))?.leaderId === ids.admin);
  await seat.locator("[data-fila-trocar]").click();
  await page.locator("[data-fila-linha]", { hasText: other.name }).locator("[data-fila-entrar-no-lugar]").click();
  await page.locator("[data-fila-lugar='ocupado']", { hasText: other.name }).waitFor({ timeout: 20_000 });
  const [out, inn] = await Promise.all([bookingState(ids.player), bookingState(ids.other)]);
  check("trocar: quem sai volta para a fila sem falta e quem espera entra", out?.queue_state === "aguardando" && out.no_shows === 0 && inn?.queue_state === "na_party");
  const [outGroup, inGroup] = await Promise.all([groupOf(player.id), groupOf(other.id)]);
  check("na troca, o grupo acompanha: quem entra está nele e quem sai não", outGroup === null && inGroup?.leaderId === ids.admin);
  await page.locator("[data-fila-partida-terminou]").click();
  await page.locator("[data-fila-partida-previa]").waitFor({ timeout: 20_000 });
  await page.locator("[data-fila-contar-sem-id]").click();
  const done = await waitFor(async () => ((await bookingState(ids.other))?.queue_state === "concluido" ? true : null), 30_000);
  const live = (await db.from("store_live_sessions").select("match_count").eq("id", ids.live).single()).data;
  check("partida contada sem o ID: quem jogou a única partida conclui", done === true && live?.match_count === 1);
  // A vaga conclui dentro da contagem da partida, e o grupo se desfaz logo depois, na mesma ação.
  const gone = await waitFor(async () => ((await groupOf(other.id)) === null && (await groupOf(ids.admin)) === null ? true : null), 20_000);
  check("com a party vazia depois da partida, o grupo do PPA some", gone === true);
}

const pixOrderOf = async (userId) =>
  (await db.from("store_orders").select("id, status, amount_cents, quantity, details, is_test, notified_at").eq("user_id", userId).eq("payment_method", "pix_fora").maybeSingle()).data;

/**
 * "Registrar Pix" (decisão 31): o PPA acha a pessoa, digita o valor que recebeu fora da loja, confere as partidas que
 * vêm pelo preço da loja e confirma no segundo toque. Vira pedido pago pix_fora, sem aviso de venda, com a reserva na
 * fila como a compra do site. O pedido e a reserva de teste saem no fim (state).
 */
async function pixFora(page, pagador, adminId, state) {
  await page.goto(`${BASE}/admin/loja/fila`);
  await page.locator("[data-fila-registrar-pix]").click();
  await page.getByPlaceholder("Nome do Discord, nome da Steam ou ID do Dota").fill(pagador.name);
  await page.getByRole("button", { name: new RegExp(`^${pagador.name}`) }).click();
  const form = page.locator("[data-fila-pix-form]");
  await form.locator("[data-fila-pix-valor]").fill("52,50");
  const sugestao = await form.locator("[data-fila-pix-sugestao]").getAttribute("data-fila-pix-sugestao", { timeout: 10_000 }).catch(() => null);
  check("Registrar Pix: R$ 52,50 sugere 3 partidas pelo preço da loja", sugestao === "3", `sugestão ${sugestao}`);
  const registrar = form.locator("[data-fila-pix-registrar]");
  await registrar.click();
  const armou = (await registrar.innerText()).includes("Confirmar");
  await registrar.click();
  const pedido = await waitFor(async () => pixOrderOf(pagador.id), 20_000);
  if (pedido) state.pixOrder = pedido.id;
  const reserva = pedido ? (await db.from("store_bookings").select("id, seats, source, queue_state").eq("order_id", pedido.id).maybeSingle()).data : null;
  if (reserva) state.pixBooking = reserva.id;
  check(
    "o Pix fora da loja pede o segundo toque e vira pedido pago, sem aviso de venda, com a reserva na fila",
    armou && pedido?.status === "pago" && pedido.amount_cents === 5250 && pedido.quantity === 3 && pedido.is_test === true
      && pedido.details?.origem === "livepix" && pedido.details?.registrado_por === adminId && pedido.notified_at !== null
      && reserva?.seats === 3 && reserva.source === "pedido" && reserva.queue_state === "aguardando",
    `${pedido?.status} ${pedido?.amount_cents} ${pedido?.quantity} ${reserva?.queue_state}`,
  );
}

async function run() {
  const server = await startServer();
  const state = { users: [] };
  let browser = null;
  try {
    await acquireTestLock(RUN);
    state.locked = true;
    state.flagWas = await openStoreFlag();
    await resetTestQueue();
    const admin = await createTestBuyer(`e2e.cortesia.admin.${RUN}@formuladota.com.br`, `Gestor Teste ${RUN}`);
    state.users.push(admin.id);
    await db.from("profiles").update({ is_admin: true }).eq("id", admin.id);
    const player = await createTestBuyer(`e2e.cortesia.${RUN}@formuladota.com.br`, `Cortesia ${RUN}`);
    const other = await createTestBuyer(`e2e.cortesia.b.${RUN}@formuladota.com.br`, `Reserva ${RUN}`);
    state.users.push(player.id, other.id);
    const before = await seatsOpen();
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const adminPage = await (await buyerContext(browser, admin, { desktop: true })).newPage();
    const booking = await giveCourtesy(adminPage, player);
    check("cortesia não ocupa vaga à venda", (await seatsOpen()) === before, `${before} vagas`);
    await adjust(adminPage, player, booking.id, admin.id);
    const { error } = await db.rpc("party_fila_adicionar_cortesia", { p_user_id: other.id, p_matches: 1, p_is_test: true });
    if (error) throw new Error(`segunda cortesia: ${error.message}`);
    const otherBooking = await bookingOf(other.id);
    state.seatsWas = await setOpenQueueSeats(1);
    const openPlayerPage = async () => (await buyerContext(browser, player, { desktop: true })).newPage();
    state.liveId = await putAndTakeBack(adminPage, player, booking.id, admin, openPlayerPage);
    await swapAndCount(adminPage, player, other, { player: booking.id, other: otherBooking.id, live: state.liveId, admin: admin.id });
    const playerPage = await (await buyerContext(browser, player)).newPage();
    await playerPage.goto(`${BASE}/party`);
    await playerPage.locator("[data-fila-posicao='1']").waitFor({ timeout: 30_000 });
    check("o jogador vê a própria posição na /party", true);
    await zeroOut(adminPage, player, booking.id);
    const pagador = await createTestBuyer(`e2e.pix.${RUN}@formuladota.com.br`, `PixFora ${RUN}`);
    state.users.push(pagador.id);
    await pixFora(adminPage, pagador, admin.id, state);
    // Botão direito sobre um jogador do placar (partida registrada com os 10 com conta no site).
    await playerPage.goto(`${BASE}/partida/historico/8881277429`);
    await playerPage.locator("a[href^='/perfil/u/']").first().click({ button: "right" });
    await playerPage.locator("[data-menu-acao='perfil']").waitFor({ timeout: 20_000 });
    await playerPage.locator("[data-menu-acao='copiar-nome']").waitFor({ timeout: 20_000 });
    check("o botão direito sobre um jogador abre o menu de pessoa do site", true);
  } finally {
    await browser?.close().catch(() => undefined);
    const open = await onAirLive().catch(() => null);
    if (open) await db.rpc("party_fila_encerrar_live", { p_live_id: open.id });
    if (state.seatsWas !== undefined) await db.from("store_live_sessions").update({ seats_per_match: state.seatsWas }).eq("is_test", true).eq("status", "fila");
    await db.from("store_bookings").update({ queue_state: "removido" }).eq("is_test", true).in("queue_state", ["aguardando", "na_party"]);
    if (state.pixBooking) await db.from("store_bookings").delete().eq("id", state.pixBooking).eq("is_test", true);
    if (state.pixOrder) await db.from("store_orders").delete().eq("id", state.pixOrder).eq("is_test", true);
    if (state.users.length) await db.from("parties").delete().in("leader_id", state.users);
    // O admin de teste perde o acesso antes de ser apagado, mesmo se a exclusão falhar.
    if (state.users.length) await db.from("profiles").update({ is_admin: false }).in("id", state.users);
    await deleteTestUsers(state.users).catch(() => undefined);
    if (state.flagWas !== undefined) await restoreStoreFlag(state.flagWas);
    if (state.locked) await releaseTestLock(RUN);
    stopServer(server);
  }
}

run()
  .then(() => {
    console.log(`\nMesa da fila: ${results.length} de ${results.length} verificações passaram.`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\nE2E DA MESA DA FILA FALHOU: ${err.message}`);
    process.exit(1);
  });
