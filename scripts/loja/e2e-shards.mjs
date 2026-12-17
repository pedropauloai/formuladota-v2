// Ponta a ponta da loja de Shards (spec: docs/loja/shards.md) no servidor local, com o sandbox do Mercado Pago:
// com a chave desligada a /planos é só o Battlepass (inclusive para o admin); com ela ligada, compra um pacote no
// Pix e outro no cartão, o webhook credita uma vez só (mesmo chegando duas vezes), troca por partida na party e
// por um cosmético, o extrato mostra cada linha, e o arrependimento devolve o pacote não usado (estorno no sandbox
// e débito) e recusa o usado. Tira as capturas da /planos/shards em 1920x1080 e 3440x1440.
// O servidor local precisa ler a linha de teste da chave: SHARDS_FLAG_KEY=loja_shards_e2e (nunca a loja_shards de
// produção; pnpm loja:shards já sobe o servidor assim). Com outro servidor: node <scratchpad>/rodar-com-branch.mjs <clone> <cópia principal> scripts/loja/e2e-shards.mjs 3120 SHARDS_FLAG_KEY=loja_shards_e2e
// Tudo de teste: pedido is_test no sandbox, reserva da fila is_test, usuário criado e apagado no fim. Sai com código
// diferente de zero se qualquer verificação falhar. Nunca imprime credencial.

import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
import {
  BASE, acquireTestLock, buyerContext, checker, createTestBuyer, db, deleteTestUsers, env, releaseTestLock, sandboxCardPayment,
  startServer, stopServer, waitFor, webhook,
} from "./e2e-comum.mjs";

const RUN = randomUUID().slice(0, 8);
const EMAIL = `e2e.shards.${RUN}@formuladota.com.br`;
const NAME = `Shards E2E ${RUN}`;
const FLAG = "loja_shards_e2e";
const COSMETICO = "ring_tier_aprendiz";
const CAPTURAS = process.env.SHARDS_CAPTURAS ?? join(tmpdir(), "formuladota-capturas-shards");
// O servidor que o próprio roteiro sobe (sem LOJA_E2E_PORT) lê a linha de teste da chave, nunca a de produção.
process.env.SHARDS_FLAG_KEY = FLAG;
const { results, check } = checker();

const setFlag = (enabled) => db.from("feature_flags").upsert({ key: FLAG, enabled, label: "Loja de Shards, só o servidor local do e2e" }, { onConflict: "key" });
const saldoDe = async (id) => (await db.from("user_levels").select("current_shards, total_xp_earned").eq("user_id", id).single()).data;
const linhas = async (id) => (await db.from("progresso_extrato").select("origem, chave, shards, xp").eq("user_id", id).order("id")).data ?? [];

async function flagOff(page, buyer) {
  await setFlag(false);
  // Admin também não vê: a chave é autoritativa, sem "flag || admin".
  await db.from("profiles").update({ is_admin: true }).eq("id", buyer.id);
  await page.goto(`${BASE}/planos`);
  await page.locator("[data-bp-fora-de-venda], #bp-titulo").first().waitFor({ timeout: 120_000 });
  check("chave desligada: a /planos é só o Battlepass, inclusive para o admin", (await page.locator("[data-shards-loja]").count()) === 0);
  await db.from("profiles").update({ is_admin: false }).eq("id", buyer.id);
  await setFlag(true);
}

async function comprarNoPix(page, buyer) {
  await page.goto(`${BASE}/planos/shards`);
  await page.locator("[data-shards-loja]").waitFor({ timeout: 120_000 });
  check("chave de teste ligada: a loja de Shards aparece com o saldo zerado", (await page.locator("[data-shards-saldo='0']").count()) === 1);
  check("os três pacotes aprovados na tela", (await page.locator("[data-shards-pacote]").count()) === 3);
  await page.locator("[data-shards-pacote='pacote-1000'] [data-shards-comprar='pix']").click();
  await page.locator("[data-shards-pix]").waitFor({ timeout: 120_000 });
  const { data: order } = await db.from("store_orders").select("*").eq("user_id", buyer.id).eq("status", "pendente").single();
  check("Pix na página: pedido pendente de 1.000 Shards por R$ 10, de teste", order?.shards === 1000 && order.amount_cents === 1000 && order.payment_method === "pix" && !!order.mp_payment_id && order.is_test);
  await page.screenshot({ path: join(CAPTURAS, "planos-pix-1920.png") });
  return order;
}

async function pagar(page, order, shards, saldoEsperado) {
  const payment = await sandboxCardPayment(order.id, order.amount_cents / 100, EMAIL);
  check(`pagamento de teste de ${shards} Shards aprovado no sandbox`, payment.status === "approved", `status ${payment.status}`);
  check("webhook assinado aceito", (await webhook(payment.id, env.MP_WEBHOOK_SECRET)) === 200);
  check("webhook repetido aceito", (await webhook(payment.id, env.MP_WEBHOOK_SECRET)) === 200);
  await page.locator(`[data-shards-creditado='${shards}']`).waitFor({ timeout: 30_000 });
  const pacotes = (await linhas(order.user_id)).filter((l) => l.origem === "pacote" && l.chave === order.id);
  const conta = await saldoDe(order.user_id);
  check(`o pagamento credita ${shards} Shards uma vez só (webhook duas vezes)`, pacotes.length === 1 && pacotes[0].shards === shards && conta.current_shards === saldoEsperado, `${pacotes.length} linha(s), saldo ${conta.current_shards}`);
  check("pacote de Shards não dá XP", conta.total_xp_earned === 0);
  return payment;
}

async function comprarNoCartao(page, buyer) {
  await page.locator("[data-shards-pacote='pacote-2750'] [data-shards-comprar='cartao']").click();
  await page.locator("[data-shards-pendente='cartao']").waitFor({ timeout: 120_000 });
  const { data: order } = await db.from("store_orders").select("*").eq("user_id", buyer.id).eq("status", "pendente").single();
  check("cartão na página: pedido pendente de 2.750 Shards por R$ 25", order?.shards === 2750 && order.amount_cents === 2500 && order.payment_method === "cartao");
  return order;
}

async function trocarPartida(page, buyer) {
  await page.reload();
  await page.locator("[data-shards-saldo='3750']").waitFor({ timeout: 30_000 });
  const botao = page.locator("[data-shards-trocar='partida']");
  await botao.click();
  check("a troca pede o segundo toque", (await botao.getAttribute("data-armado")) === "1");
  await botao.click();
  await page.locator("[data-shards-recado='ok']").waitFor({ timeout: 30_000 });
  const { data: reserva } = await db.from("store_bookings").select("source, seats, queue_state, is_test, order_id").eq("user_id", buyer.id).single();
  const conta = await saldoDe(buyer.id);
  check("troca por partida: 1.500 Shards viram 1 partida na fila de teste", reserva?.source === "shards" && reserva.seats === 1 && reserva.queue_state === "aguardando" && reserva.is_test && reserva.order_id === null && conta.current_shards === 2250, `saldo ${conta.current_shards}`);
  const fila = await fetch(`${BASE}/api/party/fila`).then((r) => r.json());
  check("quem trocou aparece na fila da party pelo nome", (fila.queue ?? []).some((e) => e.name === NAME));
}

async function trocarCosmetico(page, buyer) {
  const botao = page.locator(`[data-shards-trocar='${COSMETICO}']`);
  await botao.click();
  await botao.click();
  await page.locator("[data-shards-recado='ok']").waitFor({ timeout: 30_000 });
  await page.locator(`[data-shards-cosmetico='${COSMETICO}'][data-estado='tem']`).waitFor({ timeout: 30_000 });
  const { data: posse } = await db.from("user_cosmetics").select("acquired_via, cosmetics!inner (slug)").eq("user_id", buyer.id).eq("cosmetics.slug", COSMETICO).maybeSingle();
  const conta = await saldoDe(buyer.id);
  check("troca por cosmético: o comum custa 1.000 e entra na coleção", posse?.acquired_via === "shards" && conta.current_shards === 1250, `saldo ${conta.current_shards}`);
  await page.goto(`${BASE}/colecao`);
  const cartao = page.locator("div", { hasText: "Aura Bronze" }).filter({ has: page.getByRole("button", { name: "Equipar" }) }).last();
  check("o cosmético trocado aparece para equipar na coleção, sem o nível", await cartao.isVisible());
}

/** A página rola dentro do <main> do shell: a captura longa rola e fotografa cada parte, sem encolher a janela. */
async function capturarRolando(page, nome) {
  const { altura, janela } = await page.evaluate(() => {
    const main = document.querySelector("[data-shards-loja]")?.closest("main");
    return { altura: main?.scrollHeight ?? 0, janela: main?.clientHeight ?? 0 };
  });
  const passo = Math.max(200, janela - 160);
  const partes = Math.max(1, Math.ceil((altura - janela) / passo) + 1);
  for (let i = 0; i < partes; i += 1) {
    await page.evaluate((y) => document.querySelector("[data-shards-loja]")?.closest("main")?.scrollTo(0, y), i * passo);
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(CAPTURAS, `${nome}-parte-${i + 1}.png`) });
  }
  return partes;
}

async function capturas(browser, buyer) {
  const feitas = [];
  // Computador primeiro (1920 e o monitor de 3440 do PPA); o celular só confere que nada quebra.
  for (const [w, h] of [[1920, 1080], [3440, 1440], [390, 844]]) {
    const ctx = await buyerContext(browser, buyer, { desktop: w > 400 });
    const page = await ctx.newPage();
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${BASE}/planos/shards`);
    await page.locator("[data-shards-loja]").waitFor({ timeout: 120_000 });
    await page.waitForTimeout(1500);
    feitas.push(`${w}: ${await capturarRolando(page, `planos-${w}x${h}`)} partes`);
    await ctx.close();
  }
  check("capturas da /planos/shards em 1920x1080, 3440x1440 e no celular", true, feitas.join(", "));
}

async function extrato(page) {
  await page.goto(`${BASE}/progresso`);
  await page.locator("[data-progresso-linha='pacote']").first().waitFor({ timeout: 120_000 });
  const pacotes = await page.locator("[data-progresso-linha='pacote']").count();
  const trocas = await page.locator("[data-progresso-linha='troca']").count();
  check("o extrato mostra os 2 pacotes e as 2 trocas", pacotes === 2 && trocas === 2, `${pacotes} pacotes, ${trocas} trocas`);
}

async function devolver(page, buyer, pix, cartao, pagamentoPix) {
  await page.goto(`${BASE}/planos/shards`);
  await page.locator("[data-shards-loja]").waitFor({ timeout: 120_000 });
  check("só o pacote não usado se devolve (o de 2.750 foi usado pelas trocas)", (await page.locator(`[data-shards-devolver='${pix.id}']`).count()) === 1 && (await page.locator(`[data-shards-devolver='${cartao.id}']`).count()) === 0);
  const { data: gasto } = await db.rpc("shards_devolver_pacote", { p_user_id: buyer.id, p_order_id: cartao.id });
  check("o banco recusa o pacote com os Shards já gastos", gasto?.ok === false && gasto?.motivo === "gasto");
  const botao = page.locator(`[data-shards-devolver='${pix.id}']`);
  await botao.click();
  await botao.click();
  await page.locator("[data-shards-recado-devolucao='ok']").waitFor({ timeout: 120_000 });
  const { data: pedido } = await db.from("store_orders").select("status").eq("id", pix.id).single();
  const devolvidas = (await linhas(buyer.id)).filter((l) => l.origem === "pacote_devolvido");
  const conta = await saldoDe(buyer.id);
  check("arrependimento: estorno no sandbox, pedido reembolsado e 1.000 Shards a menos", pedido?.status === "reembolsado" && devolvidas.length === 1 && devolvidas[0].shards === -1000 && conta.current_shards === 250, `${pedido?.status}, saldo ${conta.current_shards}`);
  const detalhe = await waitFor(async () => {
    const d = await fetch(`https://api.mercadopago.com/v1/payments/${pagamentoPix.id}`, { headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}` } }).then((r) => r.json());
    return d.status === "refunded" ? d : null;
  }, 30_000, 2000);
  check("o Mercado Pago (sandbox) mostra o pagamento devolvido", detalhe?.status === "refunded", detalhe?.status ?? "sem estorno");
  check("o aviso do estorno aceito", (await webhook(pagamentoPix.id, env.MP_WEBHOOK_SECRET)) === 200);
  const depois = await saldoDe(buyer.id);
  check("o aviso do estorno não tira os Shards de novo", depois.current_shards === 250 && (await linhas(buyer.id)).filter((l) => l.origem === "pacote_devolvido").length === 1);
  const soma = (await linhas(buyer.id)).reduce((s, l) => s + l.shards, 0);
  check("o extrato soma o saldo", soma === depois.current_shards, `${soma} = ${depois.current_shards}`);
}

async function cleanup(state) {
  if (state.userIds.length) await db.from("store_orders").update({ status: "expirado" }).eq("is_test", true).eq("status", "pendente").in("user_id", state.userIds);
  await deleteTestUsers(state.userIds);
  await db.from("feature_flags").delete().eq("key", FLAG);
  if (state.locked) await releaseTestLock(RUN);
}

async function run() {
  mkdirSync(CAPTURAS, { recursive: true });
  const server = await startServer();
  const state = { userIds: [], locked: false, page: null };
  let browser = null;
  try {
    await acquireTestLock(RUN);
    state.locked = true;
    const buyer = await createTestBuyer(EMAIL, NAME);
    state.userIds.push(buyer.id);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await (await buyerContext(browser, buyer, { desktop: true })).newPage();
    state.page = page;
    await flagOff(page, buyer);
    const pix = await comprarNoPix(page, buyer);
    const pagamentoPix = await pagar(page, pix, 1000, 1000);
    const cartao = await comprarNoCartao(page, buyer);
    await pagar(page, cartao, 2750, 3750);
    await trocarPartida(page, buyer);
    await trocarCosmetico(page, buyer);
    await extrato(page);
    await capturas(browser, buyer);
    await devolver(page, buyer, pix, cartao, pagamentoPix);
    state.page = null;
    const { data: producao } = await db.from("feature_flags").select("enabled").eq("key", "loja_shards").single();
    check("a chave loja_shards de produção continua desligada", producao?.enabled === false);
  } catch (err) {
    // A tela do momento da falha explica o que o roteiro viu.
    await state.page?.screenshot({ path: join(CAPTURAS, "falha.png") }).catch(() => undefined);
    throw err;
  } finally {
    await browser?.close().catch(() => undefined);
    await cleanup(state).catch((err) => console.error("limpeza falhou:", err.message));
    stopServer(server);
  }
}

run()
  .then(() => {
    console.log(`\nLoja de Shards: ${results.length} de ${results.length} verificações passaram.`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\nE2E DOS SHARDS FALHOU: ${err.message}`);
    process.exit(1);
  });
