// Peças do e2e da busca do site (scripts/busca/e2e.mjs): ambiente, servidor local, usuários de teste, sessão no
// navegador e as medidas da barra de cima. Nunca imprime credencial.

import { execSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { openSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

export const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]),
);
export const PORTA = Number(process.env.BUSCA_E2E_PORT ?? process.env.LOJA_E2E_PORT ?? 3400);
export const BASE = `http://localhost:${PORTA}`;
export const RUN = randomBytes(3).toString("hex");
export const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
// O filtro de robô da /api/visita barra "HeadlessChrome": o teste se apresenta como navegador comum.
export const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const STEAM_BASE = 76561197960265728n;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const resultados = [];
export function check(nome, ok, detalhe = "") {
  resultados.push({ nome, ok });
  console.log(`${ok ? "PASSOU" : "FALHOU"}  ${nome}${detalhe ? `  (${detalhe})` : ""}`);
  if (!ok) throw new Error(`falhou: ${nome}`);
}

async function esperar(fn, ms, cada = 1000) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    const v = await fn();
    if (v) return v;
    await sleep(cada);
  }
  return null;
}

/** O servidor de quem chamou (rodar-com-branch.mjs) ou um próprio, na raiz do repositório deste roteiro. */
export async function subirServidor(raiz, pastaLog) {
  const dePe = () => fetch(`${BASE}/`).then((r) => r.status < 500).catch(() => false);
  if (await dePe()) return null;
  const log = openSync(join(pastaLog, "servidor.log"), "w");
  const filho = spawn(`pnpm exec next dev --turbopack --port ${PORTA}`, {
    cwd: raiz,
    shell: true,
    stdio: ["ignore", log, log],
    env: { ...process.env, ...env, NEXT_PUBLIC_SITE_URL: BASE },
  });
  if (!(await esperar(dePe, 180_000, 2000))) {
    derrubar(filho);
    throw new Error("o servidor local não subiu em 3 minutos");
  }
  return filho;
}

export function derrubar(filho) {
  if (!filho) return;
  try {
    if (process.platform === "win32") execSync(`taskkill /pid ${filho.pid} /T /F`, { stdio: "ignore" });
    else filho.kill();
  } catch {
    // Já tinha saído.
  }
}

/** Jogador de teste com Steam vinculada (ID perto do teto de 32 bits, acima de qualquer conta real). */
export async function criarJogador(nome, { admin = false } = {}) {
  const email = `busca.${RUN}.${nome.toLowerCase().replace(/[^a-z0-9]/g, "")}@formuladota.com.br`;
  const senha = randomBytes(18).toString("base64url");
  let criado = null;
  for (let tentativa = 1; tentativa <= 3 && !criado; tentativa++) {
    const { data, error } = await db.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { full_name: nome } });
    if (!error) criado = data.user;
    else if (tentativa === 3) throw new Error(`usuário de teste ${nome}: ${error.message}`);
    else await sleep(3000);
  }
  const steam = STEAM_BASE + 4294000000n + BigInt(Math.floor(Math.random() * 900000));
  const passos = await Promise.all([
    db.from("steam_links").insert({ user_id: criado.id, steam_id_64: String(steam), persona: nome }),
    db.from("profiles").update({ is_tester: true, is_admin: admin, region: "BR", region_chosen: true }).eq("id", criado.id),
  ]);
  for (const r of passos) if (r.error) throw new Error(`preparar ${nome}: ${r.error.message}`);
  const { data: perfil, error } = await db.from("profiles").select("handle, username").eq("id", criado.id).single();
  if (error) throw new Error(`ler o perfil de ${nome}: ${error.message}`);
  return { id: criado.id, nome, email, senha, handle: perfil.handle, username: perfil.username };
}

export async function apagarJogadores(jogadores) {
  for (const j of jogadores) {
    await db.from("admin_audit_log").delete().eq("admin_user_id", j.id);
    const { error } = await db.auth.admin.deleteUser(j.id);
    if (error) console.error("apagar usuário de teste:", error.message);
  }
  if (jogadores.length === 0) return true;
  const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).in("id", jogadores.map((j) => j.id));
  return count === 0;
}

async function cookiesDe(jogador) {
  const pote = new Map();
  const cliente = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...pote.values()].map(({ name, value }) => ({ name, value })), setAll: (l) => l.forEach((c) => pote.set(c.name, c)) },
  });
  const { error } = await cliente.auth.signInWithPassword({ email: jogador.email, password: jogador.senha });
  if (error) throw new Error(`login de teste ${jogador.nome}: ${error.message}`);
  return [...pote.values()].filter((c) => c.value).map((c) => ({ name: c.name, value: c.value, domain: "localhost", path: "/", sameSite: "Lax" }));
}

/** Contexto em português, com a coluna de amigos fechada; com jogador, entra logado. */
export async function contexto(browser, jogador, viewport = { width: 1920, height: 1080 }) {
  const celular = viewport.width < 768;
  const ctx = await browser.newContext({ userAgent: USER_AGENT, locale: "pt-BR", viewport, isMobile: celular, hasTouch: celular });
  await ctx.addCookies([
    { name: "NEXT_LOCALE", value: "pt", domain: "localhost", path: "/" },
    { name: "sidebar_expanded", value: "0", domain: "localhost", path: "/" },
    ...(jogador ? await cookiesDe(jogador) : []),
  ]);
  return ctx;
}

/** A barra de cima medida no navegador: nada passa da tela, nada se sobrepõe, e o campo da busca aparece inteiro. */
export function medirBarra(page) {
  return page.evaluate(() => {
    const barra = document.querySelector("header");
    const busca = document.querySelector("[data-busca-campo]");
    if (!barra || !busca) return { ok: false, motivo: "sem barra ou sem campo" };
    const r = (el) => el.getBoundingClientRect();
    const largura = window.innerWidth;
    const filhos = [...barra.children].filter((el) => r(el).width > 0 && getComputedStyle(el).display !== "none");
    const caixas = filhos.map((el) => ({ esq: Math.round(r(el).left), dir: Math.round(r(el).right) }));
    const sobrepostos = caixas.some((c, i) => i > 0 && c.esq < caixas[i - 1].dir - 1);
    // A barra corta o que passa da borda (overflow-x: clip): sem rolagem, o grupo da direita sumiria pela borda.
    const transborda = (caixas.at(-1)?.dir ?? 0) > largura + 1;
    const abas = [...barra.querySelectorAll("nav a")].filter((a) => r(a).width > 0);
    const abaCortada = abas.some((a) => r(a).right > largura || r(a).left < 0);
    const campo = r(busca);
    const campoDentro = campo.left >= 0 && campo.right <= largura;
    const rolagemLateral = document.documentElement.scrollWidth > largura;
    return {
      ok: !sobrepostos && !transborda && !abaCortada && campoDentro && !rolagemLateral,
      larguraCampo: Math.round(campo.width),
      campoDentro,
      sobrepostos,
      transborda,
      abaCortada,
      rolagemLateral,
      abas: abas.length,
      grupos: caixas,
    };
  });
}
