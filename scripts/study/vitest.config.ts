import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Roteiro que fala com a OpenDota, o STRATZ e o Supabase de verdade
// (pnpm study:curar): fica fora do pnpm test, que não usa rede. As chaves
// entram pelo node --env-file do comando, só na memória.
// (Cópia de scripts/stratz/vitest.config.ts, com o include trocado.)
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  test: {
    root: fileURLToPath(new URL("../..", import.meta.url)),
    include: ["scripts/study/*.roteiro.ts"],
    environment: "node",
    testTimeout: 30 * 60_000,
    fileParallelism: false,
    reporters: ["verbose"],
    silent: false,
  },
});
