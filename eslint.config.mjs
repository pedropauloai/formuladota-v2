import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    // public/voz: o RNNoise copiado (código de terceiro, minificado) e o processador da porta gerado do TypeScript.
    // As fontes vendorizadas do D2Edge mantêm as convenções upstream; adaptadores locais seguem o lint do site.
    ignores: ["node_modules/**", ".next/**", "bot/**", "bot-steam/**", "supabase/**", ".claude/**", "public/voz/**", "src/lib/dota/replay-3d/upstream/**", "src/components/match/timeline/replay-3d/{Hud3D,View3D}.tsx"],
  },
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // react-hooks/purity v7 é muito agressiva com Date.now() / new Date() em render —
      // esses casos são aceitáveis no projeto (cálculos determinísticos de minutesOpen).
      // Downgrade pra warn até migrar pra useServerInsertedHTML ou useSWR.
      "react-hooks/purity": "warn",
    },
  },
];

export default config;
