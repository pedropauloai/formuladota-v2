// Peças do roteiro de Minhas partidas (e2e.mjs): as capturas em 1920x1080 e 3440x1440 (a página rola dentro do <main>
// do shell: a captura longa rola e fotografa cada parte, sem encolher a janela) e a leitura do JSON guardado no bucket.

import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { BASE, buyerContext } from "../loja/e2e-comum.mjs";

const TELAS = [
  [1920, 1080],
  [3440, 1440],
];

async function rolarEFotografar(page, marca, arquivo) {
  const { altura, janela } = await page.evaluate((m) => {
    const main = document.querySelector(m)?.closest("main");
    return { altura: main?.scrollHeight ?? 0, janela: main?.clientHeight ?? 0 };
  }, marca);
  const passo = Math.max(200, janela - 160);
  const partes = Math.max(1, Math.min(6, Math.ceil((altura - janela) / passo) + 1));
  for (let i = 0; i < partes; i += 1) {
    await page.evaluate(([m, y]) => document.querySelector(m)?.closest("main")?.scrollTo(0, y), [marca, i * passo]);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${arquivo}-parte-${i + 1}.png` });
  }
  return partes;
}

/** Fotografa a rota nas duas telas do PPA; devolve quantas partes saíram em cada uma. */
export async function capturar(browser, user, rota, nome, pasta, marca) {
  const feitas = [];
  for (const [w, h] of TELAS) {
    const ctx = await buyerContext(browser, user, { desktop: true });
    const page = await ctx.newPage();
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${BASE}${rota}`);
    await page.locator(marca).first().waitFor({ timeout: 120_000 });
    await page.waitForTimeout(1500);
    feitas.push(`${w}x${h}: ${await rolarEFotografar(page, marca, join(pasta, `${nome}-${w}x${h}`))}`);
    await ctx.close();
  }
  console.log(`capturas de ${nome}: ${feitas.join(", ")}`);
  return feitas;
}

/** O JSON guardado em gzip no bucket privado ranked-partidas (lido com a chave de serviço). */
export async function gunzipJson(db, path) {
  const { data, error } = await db.storage.from("ranked-partidas").download(path);
  if (error || !data) return null;
  return JSON.parse(gunzipSync(Buffer.from(await data.arrayBuffer())).toString("utf8"));
}
