import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Roteiros da ficha do herói no /meta que falam com a STRATZ e com o Supabase de verdade (pnpm meta:herois):
// ficam fora do pnpm test, que não usa rede. As chaves entram pelo node --env-file do comando, só na memória.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  test: {
    root: fileURLToPath(new URL("../..", import.meta.url)),
    include: ["scripts/meta/*.roteiro.ts"],
    environment: "node",
    testTimeout: 30 * 60_000,
    fileParallelism: false,
    reporters: ["verbose"],
    silent: false,
  },
});
