// pnpm sala:endereco: o link de cada canal leva o nome dele (migration 207, R23 da spec). Com dois canais de
// teste ("Geral E2E <rodada>", de texto, e "Party E2E <rodada>", de voz), um jogador maior de 18 confere:
// o código do canal leva ao nome, com o resto do link; a coluna marca o canal aberto e linka pelo nome; o
// "Copiar link" do botão direito copia o nome; renomear o canal muda o endereço e o código continua valendo;
// o nome antigo deixa de existir. Não usa a voz, então roda sem as chaves do Realtime.
// Sobe o servidor local com SALA_FLAG_KEY=sala_voz_e2e (a linha de teste da flag, nunca a sala_voz de
// produção) ou usa o de LOJA_E2E_PORT, que precisa ter subido assim. Tudo de teste, criado e apagado aqui.
// Sai com código diferente de zero se qualquer verificação falhar. Nunca imprime credencial.

import { randomBytes } from "node:crypto";
import { chromium } from "playwright-core";
import { BASE, buyerContext, checker, createTestBuyer, db, deleteTestUsers, startServer, stopServer, waitFor } from "../loja/e2e-comum.mjs";

process.env.SALA_FLAG_KEY = "sala_voz_e2e";
const FLAG = process.env.SALA_FLAG_KEY;
const RUN = randomBytes(3).toString("hex");
const { results, check } = checker();

async function canal(owner, tipo, titulo, posicao) {
  const { data, error } = await db
    .from("voice_rooms")
    .insert({
      kind: tipo === "texto" ? "texto" : "palco", title: titulo, owner_id: owner.id, max_members: tipo === "texto" ? 200 : 5,
      voice_mode: tipo === "texto" ? "palco" : "livre", channel_position: posicao, closes_at: "2100-01-01T00:00:00.000Z", is_test: true,
    })
    .select("id, slug")
    .single();
  if (error) throw new Error(`canal de teste: ${error.message}`);
  await db.from("voice_room_members").insert({ room_id: data.id, user_id: owner.id, role: "dono", joined_via: "dono" });
  return data;
}

async function adulto(user) {
  const { error } = await db.from("user_age_confirmations").insert({ user_id: user.id, terms_version: "sala-1" });
  if (error) throw new Error(`marcação de 18 anos de teste: ${error.message}`);
}

const caminho = (page) => {
  const u = new URL(page.url());
  return `${u.pathname}${u.search}`;
};

async function codigoLevaAoNome(page, texto) {
  await page.goto(`${BASE}/sala/${texto.id}?origem=teste`);
  const foi = await waitFor(() => (caminho(page) === `/sala/${texto.slug}?origem=teste` ? true : null), 60_000);
  check("o código do canal leva ao nome dele, com o resto do link", foi === true, caminho(page));
  await page.locator(`[data-canal="${texto.id}"][aria-current="page"]`).waitFor({ timeout: 30_000 });
  check("pelo nome, a coluna marca o canal aberto", true);
}

async function colunaENome(page, texto, party) {
  const href = (await page.locator(`[data-canal="${party.id}"]`).getAttribute("href")) ?? "";
  check("a coluna linka o canal de voz pelo nome", href.endsWith(`/sala/${party.slug}?entrar=1`), href);
  await page.locator(`[data-canal="${texto.id}"]`).click({ button: "right" });
  await page.locator('[data-canal-menu="canal-copiar-link"]').click();
  const copiado = await waitFor(() => page.evaluate(() => navigator.clipboard.readText()).then((t) => (t ? t : null), () => null), 10_000);
  check("o \"Copiar link\" do botão direito copia o endereço pelo nome", copiado === `${BASE}/sala/${texto.slug}`, copiado ?? "nada");
}

async function renomear(page, texto) {
  const { data, error } = await db.from("voice_rooms").update({ title: `Recados E2E ${RUN}` }).eq("id", texto.id).select("slug").single();
  if (error) throw new Error(`renomear o canal de teste: ${error.message}`);
  check("renomear o canal muda o endereço", data.slug === `recados-e2e-${RUN}`, data.slug);
  await page.goto(`${BASE}/sala/${texto.id}`);
  const foi = await waitFor(() => (caminho(page) === `/sala/${data.slug}` ? true : null), 60_000);
  check("o código continua valendo e leva ao nome novo", foi === true, caminho(page));
  // Pela mesma sessão do navegador, sem seguir redirecionamento: o nome antigo não é de sala nenhuma.
  const antigo = await page.request.get(`${BASE}/sala/${texto.slug}`, { maxRedirects: 0 });
  check("o nome antigo deixa de levar ao canal", antigo.status() === 404, String(antigo.status()));
}

async function run() {
  const server = await startServer();
  const state = { users: [], rooms: [], flag: undefined };
  let browser = null;
  try {
    state.flag = (await db.from("feature_flags").select("enabled").eq("key", FLAG).maybeSingle()).data;
    const { error: flagError } = await db.from("feature_flags").upsert({ key: FLAG, enabled: true, label: "Sala de voz, só o servidor local do e2e" }, { onConflict: "key" });
    if (flagError) throw new Error(`flag do e2e: ${flagError.message}`);
    const dono = await createTestBuyer(`sala.e2e.endereco.dono.${RUN}@formuladota.com.br`, `Dono Endereco ${RUN}`);
    const jogador = await createTestBuyer(`sala.e2e.endereco.${RUN}@formuladota.com.br`, `Jogador Endereco ${RUN}`);
    state.users.push(dono.id, jogador.id);
    await adulto(jogador);
    const texto = await canal(dono, "texto", `Geral E2E ${RUN}`, 10);
    const party = await canal(dono, "voz", `Party E2E ${RUN}`, 20);
    state.rooms.push(texto.id, party.id);
    check("o canal novo ganha o endereço pelo nome, sem acento e em minúsculas", texto.slug === `geral-e2e-${RUN}` && party.slug === `party-e2e-${RUN}`, `${texto.slug} ${party.slug}`);
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const ctx = await buyerContext(browser, jogador, { desktop: true });
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
    const page = await ctx.newPage();
    await codigoLevaAoNome(page, texto);
    await colunaENome(page, texto, party);
    await renomear(page, texto);
  } finally {
    await browser?.close().catch(() => undefined);
    if (state.rooms.length) {
      await db.from("voice_room_members").delete().in("room_id", state.rooms);
      await db.from("voice_rooms").delete().in("id", state.rooms);
    }
    if (state.flag) await db.from("feature_flags").update({ enabled: state.flag.enabled }).eq("key", FLAG);
    else await db.from("feature_flags").delete().eq("key", FLAG);
    await deleteTestUsers(state.users).catch(() => undefined);
    stopServer(server);
  }
}

run()
  .then(() => {
    console.log(`\nEndereço da sala: ${results.length} de ${results.length} verificações passaram.`);
    process.exit(0);
  })
  .catch((err) => {
    console.error(`\nE2E DO ENDEREÇO DA SALA FALHOU: ${err.message}`);
    process.exit(1);
  });
