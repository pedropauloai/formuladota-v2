import { defineConfig } from "vitest/config";
export default defineConfig({test:{include:["scripts/cosmeticos/guardas/*.test.ts"],environment:"node"}});
