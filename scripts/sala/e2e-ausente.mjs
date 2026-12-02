// Parte do Ausente do e2e (R25, pedido do PPA em 02/12/2026), com o tempo curto do servidor local (SALA_AUSENTE_MS,
// que produção ignora): quem fica calado num canal de voz da árvore recebe o aviso no último terço do tempo e vai
// sozinho para o Ausente, que fica no fim da árvore; quem fala e quem compartilha a tela calado continuam no canal e
// nem recebem o aviso; no Ausente não sai nem chega mídia (sem sessão no SFU); "Voltar para" leva de volta ao canal,
// com a voz no ar; e a pessoa só move a si mesma, só para o Ausente. Capturas em 1920x1080 e 3440x1440 (pasta em
// SALA_AUSENTE_CAPTURAS). Quem fala roda num Chrome à parte, com a fala falsa (fala-falsa.mjs).

import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { chromeQueFala } from "./fala-falsa.mjs";

const s = await import("./e2e-comum.mjs");
const { BASE, db, waitFor, sleep } = s;

const CAPTURAS = process.env.SALA_AUSENTE_CAPTURAS ?? join(tmpdir(), "formuladota-e2e-ausente");
const AVISO = "[data-painel-voz-ausente-aviso]";

const naPagina = async (page, sel, ms = 20_000) => !!(await page.locator(sel).first().waitFor({ timeout: ms }).then(() => true).catch(() => false));
const caminho = (page) => new URL(page.url()).pathname;

/** Entra no canal pelo botão e devolve a resposta da entrada (traz o tempo do Ausente que o servidor usa). */
async function entrarNoCanal(ctx, canalId, quem, tela = null) {
  const page = await ctx.newPage();
  if (tela) await page.setViewportSize(tela);
  s.instrument(page, quem);
  await page.goto(`${BASE}/sala/${canalId}`);
  await page.locator("[data-sala-entrar]").waitFor({ timeout: 60_000 });
  await page.locator('[data-sala-checagem="carregando"]').waitFor({ state: "detached", timeout: 10_000 }).catch(() => null);
  const resposta = page.waitForResponse((r) => /\/api\/sala\/[^/]+\/entrar$/.test(new URL(r.url()).pathname) && r.request().method() === "POST", { timeout: 60_000 });
  await page.locator("[data-sala-entrar]").click({ timeout: 60_000 });
  const entrada = await (await resposta).json();
  await page.locator('[data-sala-fase="na_sala"]').waitFor({ timeout: 30_000 });
  return { page, entrada, desde: Date.now() };
}

/** Anota na própria página se o aviso do Ausente apareceu alguma vez (olhando a cada 200 ms). */
const vigiarAviso = (page) =>
  page.evaluate((sel) => {
    window.__vizAviso = false;
    window.setInterval(() => {
      if (document.querySelector(sel)) window.__vizAviso = true;
    }, 200);
  }, AVISO);
const viuAviso = (page) => page.evaluate(() => window.__vizAviso === true);

async function membroNa(roomId, userId) {
  const { data } = await db.from("voice_room_members").select("last_seen_at, moved_to").eq("room_id", roomId).eq("user_id", userId).maybeSingle();
  return data;
}
const presente = (m) => !!m?.last_seen_at && Date.now() - new Date(m.last_seen_at).getTime() < 30_000;

async function compartilharCalado(page) {
  await page.locator('[data-sala-tela="compartilhar"]:not([disabled])').click({ timeout: 30_000 });
  await page.locator('[data-sala-qualidade="leve"]').check();
  await page.locator("[data-sala-qualidade-confirmar]").click();
}

/** Quem fica calado: o aviso aparece no último terço do tempo, e depois a ida ao Ausente, sozinha, pela página dele. */
async function avisoEIda(check, x, c, nome, capturaAviso) {
  const { page, entrada, desde } = x;
  const aviso = await waitFor(async () => (await page.locator(AVISO).count()) > 0, entrada.ausenteMs + 20_000, 200);
  const avisoEm = Date.now() - desde;
  const texto = aviso ? await page.locator(AVISO).first().innerText() : "";
  if (aviso) await page.screenshot({ path: join(CAPTURAS, capturaAviso) });
  const naHora = avisoEm >= entrada.ausenteMs - entrada.avisoMs - 3_000;
  check(`${nome}: calado no canal, recebe o aviso numa linha no último terço do tempo, e não antes`, !!aviso && naHora && /Ausente em \d+ s\. Fale para ficar\./.test(texto), `aviso em ${avisoEm} ms (${texto})`);
  const foi = await waitFor(async () => caminho(page) === `/sala/${c.ausente.slug}` && (await page.locator('[data-sala-fase="na_sala"] [data-sala-ausente]').count()) > 0, entrada.ausenteMs + 30_000, 200);
  const idaEm = Date.now() - desde;
  check(`${nome}: depois do aviso vai sozinho para o Ausente, e a página dele vai junto`, !!foi && idaEm >= entrada.ausenteMs - 1_000 && idaEm > avisoEm, `ida em ${idaEm} ms, ${caminho(page)}`);
  return !!foi;
}

/** No Ausente não sai nem chega mídia: o SFU recusa a sessão, não há sessão aberta nem bytes de áudio chegando. */
async function semMidia(check, t, c, page) {
  const rtc = await s.apiPost(page, `/api/sala/${c.ausente.id}/rtc/sessions/new`, {});
  const bytes = async () => Number((await page.locator("[data-sala-fase]").first().getAttribute("data-audio-bytes")) ?? -1);
  const antes = await bytes();
  await sleep(6_000);
  const depois = await bytes();
  const { count } = await db.from("voice_room_sessions").select("id", { count: "exact", head: true }).eq("room_id", c.ausente.id);
  const noCanal = await s.openSessionOf(c.livre.id, t.calado.id);
  check(
    "no Ausente não sai nem chega mídia: o SFU recusa a sessão, nenhuma sessão abre e nenhum byte de áudio chega",
    rtc.status === 403 && rtc.body.errorCode === "sala_sem_midia" && count === 0 && noCanal === null && antes === 0 && depois === 0,
    `HTTP ${rtc.status} ${rtc.body.errorCode}, ${count} sessão(ões) no Ausente, sessão no canal ${noCanal ?? "fechada"}, áudio ${antes} -> ${depois} bytes`
  );
  const mudo = await naPagina(page, `[data-sala-quadro="${t.calado.id}"] [aria-label="Microfone desligado"]`, 15_000);
  const naLista = await naPagina(page, `[data-canal-item="${c.ausente.id}"] [data-sala-membro="${t.calado.id}"]`, 15_000);
  const semPalco = (await page.locator("[data-sala-grupo]").count()) === 0;
  check(
    "no Ausente a pessoa aparece com o microfone desligado, numa lista só (sem palco nem plateia), sem botão de microfone nem de tela",
    mudo && naLista && semPalco && (await page.locator("[data-sala-mudo], [data-sala-tela]").count()) === 0
  );
}

/** Na árvore de quem ficou no canal, o Ausente é o último item, com quem foi para lá debaixo dele. */
async function naArvore(check, t, c, page) {
  const ultimo = await waitFor(async () => {
    const secoes = await page.locator("[data-canais] [data-canais-categoria]").evaluateAll((els) => els.map((e) => e.getAttribute("data-canais-categoria")));
    return secoes.at(-1) === "ausente" && (await page.locator(`[data-canal-item="${c.ausente.id}"] [data-canal-pessoa="${t.calado.id}"]`).count()) > 0;
  }, 30_000);
  check("o Ausente aparece no fim da árvore, com o ícone dele e quem foi para lá debaixo", !!ultimo && (await page.locator(`[data-canal="${c.ausente.id}"][data-canal-ausente] svg.lucide-moon`).count()) === 1);
}

/** "Voltar para" o canal de antes: a voz volta ao canal, no ar, e o áudio de quem fala chega de novo. */
async function voltar(check, c, page) {
  const botao = page.locator("[data-painel-voz-voltar-canal]");
  const aparece = await naPagina(page, "[data-painel-voz-voltar-canal]", 30_000);
  const rotulo = aparece ? await botao.innerText() : "";
  check("no Ausente, o painel mostra Voltar para o canal de antes", aparece && rotulo.includes("Voltar para Party ausente e2e"), rotulo);
  await page.screenshot({ path: join(CAPTURAS, "ausente-dentro-1920.png") });
  await botao.click();
  const voltou = await waitFor(async () => caminho(page) === `/sala/${c.livre.slug}` && (await page.locator('[data-sala-fase="na_sala"][data-sala-voz="no_ar"]').count()) > 0, 60_000);
  const ouve = await waitFor(async () => (await s.attr(page, "data-audio-bytes")) > 0, 40_000);
  check("o botão leva de volta ao canal, com o microfone no ar e a voz de quem fala chegando", !!voltou && !!ouve, `${caminho(page)}, ${await s.attr(page, "data-audio-bytes")} bytes`);
}

/** A pessoa só move a si mesma, e só para o Ausente: mover outra pessoa é do dono, e do próprio Ausente não se vai. */
async function soASiMesma(check, t, c, pCalado, pCalado2) {
  const outro = await s.apiPost(pCalado, `/api/sala/${c.livre.id}/membros/${t.conversa.id}/mover`, { destino: c.ausente.id });
  check("quem não é dono não move outra pessoa para o Ausente", outro.status === 403 && outro.body.errorCode === "so_o_dono", `HTTP ${outro.status} ${outro.body.errorCode}`);
  const doAusente = await s.apiPost(pCalado2, `/api/sala/${c.ausente.id}/ausente`);
  check("do próprio Ausente a ida é recusada", doAusente.status === 403 && doAusente.body.errorCode === "so_canal_de_voz", `HTTP ${doAusente.status} ${doAusente.body.errorCode}`);
  const propria = await s.apiPost(pCalado, `/api/sala/${c.livre.id}/ausente`);
  const [eu, ele] = await Promise.all([membroNa(c.livre.id, t.calado.id), membroNa(c.livre.id, t.conversa.id)]);
  check(
    "a ida ao Ausente pela API move só quem pede, e só para o Ausente",
    propria.status === 200 && propria.body.ausente === c.ausente.id && eu?.moved_to === c.ausente.id && ele?.moved_to === null,
    `HTTP ${propria.status}, destino ${eu?.moved_to}, o outro ${ele?.moved_to}`
  );
}

/** Quem fala e quem compartilha a tela calado continuam no canal depois do tempo todo, sem ver o aviso. */
async function ficam(check, t, c, quem) {
  for (const [nome, x, user] of quem) {
    const fim = x.desde + x.entrada.ausenteMs + 12_000;
    if (Date.now() < fim) await sleep(fim - Date.now());
    const m = await membroNa(c.livre.id, user.id);
    const ok = caminho(x.page) === `/sala/${c.livre.slug}` && (await x.page.locator('[data-sala-fase="na_sala"]').count()) > 0 && presente(m) && !m?.moved_to;
    check(`${nome} continua no canal depois do tempo todo, sem receber o aviso`, ok && !(await viuAviso(x.page)), `${caminho(x.page)}, aviso ${await viuAviso(x.page)}`);
  }
}

export async function ausente(t, check, made) {
  mkdirSync(CAPTURAS, { recursive: true });
  const livre = await s.createCanal(t.dono, { tipo: "palco", titulo: "Party ausente e2e", posicao: 40, modo: "livre", limite: 5 });
  const aus = await s.createAusente(t.dono);
  made.rooms.push(livre.id, aus.id);
  const { data: lv } = await db.from("voice_rooms").select("slug").eq("id", livre.id).single();
  const c = { livre: { id: livre.id, slug: lv.slug }, ausente: aus };
  const navFala = await chromeQueFala(chromium, s.CHROME_ARGS);
  try {
    const conversa = await entrarNoCanal(await s.buyerContext(navFala, t.conversa, { desktop: true }), livre.id, "ausente-conversa");
    const telao = await entrarNoCanal(await t.ctx(t.telao), livre.id, "ausente-telao");
    await compartilharCalado(telao.page);
    const calado = await entrarNoCanal(await t.ctx(t.calado), livre.id, "ausente-calado");
    // A passada em 3440x1440 é outra pessoa, nessa tela desde a primeira página (sem trocar a resolução no meio).
    const calado2 = await entrarNoCanal(await t.ctx(t.calado2), livre.id, "ausente-calado-3440", { width: 3440, height: 1440 });
    if (calado.entrada.ausenteMs >= 120_000) throw new Error(`o servidor local usa ${calado.entrada.ausenteMs} ms: suba-o com SALA_AUSENTE_MS (só o servidor do e2e aceita)`);
    await Promise.all([conversa.page, telao.page].map(vigiarAviso));
    const [foi] = await Promise.all([avisoEIda(check, calado, c, "1920x1080", "ausente-aviso-1920.png"), avisoEIda(check, calado2, c, "3440x1440", "ausente-aviso-3440.png")]);
    if (!foi) return;
    await naPagina(calado2.page, "[data-painel-voz-voltar-canal]", 30_000);
    await calado2.page.screenshot({ path: join(CAPTURAS, "ausente-dentro-3440.png") });
    await semMidia(check, t, c, calado.page);
    await naArvore(check, t, c, conversa.page);
    await ficam(check, t, c, [["quem fala", conversa, t.conversa], ["quem compartilha a tela calado", telao, t.telao]]);
    await voltar(check, c, calado.page);
    await soASiMesma(check, t, c, calado.page, calado2.page);
  } finally {
    await navFala.close().catch(() => null);
    await sleep(500);
  }
}
