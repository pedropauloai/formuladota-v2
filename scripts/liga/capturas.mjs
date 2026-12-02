// Capturas reais da /liga (public/liga, WebP): o aviso de partida encontrada, a sala de uma partida da liga de julho,
// e o placar (visão geral e aba Gráficos) de uma partida com a galera do PPA, mais a aba MMR da partida da liga.
// O aviso de partida encontrada precisa de uma proposta pendente: o roteiro cria um usuário de teste e uma proposta
// com nomes de exemplo (medalhas da ilustração do balanceamento, semente 52), fotografa e apaga as duas coisas no fim,
// mesmo se falhar. A proposta vence em menos de 1 minuto: se sobrar, o cron só a cancela (ninguém dela existe).
// Nada do admin e nenhum dado privado: o usuário de teste não é admin e não está no elenco da sala.
// Rodar com o servidor de pé (o rodar-com-branch.mjs da sessão passa LOJA_E2E_PORT), da cópia que tem o .env.local:
//   node scripts/liga/capturas.mjs

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")])
);
const BASE = `http://localhost:${process.env.LOJA_E2E_PORT ?? "3311"}`;
const SAIDA = new URL("../../public/liga/", import.meta.url);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const PARTIDA_DO_PLACAR = "9112644603";
const PARTIDA_DA_LIGA = "8883379496";
const HEROI = (nome) => `https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/${nome}.png`;
// Os dez da semente 52 (src/lib/liga/divisao-exemplo.ts), na ordem de chegada, e a divisão que a regra escolhe.
const MEDALHAS = [31, 45, 53, 22, 74, 80, 54, 41, 61, 51];
const EXEMPLOS = [
  ["Kaiser", "juggernaut"],
  ["Rafa Supp", "crystal_maiden"],
  ["Gabizinha", "windrunner"],
  ["Juninho Pos5", "lion"],
  ["Zé do Tinker", "tinker"],
  ["Lukinhas", "phantom_assassin"],
  ["O Rei do Pudge Hook (BR)", "pudge"],
  ["Mestre Wards", "shadow_shaman"],
  ["Mid ou Feed", "invoker"],
];

const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

async function sessionCookies(email, password) {
  const jar = new Map();
  const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => [...jar.values()].map(({ name, value }) => ({ name, value })),
      setAll: (list) => list.forEach((cookie) => jar.set(cookie.name, cookie)),
    },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`login de teste: ${error.message}`);
  return [...jar.values()].filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, domain: "localhost", path: "/", sameSite: "Lax" }));
}

/** PNG da captura (2x) para WebP no próprio Chrome, reduzido para no máximo `largura` px. */
async function paraWebp(browser, png, nome, largura = 1600) {
  const pagina = await browser.newPage();
  const r = await pagina.evaluate(
    async ({ dataUrl, largura }) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const escala = Math.min(1, largura / img.naturalWidth);
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * escala);
      c.height = Math.round(img.naturalHeight * escala);
      const ctx = c.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return { dados: c.toDataURL("image/webp", 0.86), largura: c.width, altura: c.height };
    },
    { dataUrl: `data:image/png;base64,${png.toString("base64")}`, largura }
  );
  await pagina.close();
  const buffer = Buffer.from(r.dados.split(",")[1], "base64");
  writeFileSync(new URL(`${nome}.webp`, SAIDA), buffer);
  console.log(`${nome}.webp  ${r.largura}x${r.altura}  ${Math.round(buffer.length / 1024)} KB`);
  return { largura: r.largura, altura: r.altura };
}

/** Recorte de um elemento com folga em volta, em PNG (a página está em 2x); "altura" corta o que passa dela. */
async function recorte(pagina, alvo, folga = 0, altura = Infinity) {
  await alvo.scrollIntoViewIfNeeded();
  const caixa = await alvo.boundingBox();
  if (!caixa) throw new Error("elemento da captura sem caixa");
  const rolado = await pagina.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  const vista = pagina.viewportSize();
  const x = Math.max(0, caixa.x + rolado.x - folga);
  const y = Math.max(0, caixa.y + rolado.y - folga);
  const clip = { x, y, width: Math.min(vista.width - x, caixa.width + folga * 2), height: Math.min(altura, caixa.height + folga * 2) };
  return pagina.screenshot({ clip, fullPage: true });
}

/** Esconde o selo do Next do servidor de desenvolvimento, que não existe no site no ar. */
async function semSeloDoNext(pagina) {
  await pagina.addStyleTag({ content: "nextjs-portal{display:none!important}" });
}

function proposta(userId) {
  // Times da divisão escolhida para a semente 52: o primeiro da fila nos Iluminados, como na ilustração.
  const iluminados = new Set([0, 1, 2, 4, 9]);
  return MEDALHAS.map((rankTier, i) => {
    const eu = i === 0;
    const [nome, heroi] = eu ? ["Você", "axe"] : EXEMPLOS[i - 1];
    return {
      user_id: eu ? userId : randomUUID(),
      name: nome,
      avatar: HEROI(heroi),
      team: iluminados.has(i) ? "radiant" : "dire",
      role: "",
      accepted: !eu && i !== 6 && i !== 8,
      is_test: true,
      rank_tier: rankTier,
      leaderboard_rank: null,
      level: [6, 14, 9, 3, 22, 30, 11, 7, 17, 12][i],
      total_xp: [3200, 12500, 6100, 900, 26000, 72050, 8800, 4100, 18000, 9300][i],
      season_mmr: null,
    };
  });
}

mkdirSync(SAIDA, { recursive: true });
const RUN = Date.now().toString(36);
const email = `capturas.liga.${RUN}@formuladota.com.br`;
const password = randomBytes(18).toString("base64url");
let userId = null;
let propostaId = null;
const tamanhos = {};
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const { data: criado, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Capturas Liga ${RUN}` } });
  if (error) throw new Error(`usuário de teste: ${error.message}`);
  userId = criado.user.id;
  // Tela larga: a coluna de amigos (sobreposta, aberta para quem está logado) não cobre o conteúdo.
  const logado = await browser.newContext({ userAgent: UA, viewport: { width: 2560, height: 1000 }, deviceScaleFactor: 2, locale: "pt-BR" });
  await logado.addCookies([{ name: "NEXT_LOCALE", value: "pt", domain: "localhost", path: "/" }, ...(await sessionCookies(email, password))]);
  const pagina = await logado.newPage();

  // 1. Partida encontrada: a página já compilada antes, para a proposta não vencer no carregamento.
  await pagina.goto(`${BASE}/codigo-de-conduta`, { waitUntil: "networkidle", timeout: 240_000 });
  const { data: linha, error: erroProposta } = await db
    .from("match_proposals")
    .insert({ status: "pending", assignments: proposta(userId), expires_at: new Date(Date.now() + 56_000).toISOString() })
    .select("id")
    .single();
  if (erroProposta) throw new Error(`proposta de teste: ${erroProposta.message}`);
  propostaId = linha.id;
  await pagina.reload({ waitUntil: "domcontentloaded" });
  await semSeloDoNext(pagina);
  const cartao = pagina.locator("div.max-w-2xl", { hasText: "Partida encontrada" }).first();
  await cartao.waitFor({ state: "visible", timeout: 30_000 });
  await pagina.waitForTimeout(2500);
  tamanhos.partidaEncontrada = await paraWebp(browser, await recorte(pagina, cartao, 20), "partida-encontrada");
  await db.from("match_proposals").delete().eq("id", propostaId);
  propostaId = null;

  // 2. A sala de uma partida da liga de julho: só os dois times (o usuário de teste não vê senha nem botão de admin).
  await pagina.goto(`${BASE}/partida/${PARTIDA_DA_LIGA}`, { waitUntil: "networkidle", timeout: 240_000 });
  await semSeloDoNext(pagina);
  const times = pagina.locator("section", { hasText: "Iluminados" }).first().locator("xpath=..");
  await times.waitFor({ state: "visible", timeout: 30_000 });
  tamanhos.sala = await paraWebp(browser, await recorte(pagina, times, 12), "sala");
  await logado.close();

  // 3. O placar, como visitante: visão geral e Gráficos de uma partida com a galera, e o MMR da partida da liga.
  const visitante = await browser.newContext({ userAgent: UA, viewport: { width: 2560, height: 1000 }, deviceScaleFactor: 2, locale: "pt-BR" });
  await visitante.addCookies([{ name: "NEXT_LOCALE", value: "pt", domain: "localhost", path: "/" }]);
  const placar = await visitante.newPage();
  await placar.goto(`${BASE}/partida/historico/${PARTIDA_DO_PLACAR}`, { waitUntil: "networkidle", timeout: 240_000 });
  await semSeloDoNext(placar);
  const visao = placar.locator("#painel-overview");
  await visao.waitFor({ state: "visible", timeout: 30_000 });
  tamanhos.placar = await paraWebp(browser, await recorte(placar, visao, 8), "placar");
  await placar.locator('[data-tab="graphs"]').click();
  const graficos = placar.locator("#painel-graphs");
  await graficos.waitFor({ state: "visible", timeout: 30_000 });
  await placar.waitForLoadState("networkidle");
  // O minimapa no meio da partida (28 min), com os heróis espalhados, no lugar do último segundo.
  await graficos.locator('input[type="range"]').first().fill("1680");
  await placar.mouse.move(5, 5);
  await placar.waitForTimeout(3500);
  tamanhos.graficos = await paraWebp(browser, await recorte(placar, graficos, 8), "graficos");
  await placar.goto(`${BASE}/partida/historico/${PARTIDA_DA_LIGA}`, { waitUntil: "networkidle", timeout: 240_000 });
  await semSeloDoNext(placar);
  await placar.locator('[data-tab="mmr"]').click();
  // Os dois times com o ganho e a perda de cada um e o porquê (o desempenho), sem a explicação longa de cima.
  const mmr = placar.locator("#painel-mmr div.grid").first();
  await mmr.waitFor({ state: "visible", timeout: 30_000 });
  await placar.waitForLoadState("networkidle");
  await placar.waitForTimeout(1500);
  tamanhos.mmr = await paraWebp(browser, await recorte(placar, mmr, 8, 560), "mmr");
  await visitante.close();
  console.log(JSON.stringify(tamanhos));
} finally {
  if (propostaId) {
    const { error } = await db.from("match_proposals").delete().eq("id", propostaId);
    if (error) console.error("apagar a proposta de teste falhou:", error.message);
  }
  if (userId) {
    const { error } = await db.auth.admin.deleteUser(userId);
    if (error) console.error("apagar o usuário de teste falhou:", error.message);
  }
  await browser.close();
}
const { count } = await db.from("match_proposals").select("id", { count: "exact", head: true }).eq("status", "pending");
console.log(`propostas pendentes no banco depois das capturas: ${count ?? "?"}`);
