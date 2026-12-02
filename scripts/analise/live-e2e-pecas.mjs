// Peças do roteiro da análise na live (live-e2e.mjs): a chave de teste, o assinante de teste com a conta pública, a
// captura da confirmação aberta nas duas telas, o navegador com a sessão da pessoa (a chave pública do site, como o
// navegador de verdade) e a limpeza do que é de teste.

import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { BASE, STEAM_BASE, buyerContext, db, deleteTestUsers, env } from "../loja/e2e-comum.mjs";

const FLAG = "minhas_partidas_e2e";

export const setFlag = (enabled) => db.from("feature_flags").upsert({ key: FLAG, enabled, label: "Minhas partidas, só o servidor local do e2e" }, { onConflict: "key" });

export async function pedidosDe(userId) {
  const { data } = await db.from("analise_live_pedidos").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  return data ?? [];
}

export async function vincularConta(userId, conta) {
  const steamId = String(STEAM_BASE + BigInt(conta));
  const { data: dono } = await db.from("steam_links").select("user_id").eq("steam_id_64", steamId).maybeSingle();
  if (dono) throw new Error(`a conta ${conta} já está vinculada a alguém do site: escolha outra em ANALISE_CONTA`);
  const { error } = await db.from("steam_links").update({ steam_id_64: steamId }).eq("user_id", userId);
  if (error) throw new Error(`vincular a conta pública: ${error.message}`);
}

/** Battlepass de teste de 30 dias, sem pagamento: a janela da análise é a da própria assinatura. */
export async function assinar(userId) {
  const fim = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();
  const { error } = await db.from("subscriptions").insert({ user_id: userId, status: "authorized", tier: "battlepass", provider: "pix", is_test: true, started_at: new Date().toISOString(), next_payment_date: fim });
  if (error) throw new Error(`Battlepass de teste: ${error.message}`);
}

/** A confirmação do pedido aberta, com a linha escrita, nas duas telas do PPA (fecha sem pedir). */
export async function capturarDialogo(browser, user, id, pasta) {
  for (const [w, h] of [
    [1920, 1080],
    [3440, 1440],
  ]) {
    const ctx = await buyerContext(browser, user, { desktop: true });
    const page = await ctx.newPage();
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${BASE}/minhas-partidas`);
    await page.locator(`[data-pedir-live='${id}']`).click({ timeout: 120_000 });
    await page.locator(`[data-live-dialogo='${id}']`).waitFor({ timeout: 30_000 });
    await page.locator("[data-live-nota]").fill("olha a minha rota até os 10");
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(pasta, `live-dialogo-${w}x${h}.png`) });
    await ctx.close();
  }
  console.log("capturas de live-dialogo: 1920x1080 e 3440x1440");
}

/** O banco como o navegador da pessoa o vê: a chave pública do site e a sessão dela. */
export async function navegadorDe(user) {
  const nav = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { error } = await nav.auth.signInWithPassword({ email: user.email, password: user.password });
  if (error) throw new Error(`login de teste ${user.name}: ${error.message}`);
  return nav;
}

/** Apaga os usuários de teste (os pedidos e as ranked deles vão junto), as ranked sem dono e a chave de teste. */
export async function limparTeste(users) {
  const ids = users.length ? ((await db.from("minhas_partidas").select("dota_match_id").in("user_id", users)).data ?? []).map((r) => Number(r.dota_match_id)) : [];
  await deleteTestUsers(users);
  const { data: comDono } = ids.length ? await db.from("minhas_partidas").select("dota_match_id").in("dota_match_id", ids) : { data: [] };
  const restam = new Set((comDono ?? []).map((r) => Number(r.dota_match_id)));
  const orfas = ids.filter((id) => !restam.has(id));
  if (orfas.length) {
    await db.storage.from("ranked-partidas").remove(orfas.map((id) => `${id}.json.gz`));
    await db.from("ranked_partidas").delete().in("dota_match_id", orfas);
  }
  await db.from("feature_flags").delete().eq("key", FLAG);
  const { count } = users.length ? await db.from("analise_live_pedidos").select("id", { count: "exact", head: true }).in("user_id", users) : { count: 0 };
  return { orfas: orfas.length, pedidos: count ?? 0 };
}
