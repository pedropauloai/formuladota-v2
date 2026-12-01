import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Roteiros que falam com o STRATZ e com o Supabase de verdade (pnpm stratz:verificar e pnpm stratz:recuperar):
// ficam fora do pnpm test, que não usa rede. As chaves entram pelo node --env-file do comando, só na memória.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  test: {
    root: fileURLToPath(new URL("../..", import.meta.url)),
    include: ["scripts/stratz/*.roteiro.ts"],
    environment: "node",
    testTimeout: 30 * 60_000,
    fileParallelism: false,
    // A tabela de cada roteiro é a prova: sai sempre, mesmo quando passa.
    reporters: ["verbose"],
    silent: false,
  },
});
