// Roteiro histórico, bloqueado antes de ler o ambiente. Use pnpm battlepass:checkout:local.
// Battlepass de ponta a ponta no localhost, contra o sandbox do Mercado Pago, o banco real (linhas
// is_test) e o canal de teste do Discord (avisos [TESTE], fora do canal das vendas reais). Falha alto no primeiro ponto errado.
// Rodar: pnpm battlepass:e2e  (sobe o servidor na 3102, ou reaproveita com BATTLEPASS_E2E_PORT)
//
// O roteiro lê a flag fila_competitiva (as salas do site) e nunca a muda: o Battlepass só se vende
// com as salas no ar (decisão do PPA em 30/11/2026), e ligar a flag poria as salas para o público.
//
// O que prova (docs/definicao-de-pronto.md, B4 e B5; spec em docs/battlepass/spec.md):
// - Salas pausadas: a /planos mostra o estado fora de venda, com a chamada para jogar com o PPA e
//   nenhum botão de assinar, para visitante e logado. As compras ficam puladas; o assinante de teste
//   nasce de um Pix pendente gravado como a compra grava, aprovado no sandbox e ativado pelo webhook
//   (pagamento em andamento e webhook não passam pela trava de venda).
// - Salas no ar: o Pix de 30 dias gera na página, o pagamento aprovado ativa por 30 dias, o segundo
//   soma mais 30 e a notificação repetida não soma de novo; o cartão abre a assinatura de R$ 120 no
//   Mercado Pago, o navegador chega ao checkout, a volta espera a primeira cobrança, e a assinatura
//   abandonada é cancelada no Mercado Pago.
// - Nos dois casos: o assinante ativo vê na /fila a compra de partidas, como todo mundo, e nenhuma
//   entrada pelo Battlepass (migration 203); o painel dele continua na /planos, e a garantia encerra o
//   acesso e avisa o PPA.
// O sandbox só autoriza cartão com conta de comprador de teste do Mercado Pago: a primeira cobrança
// do cartão se prova com a primeira assinatura real (DoD, "o que o percentual não significa").

import { randomUUID } from "node:crypto";
import { bloquearCheckoutLegado } from "./checkout-legado-bloqueado.mjs";

// A execução antiga lê .env.local e pode usar banco real, mesmo com o gateway em teste.
bloquearCheckoutLegado();

process.env.LOJA_E2E_PORT ??= process.env.BATTLEPASS_E2E_PORT ?? "3102";
const comum = await import("../loja/e2e-comum.mjs");
const {
  env, db, BASE, checker, waitFor, startServer, stopServer, createTestBuyer, buyerContext, deleteTestUsers, sandboxRefund,
  discordContentWith, webhook, sleep, acquireTestLock, releaseTestLock, resetTestQueue, openTestLive,
} = comum;
const { chromium } = await import("playwright-core");

const run = randomUUID().slice(0, 8);
const { results, check } = checker();
const DAY = 24 * 60 * 60 * 1000;
const near = (iso, expectedMs, toleranceMs = 10 * 60_000) => Math.abs(Date.parse(iso) - expectedMs) <= toleranceMs;

/** Aprova no sandbox com cartão de teste, na referência do Pix (o Pix de teste não se aprova sozinho). */
async function sandboxApprove(reference, amount, email) {
  const tokenRes = await fetch(`https://api.mercadopago.com/v1/card_tokens?public_key=${env.MP_PUBLIC_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ card_number: "5031433215406351", expiration_month: 11, expiration_year: 2030, security_code: "123", cardholder: { name: "APRO", identification: { type: "CPF", number: "12345678909" } } }),
  });
  const token = await tokenRes.json();
  if (!token.id) throw new Error(`token de cartão de teste: HTTP ${tokenRes.status}`);
  const payRes = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json", "X-Idempotency-Key": randomUUID() },
    body: JSON.stringify({ transaction_amount: amount, token: token.id, description: "Teste de ponta a ponta do Battlepass", installments: 1, payment_method_id: "master", external_reference: reference, payer: { email, identification: { type: "CPF", number: "12345678909" } } }),
  });
  return payRes.json();
}

async function mp(path, init = {}) {
  const response = await fetch(`https://api.mercadopago.com${path}`, { ...init, headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  return response.json();
}

const subOf = async (userId) => (await db.from("subscriptions").select("*").eq("user_id", userId).eq("is_test", true).order("created_at", { ascending: false })).data ?? [];
const paymentsOf = async (userId) => (await db.from("subscription_payments").select("*").eq("user_id", userId).order("created_at", { ascending: true })).data ?? [];
const panelState = (page) => page.locator("[data-bp-estado]").first().getAttribute("data-bp-estado");

/** Salas do site no ar (flag fila_competitiva, só lida): o Battlepass só se vende com elas. */
async function roomsFlag() {
  const { data, error } = await db.from("feature_flags").select("enabled").eq("key", "fila_competitiva").single();
  if (error || !data) throw new Error(`ler a flag fila_competitiva: ${error?.message ?? "sem a linha"}`);
  return data.enabled === true;
}

/**
 * Assinante de teste com as salas pausadas, sem a compra (a página e o servidor não abrem cobrança
 * nova): o Pix pendente gravado como startPix grava, aprovado no sandbox e ativado pelo webhook.
 */
async function seedSubscriber(buyer) {
  const { data: sub, error } = await db.from("subscriptions").insert({ user_id: buyer.id, status: "pending", tier: "battlepass", provider: "pix", is_test: true }).select("id").single();
  if (error || !sub) throw new Error(`assinatura de teste: ${error?.message}`);
  const { data: pix, error: pixError } = await db.from("subscription_payments").insert({ subscription_id: sub.id, user_id: buyer.id, method: "pix", amount_cents: 12000, is_test: true }).select("id").single();
  if (pixError || !pix) throw new Error(`Pix de teste: ${pixError?.message}`);
  const paid = await sandboxApprove(`battlepass-pix-${pix.id}`, 120, buyer.email);
  check("assinante de teste: pagamento aprovado no sandbox", paid.status === "approved", paid.status);
  check("assinante de teste: webhook do pagamento responde 200", (await webhook(paid.id, env.MP_WEBHOOK_SECRET)) === 200);
  const active = await waitFor(async () => ((await db.rpc("battlepass_ativo", { p_user_id: buyer.id, p_is_test: true })).data === true ? true : null), 60_000, 2000);
  check("assinante de teste: com as salas pausadas, o webhook ainda ativa o Pix em andamento", active === true);
  return [paid];
}

/** Salas pausadas e sem assinatura: a /planos não vende; mostra a volta junto com as salas e a party. */
async function offSaleFlow(browser, buyer) {
  const visitor = await fetch(`${BASE}/planos`).then((r) => r.text());
  check("fora de venda: o visitante vê o estado fora de venda, sem botão de assinar", visitor.includes("data-bp-fora-de-venda") && !visitor.includes("data-bp-assinar-cartao"));
  const context = await buyerContext(browser, buyer, { desktop: true });
  const page = await context.newPage();
  await page.goto(`${BASE}/planos`, { waitUntil: "networkidle" });
  const offSale = page.locator("[data-bp-fora-de-venda]");
  check("fora de venda: logado sem Battlepass, a página diz que ele volta junto com as salas", (await offSale.count()) === 1 && (await offSale.getByText("Volta junto com as salas do site.", { exact: true }).count()) === 1);
  check("fora de venda: nenhum botão de assinar nem de pagar", (await page.locator("[data-bp-assinar-cartao], [data-bp-pagar-pix], [data-bp-estado]").count()) === 0);
  const cta = offSale.locator("[data-bp-jogar-com-o-ppa]");
  const href = (await cta.getAttribute("href")) ?? "";
  check("fora de venda: \"Jogar com o PPA\" leva à /fila", href.endsWith("/fila") && ((await cta.textContent()) ?? "").includes("Jogar com o PPA"), href);
  check("fora de venda: o preço de uma partida, do catálogo, ao lado da chamada", (await offSale.getByText("por partida", { exact: true }).count()) === 1);
  await context.close();
}

async function pixFlow(browser, buyer) {
  const context = await buyerContext(browser, buyer, { desktop: true });
  const page = await context.newPage();
  await page.goto(`${BASE}/planos`, { waitUntil: "networkidle" });
  check("pix: página abre logado sem Battlepass", (await panelState(page)) === "nenhum");

  await page.locator("[data-bp-pagar-pix]").first().click();
  const copia = await page.locator("[data-bp-pix-copia]").first().textContent({ timeout: 30_000 });
  check("pix: código copia e cola na página", /^000201/.test((copia ?? "").trim()), (copia ?? "").trim().slice(0, 12));
  const [first] = (await paymentsOf(buyer.id)).filter((p) => p.status === "pendente");
  const [sub] = await subOf(buyer.id);
  check("pix: pagamento pendente de R$ 120 no livro", first?.amount_cents === 12000 && first.method === "pix" && first.is_test === true);
  check("pix: assinatura do Pix pendente, sem acesso", sub?.provider === "pix" && sub.tier === "battlepass" && sub.status === "pending");

  // Tocar de novo devolve o mesmo Pix: um pendente por pessoa.
  await page.reload({ waitUntil: "networkidle" });
  const again = await page.locator("[data-bp-pix-copia]").first().textContent({ timeout: 15_000 }).catch(() => null);
  check("pix: recarregar mostra o mesmo Pix", (again ?? "").trim() === (copia ?? "").trim());

  const paid = await sandboxApprove(`battlepass-pix-${first.id}`, 120, buyer.email);
  check("pix: pagamento aprovado no sandbox", paid.status === "approved", paid.status);
  // O Mercado Pago avisa o site do pagamento (em produção, pela notification_url do Pix).
  check("pix: webhook do pagamento responde 200", (await webhook(paid.id, env.MP_WEBHOOK_SECRET)) === 200);
  const activated = await waitFor(async () => ((await panelState(page)) === "ativo" ? true : null), 60_000, 2000);
  check("pix: a página vira ativa sozinha (consulta o estado a cada 3 s)", activated === true);
  const until1 = await page.locator("[data-bp-estado]").first().getAttribute("data-bp-ate");
  check("pix: vale 30 dias", !!until1 && near(until1, Date.now() + 30 * DAY), until1 ?? "");
  check("pix: não renova sozinho", (await page.locator("[data-bp-estado]").first().getAttribute("data-bp-renova")) === "false");
  const after1 = (await paymentsOf(buyer.id)).find((p) => p.id === first.id);
  check("pix: livro marca pago com o período", after1?.status === "pago" && !!after1.period_end);
  const notice = await discordContentWith("pagou 30 dias de Battlepass no Pix");
  check("pix: aviso [TESTE] no canal de teste do Discord", !!notice);

  // Notificação repetida do mesmo pagamento: 200 e nada soma.
  const status = await webhook(paid.id, env.MP_WEBHOOK_SECRET);
  const [subAfterHook] = await subOf(buyer.id);
  check("pix: webhook repetido responde 200 e não soma", status === 200 && near(subAfterHook.next_payment_date, Date.parse(until1), 60_000), String(status));

  // Segundo Pix soma 30 dias a partir do fim do primeiro.
  await page.locator("[data-bp-pagar-pix]").first().click();
  await page.locator("[data-bp-pix-copia]").first().waitFor({ timeout: 30_000 });
  const second = (await paymentsOf(buyer.id)).find((p) => p.status === "pendente");
  const paid2 = await sandboxApprove(`battlepass-pix-${second.id}`, 120, buyer.email);
  check("pix: segundo pagamento aprovado", paid2.status === "approved", paid2.status);
  await webhook(paid2.id, env.MP_WEBHOOK_SECRET);
  const extended = await waitFor(async () => {
    const [row] = await subOf(buyer.id);
    return row && near(row.next_payment_date, Date.parse(until1) + 30 * DAY, 60_000) ? row : null;
  }, 60_000, 2000);
  check("pix: segundo Pix soma 30 dias ao fim do primeiro", !!extended);
  await context.close();
  return [paid, paid2];
}

/** Party fora do Battlepass (migration 203): o assinante ativo compra partidas na /fila como todo mundo. */
async function partyFlow(browser, subscriber) {
  const { data: active } = await db.rpc("battlepass_ativo", { p_user_id: subscriber.id, p_is_test: true });
  check("party: o comprador do Pix está com o Battlepass ativo", active === true);
  await acquireTestLock(run);
  try {
    await resetTestQueue();
    await openTestLive(4, 1);
    const context = await buyerContext(browser, subscriber, { desktop: true });
    const page = await context.newPage();
    await page.goto(`${BASE}/fila`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-fila-comprar]").first().waitFor({ timeout: 30_000 });
    check("party: o assinante ativo vê a compra de partidas na /fila", true);
    check("party: nenhuma entrada na fila pelo Battlepass", (await page.locator("[data-fila-battlepass]").count()) === 0);
    await context.close();
  } finally {
    await resetTestQueue().catch(() => {});
    await releaseTestLock(run);
  }
}

async function refundFlow(browser, buyer, paidPayments, roomsOn) {
  const context = await buyerContext(browser, buyer, { desktop: true });
  const page = await context.newPage();
  await page.goto(`${BASE}/planos`, { waitUntil: "networkidle" });
  const member = (await panelState(page)) === "ativo" && (await page.locator("[data-bp-fora-de-venda]").count()) === 0;
  check(roomsOn ? "assinante: o painel dele abre na /planos" : "assinante: com as salas pausadas, o painel dele continua na /planos", member);
  // Garantia: devolve os pagamentos (um com as salas pausadas, dois com elas no ar) e encerra o acesso na hora.
  await page.locator("[data-bp-reembolso]").first().click();
  await page.locator("[data-bp-reembolso-confirmar]").first().click();
  const ended = await waitFor(async () => {
    const state = await panelState(page).catch(() => null);
    return state === "encerrado" || state === "nenhum" ? state : null;
  }, 30_000, 1000);
  if (!ended) {
    const shot = "C:/Users/ADM/AppData/Local/Temp/claude/9b2c8ecbfe292d1e/3e49488a-43ab-4e18-b1ae-5f178b99933c/scratchpad/garantia-falhou.png";
    await page.screenshot({ path: shot, fullPage: false }).catch(() => {});
    console.log("diagnóstico:", await panelState(page).catch(() => "?"), JSON.stringify((await paymentsOf(buyer.id)).map((p) => [p.status, p.paid_at])), await page.locator("[role=alert]").allTextContents().catch(() => []));
  }
  check("garantia: a página encerra o acesso", !!ended, ended ?? "");
  const count = paidPayments.length;
  const refunded = (await paymentsOf(buyer.id)).filter((p) => p.status === "reembolso_pedido");
  check(`garantia: ${count === 1 ? "o pagamento marcado" : `os ${count} pagamentos marcados`} para devolver`, refunded.length === count);
  const total = `${count * 120},00`;
  const refundNotice = await discordContentWith(`${total} no Mercado Pago`);
  check("garantia: aviso ao PPA com o valor a devolver", !!refundNotice && refundNotice.content.includes("garantia"), `R$ ${total}`);

  // O PPA devolve no Mercado Pago: o webhook marca devolvido.
  for (const p of paidPayments) {
    await sandboxRefund(p.id);
    await webhook(p.id, env.MP_WEBHOOK_SECRET);
  }
  const marked = await waitFor(async () => ((await paymentsOf(buyer.id)).filter((p) => p.status === "reembolsado").length === count ? true : null), 30_000, 2000);
  check("garantia: reembolso feito no Mercado Pago aparece no livro", marked === true);
  await context.close();
}

async function cardFlow(browser, buyer) {
  const context = await buyerContext(browser, buyer, { desktop: true });
  const page = await context.newPage();
  await page.goto(`${BASE}/planos`, { waitUntil: "networkidle" });
  await Promise.all([page.waitForURL(/mercadopago\.com/, { timeout: 60_000 }), page.locator("[data-bp-assinar-cartao]").first().click()]);
  check("cartão: o navegador chega ao checkout do Mercado Pago", /mercadopago\.com/.test(page.url()), new URL(page.url()).host);
  const [sub] = await subOf(buyer.id);
  check("cartão: assinatura pendente com o ID do Mercado Pago", sub?.provider === "mp" && sub.status === "pending" && !!sub.mp_preapproval_id);
  const preapproval = await mp(`/preapproval/${sub.mp_preapproval_id}`);
  check("cartão: R$ 120 por mês com o nome Battlepass FORMULADOTA", preapproval.auto_recurring?.transaction_amount === 120 && preapproval.reason === "Battlepass FORMULADOTA" && preapproval.auto_recurring?.frequency_type === "months");
  check("cartão: referência aponta para a assinatura", preapproval.external_reference === `battlepass-${sub.id}`);

  // Voltou do checkout sem pagar: a página espera a primeira cobrança e não libera o acesso.
  await page.goto(`${BASE}/planos?assinatura=${sub.id}`, { waitUntil: "networkidle" });
  check("cartão: na volta, espera a cobrança", (await panelState(page)) === "aguardando_cartao");
  const { data: active } = await db.rpc("battlepass_ativo", { p_user_id: buyer.id, p_is_test: true });
  check("cartão: sem cobrança aprovada, sem acesso", active === false);

  // Desistiu e foi para o Pix: a assinatura abandonada é cancelada no Mercado Pago.
  await page.locator("[data-bp-pagar-pix]").first().click();
  await page.locator("[data-bp-pix-copia]").first().waitFor({ timeout: 30_000 });
  const closed = await mp(`/preapproval/${sub.mp_preapproval_id}`);
  const rows = await subOf(buyer.id);
  check("cartão: abandonada vira cancelada no Mercado Pago e no banco", closed.status === "cancelled" && rows.find((r) => r.id === sub.id)?.status === "cancelled");
  await context.close();
}

async function cleanup(ids) {
  // Assinatura e pagamentos saem junto com o perfil (on delete cascade); a assinatura de teste que
  // sobrar no Mercado Pago é cancelada antes.
  for (const id of ids) {
    for (const row of await subOf(id)) {
      if (row.mp_preapproval_id && row.status !== "cancelled") await mp(`/preapproval/${row.mp_preapproval_id}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
    }
  }
  await deleteTestUsers(ids);
  const { count } = await db.from("subscriptions").select("id", { count: "exact", head: true }).in("user_id", ids);
  if (count) console.error(`sobrou ${count} assinatura de teste`);
}

/** Salas no ar: a compra de verdade, no Pix e no cartão. Devolve os pagamentos do Pix para a garantia. */
async function saleFlows(browser, pixBuyer) {
  console.log("PULADO  fora de venda: as salas estão no ar neste banco");
  const paidPayments = await pixFlow(browser, pixBuyer);
  const cardBuyer = await createTestBuyer(`bp-cartao-${run}@formuladota.com.br`, `Teste BP Cartao ${run}`);
  created.push(cardBuyer.id);
  await cardFlow(browser, cardBuyer);
  return paidPayments;
}

/** Salas pausadas: o fora de venda, sem compra; o assinante nasce do Pix em andamento. */
async function offSaleFlows(browser, pixBuyer) {
  await offSaleFlow(browser, pixBuyer);
  console.log("PULADO  compra pulada: Battlepass fora de venda enquanto as salas estão pausadas");
  return seedSubscriber(pixBuyer);
}

const server = await startServer();
const browser = await chromium.launch({ channel: "chrome", headless: true });
const created = [];
let failed = null;
try {
  const roomsOn = await roomsFlag();
  console.log(roomsOn ? "salas no ar: o Battlepass está à venda" : "salas pausadas: o Battlepass está fora de venda");
  const pixBuyer = await createTestBuyer(`bp-pix-${run}@formuladota.com.br`, `Teste BP Pix ${run}`);
  created.push(pixBuyer.id);
  const paidPayments = roomsOn ? await saleFlows(browser, pixBuyer) : await offSaleFlows(browser, pixBuyer);
  await partyFlow(browser, pixBuyer);
  await refundFlow(browser, pixBuyer, paidPayments, roomsOn);
} catch (err) {
  failed = err;
} finally {
  await browser.close();
  await cleanup(created).catch((err) => console.error("limpeza falhou:", err.message));
  stopServer(server);
}
await sleep(100);
const passed = results.filter((r) => r.ok).length;
console.log(`\nBattlepass e2e: ${passed} de ${results.length} verificações${failed ? `, parou em: ${failed.message}` : ""}`);
process.exit(failed ? 1 : 0);
