import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Roteiros da conduta que falam com o Supabase de verdade (pnpm conduta:paridade e o pnpm conduta:e2e): ficam fora do
// pnpm test, que não usa rede. As chaves entram pelo ambiente do comando, só na memória.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  test: {
    root: fileURLToPath(new URL("../..", import.meta.url)),
    include: ["scripts/conduta/*.roteiro.ts"],
    environment: "node",
    testTimeout: 10 * 60_000,
    fileParallelism: false,
    reporters: ["verbose"],
    silent: false,
  },
});
