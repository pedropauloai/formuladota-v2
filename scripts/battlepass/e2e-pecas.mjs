// Peças do e2e do Battlepass (e2e-anual.mjs): as linhas de teste no banco, o pagamento aprovado no sandbox do Mercado
// Pago, a leitura da API dele e o preço como a página mostra. Nunca imprime credencial. Importar depois de e2e-comum.mjs (que confere a credencial).

import { randomUUID } from "node:crypto";
import { db, env } from "../loja/e2e-comum.mjs";

/** As assinaturas de teste da pessoa, a mais nova primeiro. */
export const subOf = async (userId) =>
  (await db.from("subscriptions").select("*").eq("user_id", userId).eq("is_test", true).order("created_at", { ascending: false })).data ?? [];

/** Os pagamentos da pessoa, o mais velho primeiro. */
export const paymentsOf = async (userId) =>
  (await db.from("subscription_payments").select("*").eq("user_id", userId).order("created_at", { ascending: true })).data ?? [];

/** As linhas do bônus do Battlepass no extrato da pessoa. */
export const bonusLines = async (userId) =>
  (await db.from("progresso_extrato").select("chave, shards, xp, descricao").eq("user_id", userId).eq("origem", "battlepass")).data ?? [];

/** "899,00": o valor com centavos, como o aviso do Discord mostra. */
export const reais = (cents) => `${(cents / 100).toFixed(2).replace(".", ",")}`;

/** O preço como a página mostra: sem ",00" quando é inteiro (formatPrice). */
export const vitrine = (cents) => (cents % 100 === 0 ? `R$ ${cents / 100}` : `R$ ${reais(cents)}`);

/** Aprova no sandbox com cartão de teste, na referência do Pix (o Pix de teste não se aprova sozinho). */
export async function sandboxApprove(reference, amount, email) {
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

/** Leitura (e o cancelamento) de uma assinatura na API do Mercado Pago, com a credencial de teste. */
export async function mp(path, init = {}) {
  const response = await fetch(`https://api.mercadopago.com${path}`, { ...init, headers: { Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  return response.json();
}

/** Contexto logado com novas tentativas: o login de teste do Supabase às vezes volta vazio quando vários testes entram seguidos. */
export async function contextoLogado(buyerContext, browser, buyer, options, tentativas = 3) {
  for (let i = 1; ; i += 1) {
    try {
      return await buyerContext(browser, buyer, options);
    } catch (err) {
      if (i >= tentativas) throw err;
      console.log(`login de teste falhou (${err.message}); de novo em 30 s`);
      await new Promise((r) => setTimeout(r, 30_000));
    }
  }
}

/** Toca no Pix do plano e espera o QR; quando o sandbox não gera o Pix, a página mostra o erro e o teste toca de novo. */
export async function gerarPix(page, plano, tentativas = 3) {
  for (let i = 1; i <= tentativas; i += 1) {
    await page.locator(`[data-bp-pagar-pix='${plano}']`).first().click();
    const qr = page.locator(`[data-bp-pix='${plano}']`).first();
    const erro = page.locator("#assinar [role=alert]").first();
    await Promise.race([qr.waitFor({ timeout: 60_000 }), erro.waitFor({ timeout: 60_000 })]).catch(() => undefined);
    if (await qr.isVisible().catch(() => false)) return;
    console.log(`o sandbox não gerou o Pix ${plano} (tentativa ${i}); de novo em 10 s`);
    await page.waitForTimeout(10_000);
  }
  throw new Error(`o sandbox não gerou o Pix ${plano}`);
}
