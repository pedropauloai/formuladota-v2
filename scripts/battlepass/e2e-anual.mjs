// Plano anual e bônus de Shards do Battlepass de ponta a ponta no servidor local, contra o sandbox do Mercado Pago, o
// banco real (linhas is_test) e o canal de teste do Discord. Spec: docs/battlepass/spec.md. Falha alto no primeiro erro.
// A venda de produção (battlepass_venda) fica desligada: o servidor local lê a linha de teste por BATTLEPASS_FLAG_KEY,
// e a loja de Shards a sua por SHARDS_FLAG_KEY. Rodar (o roteiro sobe o servidor com as duas, ou reaproveita o de pé):
//   pnpm battlepass:anual
//   node <scratchpad>/rodar-com-branch.mjs <clone> <cópia principal> scripts/battlepass/e2e-anual.mjs 3121 \
//     BATTLEPASS_FLAG_KEY=battlepass_venda_e2e SHARDS_FLAG_KEY=loja_shards_bp_e2e
// O que prova:
// - A /planos escolhe entre mensal e anual: o anual mostra o preço do ano, o valor por mês, os meses grátis e a linha
//   de que o cartão renova a cada 12 meses; a lista do Battlepass tem o bônus e a análise ao vivo.
// - Pix anual: o pagamento aprovado libera 365 dias e avisa o PPA com "1 ano"; o Pix mensal soma 30 dias ao fim do ano.
// - Bônus: nada antes do 8º dia; no 8º dia, um crédito do valor que a tela mostra, uma vez só, visível no /progresso.
// - Cartão anual: o Mercado Pago recebe a assinatura de 12 em 12 meses com o preço do ano; a volta espera a cobrança,
//   e o Pix de quem desiste é do mesmo plano.
// - Garantia do anual: devolve o valor inteiro, o aviso diz "plano anual", e o pagamento devolvido nunca credita.
// - "Como ganhar Shards" mostra o que o banco credita (progresso_regras e o bônus creditado).
// - Capturas da escolha do plano, da lista do Battlepass e de "Como ganhar Shards" em 1920x1080 e 3440x1440.
// O sandbox só autoriza cartão com conta de comprador de teste: a primeira cobrança anual se prova com a primeira real.

import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const FLAG = process.env.BATTLEPASS_FLAG_KEY ?? "battlepass_venda_e2e";
const SHARDS_FLAG = process.env.SHARDS_FLAG_KEY ?? "loja_shards_bp_e2e";
if (!/^battlepass_venda_[a-z0-9_]+$/.test(FLAG) || !/^loja_shards_[a-z0-9_]+$/.test(SHARDS_FLAG)) throw new Error("chaves de teste fora do padrão");
// O servidor que o próprio roteiro sobe lê as linhas de teste, nunca as de produção.
process.env.BATTLEPASS_FLAG_KEY = FLAG;
process.env.SHARDS_FLAG_KEY = SHARDS_FLAG;
process.env.LOJA_E2E_PORT ??= "3121";

const comum = await import("../loja/e2e-comum.mjs");
const { env, db, BASE, checker, waitFor, startServer, stopServer, createTestBuyer, buyerContext, deleteTestUsers, discordContentWith, webhook } = comum;
const { chromium } = await import("playwright-core");

const RUN = randomUUID().slice(0, 8);
const DAY = 24 * 60 * 60 * 1000;
const CAPTURAS = process.env.BP_CAPTURAS ?? join(tmpdir(), "formuladota-capturas-battlepass-anual");
const { results, check } = checker();
const near = (iso, expectedMs, toleranceMs = 10 * 60_000) => !!iso && Math.abs(Date.parse(iso) - expectedMs) <= toleranceMs;
const reais = (cents) => `${(cents / 100).toFixed(2).replace(".", ",")}`;
// O preço como a página mostra: sem ",00" quando é inteiro (formatPrice).
const vitrine = (cents) => (cents % 100 === 0 ? `R$ ${cents / 100}` : `R$ ${reais(cents)}`);

const setFlag = (key, enabled, label) => db.from("feature_flags").upsert({ key, enabled, label }, { onConflict: "key" });
const subOf = async (userId) => (await db.from("subscriptions").select("*").eq("user_id", userId).eq("is_test", true).order("created_at", { ascending: false })).data ?? [];
const paymentsOf = async (userId) => (await db.from("subscription_payments").select("*").eq("user_id", userId).order("created_at", { ascending: true })).data ?? [];
const bonusLines = async (userId) => (await db.from("progresso_extrato").select("chave, shards, xp, descricao").eq("user_id", userId).eq("origem", "battlepass")).data ?? [];
const panel = (page) => page.locator("[data-bp-estado]").first();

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
    body: JSON.stringify({ transaction_amount: amount, token: token.id, description: "Teste de ponta a ponta do Battlepass anual", installments: 1, payment_method_id: "master", external_reference: reference, payer: { email, identification: { type: "CPF", number: "12345678909" } } }),
  });
  return payRes.json();
}

async function mp(path, init = {}) {
  const response = await fetch(`https://api.mercadopago.com${path}`, { ...init, headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  return response.json();
}

async function openPlanos(page) {
  await page.goto(`${BASE}/planos`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-bp-estado]").first().waitFor({ timeout: 180_000 });
}

/** Paga o Pix pendente de agora no sandbox, manda o webhook e espera o livro marcar pago. */
async function payPendingPix(buyer, label) {
  const pending = (await paymentsOf(buyer.id)).filter((p) => p.status === "pendente" && p.method === "pix").at(-1);
  if (!pending) throw new Error(`${label}: sem Pix pendente no livro`);
  const paid = await sandboxApprove(`battlepass-pix-${pending.id}`, pending.amount_cents / 100, buyer.email);
  check(`${label}: pagamento aprovado no sandbox`, paid.status === "approved", paid.status);
  check(`${label}: webhook do pagamento responde 200`, (await webhook(paid.id, env.MP_WEBHOOK_SECRET)) === 200);
  const row = await waitFor(async () => (await paymentsOf(buyer.id)).find((p) => p.id === pending.id && p.status === "pago") ?? null, 60_000, 2000);
  check(`${label}: o livro marca pago`, !!row);
  return { payment: row, mp: paid };
}

async function choosePlan(page, plano) {
  await page.locator(`[data-bp-plano='${plano}']`).first().click();
  await page.locator(`[data-bp-planos='${plano}']`).first().waitFor({ timeout: 10_000 });
}

/** A escolha do plano na tela: o preço de cada um, o valor por mês do anual, os meses grátis e a renovação do cartão. */
async function planChoice(page) {
  check("a página abre no plano mensal", (await page.locator("[data-bp-planos='mensal']").count()) === 1);
  const monthly = Number(await page.locator("[data-bp-preco]").first().getAttribute("data-bp-preco"));
  await choosePlan(page, "anual");
  const annual = Number(await page.locator("[data-bp-preco]").first().getAttribute("data-bp-preco"));
  const priceBlock = (await page.locator("[data-bp-preco]").first().textContent()) ?? "";
  check("o anual custa 10 vezes o mensal", annual === monthly * 10, `${annual} e ${monthly}`);
  check("o anual mostra o preço do ano, o valor por mês e os 2 meses grátis", priceBlock.includes("por ano") && priceBlock.includes(`R$ ${reais(Math.ceil(annual / 12))}`) && priceBlock.includes("2 meses grátis"), priceBlock.replace(/\s+/g, " ").slice(0, 120));
  const renewal = (await page.locator("[data-bp-renovacao='anual']").first().textContent()) ?? "";
  check("no cartão anual, a linha diz que renova a cada 12 meses e que dá para cancelar", renewal.includes("a cada 12 meses") && renewal.includes("cancela quando quiser"), renewal);
  check("o Pix do anual é de 1 ano", ((await page.locator("[data-bp-pagar-pix='anual']").first().textContent()) ?? "").includes("1 ano"));
  return { monthly, annual };
}

async function includesList(page) {
  const bonus = page.locator("[data-bp-bonus]").first();
  const shards = Number(await bonus.getAttribute("data-bp-bonus"));
  check("a lista do Battlepass tem o bônus de Shards do mês", shards > 0 && ((await bonus.textContent()) ?? "").includes("Shards todo mês"), String(shards));
  check("a lista do Battlepass tem a análise ao vivo por mês", (await page.locator("[data-bp-analise-ao-vivo]").count()) === 1);
  return shards;
}

/** Pix anual na página: gera, paga e libera 365 dias, com o aviso de "1 ano". */
async function annualPix(page, buyer, prices) {
  await page.locator("[data-bp-pagar-pix='anual']").first().click();
  await page.locator("[data-bp-pix='anual']").first().waitFor({ timeout: 60_000 });
  const [pending] = (await paymentsOf(buyer.id)).filter((p) => p.status === "pendente");
  check("Pix anual: pagamento pendente do preço do ano, plano anual, de teste", pending?.amount_cents === prices.annual && pending.plano === "anual" && pending.is_test === true);
  const { payment } = await payPendingPix(buyer, "Pix anual");
  const active = await waitFor(async () => ((await panel(page).getAttribute("data-bp-estado")) === "ativo" ? true : null), 60_000, 2000);
  check("Pix anual: a página vira ativa sozinha", active === true);
  const until = await panel(page).getAttribute("data-bp-ate");
  check("Pix anual: vale 365 dias", near(until, Date.now() + 365 * DAY), until ?? "");
  check("Pix anual: o painel diz plano anual", (await panel(page).getAttribute("data-bp-plano-ativo")) === "anual");
  check("Pix anual: o período do pagamento é de 365 dias", Date.parse(payment.period_end) - Date.parse(payment.period_start) === 365 * DAY);
  const notice = await discordContentWith("pagou 1 ano de Battlepass no Pix");
  check("Pix anual: o aviso de venda no Discord diz 1 ano", !!notice && notice.content.includes(reais(prices.annual)));
  return payment;
}

/** Bônus: nada antes do 8º dia; no 8º dia, um crédito do valor da tela, uma vez só. */
async function bonus(page, buyer, payment, shards) {
  const round = () => db.rpc("battlepass_bonus_rodada", { p_is_test: true, p_shards: shards, p_limite: 100 });
  await round();
  check("bônus: nada antes do 8º dia (a garantia ainda vale)", (await bonusLines(buyer.id)).length === 0);
  // O teste anda 8 dias no tempo só nas linhas de teste dele: o pagamento e a assinatura.
  const back = (iso) => new Date(Date.parse(iso) - 8 * DAY).toISOString();
  await db.from("subscription_payments").update({ paid_at: back(payment.paid_at), period_start: back(payment.period_start), period_end: back(payment.period_end) }).eq("id", payment.id);
  const [sub] = await subOf(buyer.id);
  await db.from("subscriptions").update({ next_payment_date: back(sub.next_payment_date) }).eq("id", sub.id);
  await round();
  const lines = await bonusLines(buyer.id);
  check("bônus: no 8º dia cai um crédito do valor que a tela mostra, sem XP", lines.length === 1 && lines[0].chave === `${payment.id}:1` && lines[0].shards === shards && lines[0].xp === 0, JSON.stringify(lines));
  await round();
  check("bônus: a rodada seguinte não credita de novo", (await bonusLines(buyer.id)).length === 1);
  await page.goto(`${BASE}/progresso`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-progresso-linha='battlepass']").first().waitFor({ timeout: 120_000 });
  check("bônus: o extrato mostra a linha do Battlepass", (await page.locator("[data-progresso-linha='battlepass']").count()) === 1);
}

/** Pix mensal de quem tem o anual ativo: soma 30 dias ao fim do período que vale. */
async function extendMonthly(page, buyer) {
  await openPlanos(page);
  const before = await panel(page).getAttribute("data-bp-ate");
  await choosePlan(page, "mensal");
  await page.locator("[data-bp-pagar-pix='mensal']").first().click();
  await page.locator("[data-bp-pix='mensal']").first().waitFor({ timeout: 60_000 });
  await payPendingPix(buyer, "Pix mensal somado ao anual");
  const extended = await waitFor(async () => {
    const [row] = await subOf(buyer.id);
    return row && near(row.next_payment_date, Date.parse(before) + 30 * DAY, 60_000) ? row : null;
  }, 60_000, 2000);
  check("o Pix mensal soma 30 dias ao fim do ano que ainda vale", !!extended && extended.plano === "mensal");
}

/** Cartão anual: assinatura de 12 em 12 meses no Mercado Pago; quem desiste vai para o Pix do mesmo plano. */
async function annualCard(browser, buyer, prices) {
  const context = await buyerContext(browser, buyer, { desktop: true });
  const page = await context.newPage();
  await openPlanos(page);
  await choosePlan(page, "anual");
  await Promise.all([page.waitForURL(/mercadopago\.com/, { timeout: 90_000 }), page.locator("[data-bp-assinar-cartao='anual']").first().click()]);
  check("cartão anual: o navegador chega ao checkout do Mercado Pago", /mercadopago\.com/.test(page.url()), new URL(page.url()).host);
  const [sub] = await subOf(buyer.id);
  check("cartão anual: assinatura pendente, plano anual, com o ID do Mercado Pago", sub?.provider === "mp" && sub.status === "pending" && sub.plano === "anual" && !!sub.mp_preapproval_id);
  const pre = await mp(`/preapproval/${sub.mp_preapproval_id}`);
  check(
    "cartão anual: o Mercado Pago cobra a cada 12 meses o preço do ano",
    pre.auto_recurring?.frequency === 12 && pre.auto_recurring?.frequency_type === "months" && Math.round(pre.auto_recurring?.transaction_amount * 100) === prices.annual,
    JSON.stringify(pre.auto_recurring ?? pre.message)
  );
  check("cartão anual: o nome no checkout diz anual e a referência aponta para a assinatura", pre.reason === "Battlepass FORMULADOTA anual" && pre.external_reference === `battlepass-${sub.id}`);
  await page.goto(`${BASE}/planos?assinatura=${sub.id}`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-bp-estado='aguardando_cartao']").first().waitFor({ timeout: 120_000 });
  check("cartão anual: na volta, espera a cobrança", true);
  check("cartão anual: o Pix de quem desiste é o do ano", (await page.locator("[data-bp-pagar-pix='anual']").count()) >= 1);
  await page.locator("[data-bp-pagar-pix='anual']").first().click();
  await page.locator("[data-bp-pix='anual']").first().waitFor({ timeout: 60_000 });
  const closed = await mp(`/preapproval/${sub.mp_preapproval_id}`);
  const rows = await subOf(buyer.id);
  check("cartão anual: a assinatura abandonada vira cancelada no Mercado Pago e no banco", closed.status === "cancelled" && rows.find((r) => r.id === sub.id)?.status === "cancelled");
  await context.close();
}

/** Garantia do anual: devolve o valor inteiro, o aviso diz "plano anual" e o pagamento devolvido nunca credita. */
async function annualRefund(browser, buyer, prices, shards) {
  const context = await buyerContext(browser, buyer, { desktop: true });
  const page = await context.newPage();
  await openPlanos(page);
  await choosePlan(page, "anual");
  await page.locator("[data-bp-pagar-pix='anual']").first().click();
  await page.locator("[data-bp-pix='anual']").first().waitFor({ timeout: 60_000 });
  const { payment } = await payPendingPix(buyer, "garantia: Pix anual");
  await waitFor(async () => ((await panel(page).getAttribute("data-bp-estado")) === "ativo" ? true : null), 60_000, 2000);
  await page.locator("[data-bp-reembolso]").first().click();
  check("garantia: a confirmação diz o valor inteiro do ano", ((await page.locator("#bp-reembolso-titulo").textContent()) ?? "").includes(vitrine(prices.annual)));
  await page.locator("[data-bp-reembolso-confirmar]").first().click();
  const ended = await waitFor(async () => (["encerrado", "nenhum"].includes(await panel(page).getAttribute("data-bp-estado")) ? true : null), 30_000, 1000);
  check("garantia: o acesso termina na hora", ended === true);
  const notice = await discordContentWith(`(plano anual). Devolver R$ ${reais(prices.annual)}`);
  check("garantia: o aviso do reembolso diz o plano anual e o valor inteiro", !!notice);
  await db.from("subscription_payments").update({ paid_at: new Date(Date.now() - 9 * DAY).toISOString(), period_start: new Date(Date.now() - 9 * DAY).toISOString() }).eq("id", payment.id);
  await db.rpc("battlepass_bonus_rodada", { p_is_test: true, p_shards: shards, p_limite: 100 });
  check("garantia: o pagamento devolvido nunca credita o bônus", (await bonusLines(buyer.id)).length === 0);
  await context.close();
}

/** "Como ganhar Shards" mostra o que o banco credita. */
async function earnBlock(page, creditedBonus) {
  await openPlanos(page);
  await page.locator("[data-shards-ganhar]").first().waitFor({ timeout: 60_000 });
  const { data: regras, error } = await db.rpc("progresso_regras");
  if (error) throw new Error(`progresso_regras: ${error.message}`);
  const attr = async (sel) => Number(await page.locator(sel).first().getAttribute("data-shards"));
  check("como ganhar: a partida mostra os Shards que o banco credita", (await attr("[data-ganho='partida']")) === regras.party.shards);
  const marcos = await Promise.all(regras.marcos.map(async (m) => (await attr(`[data-ganho='marco-${m.partidas}']`)) === m.shards));
  check("como ganhar: os marcos mostram o que o banco credita", marcos.every(Boolean) && marcos.length === 2);
  check("como ganhar: o bônus do Battlepass mostra o que o cron creditou", (await attr("[data-ganho='battlepass']")) === creditedBonus);
  const cells = await page.locator("[data-nivel]").evaluateAll((els) => els.map((e) => [Number(e.getAttribute("data-nivel")), Number(e.getAttribute("data-shards"))]));
  const expected = regras.niveis.filter((n) => n.shards > 0).map((n) => [n.nivel, n.shards]);
  check("como ganhar: os Shards de cada nível são os da tabela do banco", JSON.stringify(cells) === JSON.stringify(expected), `${cells.length} níveis`);
  check("como ganhar: o XP da partida e da compra aparecem", (await page.locator("[data-xp-de='partida']").count()) === 1 && (await page.locator("[data-xp-de='compra']").count()) === 1);
}

/** A tela rola dentro do <main> do shell: rola até o bloco e fotografa a janela, sem encolher. */
async function shotAt(page, selector, file) {
  await page.locator(selector).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(CAPTURAS, file) });
}

/** Visitante: a compra de quem ainda não assina, como a maioria vê a página. */
async function captures(browser) {
  const done = [];
  for (const [w, h] of [[1920, 1080], [3440, 1440]]) {
    const context = await buyerContext(browser, null, { desktop: true });
    const page = await context.newPage();
    await page.setViewportSize({ width: w, height: h });
    await openPlanos(page);
    await page.waitForTimeout(1500);
    await shotAt(page, "#bp-titulo", `battlepass-mensal-${w}x${h}.png`);
    await choosePlan(page, "anual");
    await shotAt(page, "#bp-titulo", `battlepass-anual-${w}x${h}.png`);
    await shotAt(page, "[data-shards-ganhar]", `como-ganhar-shards-${w}x${h}.png`);
    done.push(`${w}x${h}`);
    await context.close();
  }
  check("capturas da escolha do plano, da lista do Battlepass e de como ganhar Shards", done.length === 2, `${done.join(", ")} em ${CAPTURAS}`);
}

async function cleanup(ids) {
  for (const id of ids) {
    for (const row of await subOf(id)) {
      if (row.mp_preapproval_id && row.status !== "cancelled") await mp(`/preapproval/${row.mp_preapproval_id}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
    }
  }
  await deleteTestUsers(ids);
  await db.from("feature_flags").delete().in("key", [FLAG, SHARDS_FLAG]);
}

async function run() {
  mkdirSync(CAPTURAS, { recursive: true });
  await setFlag(FLAG, true, "Venda do Battlepass, só o servidor local do e2e");
  await setFlag(SHARDS_FLAG, true, "Loja de Shards, só o servidor local do e2e do Battlepass");
  const server = await startServer();
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const created = [];
  let page = null;
  try {
    const pixBuyer = await createTestBuyer(`bp-anual-pix-${RUN}@formuladota.com.br`, `Teste BP Anual ${RUN}`);
    created.push(pixBuyer.id);
    const context = await buyerContext(browser, pixBuyer, { desktop: true });
    page = await context.newPage();
    await openPlanos(page);
    const prices = await planChoice(page);
    const shards = await includesList(page);
    const payment = await annualPix(page, pixBuyer, prices);
    await bonus(page, pixBuyer, payment, shards);
    await extendMonthly(page, pixBuyer);
    await earnBlock(page, (await bonusLines(pixBuyer.id))[0]?.shards ?? -1);
    const cardBuyer = await createTestBuyer(`bp-anual-cartao-${RUN}@formuladota.com.br`, `Teste BP Cartao ${RUN}`);
    created.push(cardBuyer.id);
    await annualCard(browser, cardBuyer, prices);
    const refundBuyer = await createTestBuyer(`bp-anual-garantia-${RUN}@formuladota.com.br`, `Teste BP Garantia ${RUN}`);
    created.push(refundBuyer.id);
    await annualRefund(browser, refundBuyer, prices, shards);
    await captures(browser);
    const { data: producao } = await db.from("feature_flags").select("enabled").eq("key", "battlepass_venda").single();
    check("a venda de produção (battlepass_venda) continua desligada", producao?.enabled === false);
  } catch (err) {
    await page?.screenshot({ path: join(CAPTURAS, "falha.png") }).catch(() => undefined);
    throw err;
  } finally {
    await browser.close().catch(() => undefined);
    await cleanup(created).catch((err) => console.error("limpeza falhou:", err.message));
    stopServer(server);
  }
}

run()
  .then(() => {
    console.log(`\nBattlepass anual e bônus: ${results.length} de ${results.length} verificações passaram.`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\nE2E DO BATTLEPASS ANUAL FALHOU: ${err.message}`);
    process.exit(1);
  });
