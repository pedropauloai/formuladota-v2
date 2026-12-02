// PROTÓTIPO dos cosméticos 2.0: captura e mede as três direções em /admin/design/cosmeticos-prototipo.
// Um admin de teste entra (criado e apagado aqui), cada direção é aberta em 1920x1080 e em 3440x1440, e a
// página é medida por 5 s: quadros por segundo (requestAnimationFrame), trabalho da página por quadro (métricas
// do Chrome), contextos WebGL de verdade (contados por fora do código da página) e avatares na tela.
// Sai com código diferente de zero se alguma direção não desenhar os quatro lugares ou se o shader falhar.
// Rodar com: node <scratchpad>/rodar-com-branch.mjs <clone> <cópia principal> scripts/design/cosmeticos-prototipo.mjs <porta>

import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { chromium } from "playwright-core";
import { BASE, buyerContext, createTestBuyer, db, deleteTestUsers, startServer, stopServer } from "../loja/e2e-comum.mjs";

const RUN = randomBytes(3).toString("hex");
const SAIDA = process.env.COSMETICOS_CAPTURAS ?? join(tmpdir(), "cosmeticos-prototipo");
const DIRECOES = (process.env.DIRECOES ?? "a,b,c").split(",");
const TELAS = (process.env.TELAS ?? "1920x1080,3440x1440").split(",").map((t) => t.split("x").map(Number));
const LUGARES = ["cabecalho", "vitrine", "amigos", "sala", "cartao", "placar"];

// Conta os contextos WebGL criados na página, sem depender do código que está sendo medido.
const CONTADOR = `(() => {
  const original = HTMLCanvasElement.prototype.getContext;
  window.__ctxWebgl = 0;
  HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) {
    const c = original.call(this, tipo, ...resto);
    if (c && /webgl/.test(String(tipo)) && !this.__contado) { this.__contado = true; window.__ctxWebgl += 1; }
    return c;
  };
})();`;

const metricas = (m) => Object.fromEntries(m.metrics.map((x) => [x.name, x.value]));

/** Quadros por segundo contados pelo requestAnimationFrame durante `ms`. */
const contar = (page, ms) =>
  page.evaluate(
    (dur) =>
      new Promise((ok) => {
        let q = 0;
        const t0 = performance.now();
        const passo = (t) => {
          q += 1;
          if (t - t0 < dur) requestAnimationFrame(passo);
          else ok({ fps: (q * 1000) / (t - t0), q });
        };
        requestAnimationFrame(passo);
      }),
    ms,
  );

async function medir(page, cdp) {
  await page.waitForTimeout(2500);
  const antes = metricas(await cdp.send("Performance.getMetrics"));
  const quadros = await contar(page, 5000);
  const depois = metricas(await cdp.send("Performance.getMetrics"));
  // O mesmo trecho com o processador 4x mais lento (o Chrome simula), para ver quem depende da CPU.
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const lento = await contar(page, 5000);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  // O medidor ao vivo da página conta janelas de 2 s: espera ele sair do trecho lento antes da captura.
  await page.waitForTimeout(2600);
  const pagina = await page.evaluate(() => ({
    webgl: window.__ctxWebgl ?? 0,
    avatares: document.querySelectorAll("[data-avatar]").length,
    motorMs: window.__fdMotorMs ?? 0,
    erroShader: window.__fdShaderErro ?? null,
  }));
  const porQuadro = (k) => Math.round(((depois[k] - antes[k]) * 1000 * 100) / quadros.q) / 100;
  return { fps: Math.round(quadros.fps * 10) / 10, fpsCpu4x: Math.round(lento.fps * 10) / 10, tarefaMs: porQuadro("TaskDuration"), scriptMs: porQuadro("ScriptDuration"), estiloMs: porQuadro("RecalcStyleDuration"), ...pagina };
}

/** A página rola dentro do invólucro do admin: captura o topo e, se houver mais, o fim. */
async function capturar(page, nome) {
  await page.screenshot({ path: join(SAIDA, `${nome}-topo.png`) });
  const rolou = await page.evaluate(() => {
    let el = document.querySelector("[data-direcao]")?.parentElement ?? null;
    while (el && !(el.scrollHeight > el.clientHeight + 4 && getComputedStyle(el).overflowY !== "visible")) el = el.parentElement;
    if (!el) return false;
    el.scrollTop = el.scrollHeight;
    return true;
  });
  if (rolou) {
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(SAIDA, `${nome}-fim.png`) });
  }
}

async function run() {
  mkdirSync(SAIDA, { recursive: true });
  const server = await startServer();
  const usuarios = [];
  let browser = null;
  const resultado = { run: RUN, data: new Date().toISOString(), medidas: [], erros: [] };
  try {
    const admin = await createTestBuyer(`e2e.cosmeticos.${RUN}@formuladota.com.br`, `Admin Cosmeticos ${RUN}`);
    usuarios.push(admin.id);
    await db.from("profiles").update({ is_admin: true }).eq("id", admin.id);
    const headed = process.env.COM_JANELA === "1";
    browser = await chromium.launch({
      channel: "chrome",
      headless: !headed,
      args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", ...(headed ? ["--window-position=-3600,0"] : [])],
    });
    const ctx = await buyerContext(browser, admin, { desktop: true });
    await ctx.addInitScript(CONTADOR);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => resultado.erros.push(`pageerror: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && resultado.erros.push(`console: ${m.text().slice(0, 200)}`));
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Performance.enable");
    resultado.renderer = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl");
      const ext = gl?.getExtension("WEBGL_debug_renderer_info");
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "sem WebGL";
    });
    console.log(`GPU do navegador de teste: ${resultado.renderer}`);
    for (const [w, h] of TELAS) {
      await page.setViewportSize({ width: w, height: h });
      for (const v of DIRECOES) {
        await page.goto(`${BASE}/admin/design/cosmeticos-prototipo?v=${v}`, { timeout: 120_000 });
        await page.locator(`[data-direcao="${v}"] [data-lugar="placar"]`).waitFor({ timeout: 120_000 });
        await page.evaluate(() => document.fonts.ready);
        const faltando = [];
        for (const l of LUGARES) if ((await page.locator(`[data-direcao="${v}"] [data-lugar="${l}"]`).count()) !== 1) faltando.push(l);
        if (faltando.length) throw new Error(`direção ${v} sem os lugares: ${faltando.join(", ")}`);
        const m = await medir(page, cdp);
        if (m.erroShader) throw new Error(`shader da direção ${v} não compilou: ${m.erroShader}`);
        resultado.medidas.push({ direcao: v, tela: `${w}x${h}`, ...m });
        console.log(`${v} ${w}x${h}: ${m.fps} FPS (CPU 4x mais lenta: ${m.fpsCpu4x}), ${m.tarefaMs} ms de trabalho por quadro (script ${m.scriptMs}, estilo ${m.estiloMs}), WebGL ${m.webgl}, motor ${m.motorMs.toFixed(2)} ms, ${m.avatares} avatares`);
        await capturar(page, `${v}-${w}x${h}`);
      }
    }
  } finally {
    writeFileSync(join(SAIDA, "medidas.json"), JSON.stringify(resultado, null, 2));
    await browser?.close().catch(() => undefined);
    await deleteTestUsers(usuarios).catch(() => undefined);
    stopServer(server);
  }
  if (resultado.erros.length) console.log(`Avisos da página:\n${[...new Set(resultado.erros)].join("\n")}`);
  console.log(`Capturas e medidas em ${SAIDA}`);
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(`\nCAPTURA DOS COSMÉTICOS FALHOU: ${err.message}`);
    process.exit(1);
  });
