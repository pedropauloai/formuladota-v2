// pnpm admin:painel: a visão geral do admin e a auditoria de compras (migrations 208 e 230) com pedidos de
// teste conhecidos. A doação convertida em partidas fica fora da receita e do que a pessoa pagou. Um admin de teste confere na visão geral (?testes=1): a receita de hoje é a que o banco soma,
// a mentoria vendida no serviço, o comprador entre os que mais pagaram, as pendências (aviso não entregue,
// sem entrega, Pix aberto, fila) e as abas do período; e na auditoria: a pessoa com o que pagou e o saldo,
// os pedidos e o extrato ao abrir a linha, quem não pagou só com "Incluir quem não pagou", o Pix aberto no
// filtro e a busca pelo código do pagamento. Depois tira as capturas em 1920x1080 e em 3440x1440 (de teste
// e com os dados reais) na pasta de PAINEL_CAPTURAS. Tudo de teste, criado e apagado aqui. Sai com código
// diferente de zero se qualquer verificação falhar. Nunca imprime credencial.

import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { BASE, acquireTestLock, buyerContext, checker, createTestBuyer, db, deleteTestUsers, releaseTestLock, resetTestQueue, startServer, stopServer, waitFor } from "../loja/e2e-comum.mjs";

const RUN = randomBytes(3).toString("hex");
const SHOTS = process.env.PAINEL_CAPTURAS ?? join(tmpdir(), "painel-capturas");
const { results, check } = checker();
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const reais = (cents) => BRL.format(cents / 100).replace(/\s/g, " ");
const antes = (min) => new Date(Date.now() - min * 60_000).toISOString();
const codigoMp = () => String(8_000_000_000 + Math.floor(Math.random() * 999_999_999));

async function produto(slug) {
  const { data, error } = await db.from("store_products").select("id, title, store_product_variants (id, display_order)").eq("slug", slug).single();
  if (error) throw new Error(`produto ${slug}: ${error.message}`);
  const [variante] = [...data.store_product_variants].sort((a, b) => a.display_order - b.display_order);
  return { product_id: data.id, product_title: data.title, variant_id: variante.id };
}

async function pedido(state, campos) {
  const { data, error } = await db.from("store_orders").insert({ payment_method: "pix", is_test: true, ...campos }).select("id").single();
  if (error) throw new Error(`pedido de teste: ${error.message}`);
  state.orders.push(data.id);
  return data.id;
}

/** Quem pagou: 3 partidas (com aviso) e uma mentoria (sem aviso e sem entrega); o outro só gerou Pix. */
async function semear(state, comprador, outro) {
  const festa = await produto("vaga-na-party");
  const mentoria = await produto("mentoria");
  const dele = { user_id: comprador.id, buyer_name: comprador.name, buyer_email: comprador.email };
  const party = await pedido(state, { ...festa, ...dele, variant_label: "3 partidas", amount_cents: 4500, quantity: 3, status: "pago", created_at: antes(90), paid_at: antes(89), notified_at: antes(88), mp_payment_id: codigoMp() });
  state.codigoMentoria = codigoMp();
  await pedido(state, { ...mentoria, ...dele, variant_label: "1 hora", amount_cents: 15000, quantity: 1, payment_method: "cartao", status: "pago", created_at: antes(60), paid_at: antes(59), mp_payment_id: state.codigoMentoria });
  const doOutro = { ...festa, user_id: outro.id, buyer_name: outro.name, buyer_email: outro.email, variant_label: "1 partida", amount_cents: 1500, quantity: 1 };
  state.pendente = await pedido(state, { ...doOutro, status: "pendente", created_at: antes(5), pix_expires_at: new Date(Date.now() + 30 * 60_000).toISOString() });
  await pedido(state, { ...doOutro, status: "expirado", created_at: antes(120) });
  const { data: fila } = await db.from("store_live_sessions").select("id").eq("is_test", true).eq("status", "fila").maybeSingle();
  if (!fila) throw new Error("sem a fila aberta de teste");
  const { data: reserva, error } = await db
    .from("store_bookings")
    .insert({ order_id: party, product_id: festa.product_id, kind: "live", starts_at: antes(1), ends_at: new Date(Date.now() + 4 * 3600_000).toISOString(), live_session_id: fila.id, seats: 3, matches_played: 1, status: "confirmado", is_test: true, queue_state: "aguardando", user_id: comprador.id, source: "pedido", modo: "partidas" })
    .select("id")
    .single();
  if (error) throw new Error(`reserva de teste: ${error.message}`);
  state.bookings.push(reserva.id);
  const { error: jogouErro } = await db.from("party_participacoes").insert({ user_id: comprador.id, kind: "jogou", played_at: antes(30), booking_id: reserva.id, is_test: true });
  if (jogouErro) throw new Error(`partida de teste: ${jogouErro.message}`);
}

/** Doação da live que o PPA converteu em partidas (Pix de fora com origem doacao): não é venda. */
async function semearDoacao(state, doador) {
  const festa = await produto("vaga-na-party");
  await pedido(state, { ...festa, user_id: doador.id, buyer_name: doador.name, buyer_email: doador.email, variant_label: "41 partidas", amount_cents: 50000, paid_amount_cents: 50000, quantity: 41, payment_method: "pix_fora", status: "pago", created_at: antes(40), paid_at: antes(40), notified_at: antes(40), details: { origem: "doacao" } });
}

async function visaoGeral(page, comprador, doador) {
  await page.goto(`${BASE}/admin/dashboard?periodo=hoje&testes=1`);
  const hero = page.locator("[data-painel-receita]");
  await hero.waitFor({ timeout: 90_000 });
  const agora = new Date();
  const meiaNoite = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate() - (agora.getUTCHours() < 3 ? 1 : 0)) + 3 * 3600_000);
  const { data: vendas } = await db.rpc("admin_painel_vendas", { p_desde: meiaNoite.toISOString(), p_ate: new Date().toISOString(), p_teste: true });
  check("a receita de hoje é a que o banco soma", (await hero.innerText()).trim() === reais(vendas.receita_cents), `${await hero.innerText()} / ${reais(vendas.receita_cents)}`);
  const mentoria = vendas.por_servico.find((s) => s.slug === "mentoria");
  const linha = await page.locator('[data-painel-servico="mentoria"]').innerText();
  check("a mentoria vendida aparece no serviço", mentoria.pedidos >= 1 && linha.includes(reais(mentoria.receita_cents)), linha.replace(/\s+/g, " "));
  check("quem comprou aparece entre os que mais pagaram", (await page.locator(`[data-painel-comprador="${comprador.id}"]`).count()) === 1);
  const doacao = await page.locator("[data-painel-doacoes]").getAttribute("data-painel-doacoes").catch(() => null);
  check("a doação aparece à parte, com o valor do banco", vendas.doacoes >= 1 && vendas.doacoes_cents >= 50000 && doacao === String(vendas.doacoes_cents), `${doacao} / ${vendas.doacoes_cents}`);
  check("quem só doou não entra entre os que mais pagaram", (await page.locator(`[data-painel-comprador="${doador.id}"]`).count()) === 0);
  for (const chave of ["sem_aviso", "sem_entrega", "fila", "pix_aberto"]) {
    check(`a pendência ${chave} aparece`, (await page.locator(`[data-painel-pendencia="${chave}"]`).count()) === 1);
  }
  await page.getByRole("link", { name: "7 dias" }).click();
  const foi = await waitFor(() => page.url().includes("periodo=7d"), 30_000, 300);
  await page.locator('[data-painel="7d"]').waitFor({ timeout: 60_000 });
  check("a aba do período troca o período", !!foi && (await page.getByRole("link", { name: "7 dias" }).getAttribute("aria-current")) === "page");
}

async function auditoria(page, state, comprador, outro, doador) {
  await page.goto(`${BASE}/admin/loja/compras?testes=1`);
  const linha = page.locator(`[data-compra-pessoa="${comprador.id}"]`);
  await linha.waitFor({ timeout: 90_000 });
  const texto = (await linha.innerText()).replace(/\s+/g, " ");
  check("a pessoa mostra o que pagou e o saldo", texto.includes(reais(19500)) && texto.includes("saldo 2"), texto);
  await linha.getByRole("button").first().click();
  await linha.locator("[data-compra-pedidos] [data-compra-pedido]").first().waitFor({ timeout: 10_000 });
  check("aberta, a linha mostra os dois pedidos", (await linha.locator("[data-compra-pedidos] [data-compra-pedido]").count()) === 2);
  const extrato = await waitFor(async () => {
    const t = await linha.locator("[data-compra-extrato]").innerText();
    return t.includes("Carregando") ? null : t;
  }, 30_000, 500);
  check("aberta, a linha mostra o extrato da party", !!extrato && /3 partidas/.test(extrato), (extrato ?? "").replace(/\s+/g, " ").slice(0, 120));
  const doou = page.locator(`[data-compra-pessoa="${doador.id}"]`);
  const textoDoou = (await doou.innerText().catch(() => "")).replace(/\s+/g, " ");
  check("quem só doou aparece com o pago zerado e a doação à parte", textoDoou.includes(reais(0)) && textoDoou.includes(`+ ${reais(50000)} doação`) && textoDoou.includes("41 por doação"), textoDoou);
  const totais = (await page.locator("[data-compras-totais]").innerText()).replace(/\s+/g, " ");
  check("os totais mostram a doação fora do pago", totais.includes("em doações, fora do pago"), totais);
  await page.locator("[data-compras-busca]").fill(outro.email);
  check("quem só gerou Pix fica fora por padrão", (await page.locator(`[data-compra-pessoa="${outro.id}"]`).count()) === 0);
  await page.locator("[data-compras-todos]").check();
  check("com 'Incluir quem não pagou', a busca acha pelo e-mail", (await page.locator(`[data-compra-pessoa="${outro.id}"]`).count()) === 1);
  await page.goto(`${BASE}/admin/loja/compras?testes=1&aba=pedidos&status=pendente`);
  await page.locator("[data-compras-pedidos]").waitFor({ timeout: 90_000 });
  check("o Pix aberto aparece no filtro de quem não pagou ainda", (await page.locator(`[data-compra-pedido="${state.pendente}"]`).count()) === 1);
  await page.locator('[data-compras-status="todos"]').click();
  await page.locator("[data-compras-busca]").fill(state.codigoMentoria);
  check("a busca pelo código do Mercado Pago acha o pedido", (await page.locator("[data-compras-pedidos] [data-compra-pedido]").count()) === 1);
}

/** A página rola dentro do invólucro do site, não no documento: captura e rola até o fim, sem encolher a janela. */
async function rolarECapturar(page, nome) {
  for (let parte = 1; parte <= 4; parte += 1) {
    await page.screenshot({ path: join(SHOTS, `${nome}-${parte}.png`) });
    const andou = await page.evaluate(() => {
      let el = document.querySelector("[data-painel], [data-compras]")?.parentElement ?? null;
      while (el && !(el.scrollHeight > el.clientHeight + 4 && getComputedStyle(el).overflowY !== "visible")) el = el.parentElement;
      const rolador = el ?? document.scrollingElement;
      const antes = rolador.scrollTop;
      rolador.scrollTop += Math.round(rolador.clientHeight * 0.85);
      return rolador.scrollTop !== antes;
    });
    if (!andou) return;
    await page.waitForTimeout(400);
  }
}

async function capturas(browser, admin, largura, altura) {
  const ctx = await buyerContext(browser, admin, { desktop: true });
  const page = await ctx.newPage();
  await page.setViewportSize({ width: largura, height: altura });
  for (const [nome, url] of [
    ["visao-geral-teste", "/admin/dashboard?periodo=hoje&testes=1"],
    ["visao-geral-real", "/admin/dashboard"],
    ["compras-real", "/admin/loja/compras?busca="],
  ]) {
    await page.goto(`${BASE}${url}`);
    await page.locator("[data-painel], [data-compras]").first().waitFor({ timeout: 90_000 });
    const primeira = page.locator("[data-compra-pessoa] > button").first();
    if ((await primeira.count()) > 0) await primeira.click();
    await page.waitForTimeout(1500);
    await rolarECapturar(page, `${nome}-${largura}`);
  }
  await ctx.close();
}

async function run() {
  mkdirSync(SHOTS, { recursive: true });
  const server = await startServer();
  const state = { users: [], orders: [], bookings: [] };
  let browser = null;
  try {
    await acquireTestLock(RUN);
    state.locked = true;
    await resetTestQueue();
    const admin = await createTestBuyer(`e2e.painel.admin.${RUN}@formuladota.com.br`, `Gestor Painel ${RUN}`);
    state.users.push(admin.id);
    await db.from("profiles").update({ is_admin: true }).eq("id", admin.id);
    const comprador = await createTestBuyer(`e2e.painel.${RUN}@formuladota.com.br`, `Comprador Painel ${RUN}`);
    const outro = await createTestBuyer(`e2e.painel.pix.${RUN}@formuladota.com.br`, `Pix Painel ${RUN}`);
    const doador = await createTestBuyer(`e2e.painel.doacao.${RUN}@formuladota.com.br`, `Doador Painel ${RUN}`);
    state.users.push(comprador.id, outro.id, doador.id);
    await semear(state, comprador, outro);
    await semearDoacao(state, doador);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await (await buyerContext(browser, admin, { desktop: true })).newPage();
    await visaoGeral(page, comprador, doador);
    await auditoria(page, state, comprador, outro, doador);
    await capturas(browser, admin, 1920, 1080);
    await capturas(browser, admin, 3440, 1440);
    console.log(`Capturas em ${SHOTS}`);
  } finally {
    await browser?.close().catch(() => undefined);
    if (state.bookings.length) {
      await db.from("party_participacoes").delete().in("booking_id", state.bookings);
      await db.from("store_bookings").delete().in("id", state.bookings);
    }
    if (state.orders.length) await db.from("store_orders").delete().in("id", state.orders);
    await deleteTestUsers(state.users).catch(() => undefined);
    if (state.locked) await releaseTestLock(RUN);
    stopServer(server);
  }
}

run()
  .then(() => {
    console.log(`\nPainel do admin: ${results.length} de ${results.length} verificações passaram.`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\nE2E DO PAINEL DO ADMIN FALHOU: ${err.message}`);
    process.exit(1);
  });
