// Gera a demonstração que vive fora do layout/pagamentos/analytics do app.
// Executar da raiz: node scripts/cosmeticos/previa-fundos/build.mjs [--check]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const viteRequire = createRequire(createRequire(require.resolve("vitest/package.json")).resolve("vite/package.json"));
const esbuild = viteRequire("esbuild");
const root = path.resolve(here, "../../..");
const fixture = path.join(here, "fixture.ts");
const fromRoot = (file) => path.join(root, file);
const read = (file) => fs.readFileSync(fromRoot(file), "utf8");
const readLocal = (file) => fs.readFileSync(path.join(here, file), "utf8");

const rawMessages = JSON.parse(read("messages/pt.json"));
const messages = Object.fromEntries(["perfil", "profileExtra", "ui", "battlepass", "progresso"].map((key) => [key, rawMessages[key]]));
Object.assign(messages.perfil, {
  changeBackground: "Testar fundo",
  backgroundNone: "Sem fundo",
  bgSave: "Aplicar na prévia",
});
const shell = read("src/components/client-shell/shell.tsx");
const picker = read("src/components/profile/background-picker.tsx");
const scrim = picker.match(/const OVERLAY =\s*"(.+?)";/)?.[1];
if (!scrim || !shell.includes(scrim)) throw Error("O overlay do perfil mudou; confira a prévia.");

// Carrega os componentes reais de leitura. Qualquer conexão, navegação real ou
// action do exemplo é substituída no build (não por feature flag no site).
const replacements = {
  "@/i18n/navigation": 'export const useRouter=()=>({refresh(){}}),Link=({children,href,...props})=><span {...props}>{children}</span>',
  "next/navigation": 'export const useRouter=()=>({refresh(){}})',
  "motion/react": 'export const m={ button:"button" }',
  "next/image": 'export default function Image({src,fill,unoptimized,sizes,priority,...rest}){return <img src={src} {...rest}/>}',
  "next-intl": 'const msg=__MESSAGES__; export const useTranslations=(k)=>(s,args)=>{const t=msg[k]?.[s]??s;return typeof t==="string"?t.replace(/{([A-Za-z]+)}/g,(_,key)=>args?.[key]??""):s}',
  "next/dynamic": 'import {Responsive} from "react-grid-layout/legacy"; export default function dynamic(){return Responsive}',
  "@/lib/dota/opendota": 'export const steam64To32=()=>null',
  "@/components/ui/toast": 'export const useToast=()=>({toast(outcome){console.error(outcome.title)}})',
  "@/lib/sound/hooks": 'export const useSound=()=>()=>{}',
  "@/lib/motion/hooks": 'export const useMotionSafe=()=>false',
  "@/actions/profile": 'export async function updateDashboardLayout(){throw Error("Somente leitura nesta prévia.")}',
  "@/components/dota/hero-video": 'export const HeroVideo=()=>null',
  "@/components/dota/hero-face": 'export const HeroFace=()=>null',
  "./avatar-upload": 'export const AvatarUpload=()=>null',
  "./tab-historico": 'export const TabHistorico=()=>null',
  "./tab-conta": 'export const TabConta=()=>null',
  "./tab-progresso": 'export const TabProgresso=()=>null',
  "./tab-conduta": 'export const TabConduta=()=>null',
  "./sync-steam-button": 'export const SyncSteamButton=()=>null',
  "./reset-layout-button": 'export const ResetLayoutButton=()=>null',
  "./profile-friend-button": 'export const ProfileFriendButton=()=>null',
  "./inline-edit-controls": 'export const NickEditor=()=>null,SocialLinksEditor=()=>null,PortraitEditor=()=>null',
  "../inline-edit-controls": 'export const HeroesEditor=()=>null',
  "@/components/v2": 'export {plate} from "@/components/v2/plate"',
};
const isolated = {
  name: "sem-conexoes",
  setup(build) {
    build.onResolve({ filter: /.*/ }, (args) => {
      if (args.path === "@/actions/cosmetics") return { path: fixture };
      return Object.hasOwn(replacements, args.path) ? { path: args.path, namespace: "local-fixture" } : undefined;
    });
    build.onLoad({ filter: /.*/, namespace: "local-fixture" }, (args) => ({
      loader: "jsx", contents: replacements[args.path], resolveDir: root,
    }));
    build.onLoad({ filter: /\.module\.css$/ }, (args) => ({ loader: "local-css", contents: fs.readFileSync(args.path, "utf8") }));
  },
};

// CSP do documento estático; o cabeçalho geral do site já proíbe embutir em frames.
const contentCsp = "default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src data:; connect-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'; frame-src 'none'; worker-src 'none'";

async function main() {
  const bundle = await esbuild.build({
    absWorkingDir: root, entryPoints: [path.join(here, "app.tsx")],
    outfile: "previa-fundos.js", bundle: true, write: false, minify: true,
    metafile: true, format: "iife", jsx: "automatic", legalComments: "eof",
    plugins: [isolated],
    define: {
      "process.env.NODE_ENV": '"production"',
      __SCRIM__: JSON.stringify(scrim),
      __MESSAGES__: JSON.stringify(messages),
    },
  });
  const unsafeInputs = Object.keys(bundle.metafile.inputs).filter((entry) => /[\\/]src[\\/](?:actions[\\/]|app[\\/]|lib[\\/]supabase[\\/])|node_modules[\\/].*(?:@supabase|mercadopago|posthog)/i.test(path.resolve(root, entry)));
  if (unsafeInputs.length) throw Error(`Bundle não isolado: ${unsafeInputs.join(", ")}`);
  const js = bundle.outputFiles.find(({ path: file }) => file.endsWith(".js")).text;
  const componentCss = bundle.outputFiles.find(({ path: file }) => file.endsWith(".css")).text;
  const globals = "src/styles/globals.css";
  const source = read(globals).replace('@import "tailwindcss";', [
    '@import "tailwindcss" source(none);',
    '@source "../components/profile";',
    '@source "../components/client-shell/top-bar-chrome.tsx";',
    '@source "../components/ui";',
    '@source "../components/v2/plate.tsx";',
    '@source "../components/layout/premium-backdrop.tsx";',
    '@source "../../scripts/cosmeticos/previa-fundos/app.tsx";',
  ].join("\n"));
  const utilities = await postcss([tailwind({ base: root, optimize: true })]).process(source, { from: fromRoot(globals) });
  const fonts = [
    ["barlow", [500, 700]],
    ["barlow-condensed", [500, 600, 700]],
  ].flatMap(([pkg, weights]) => weights.map((weight) => {
    const family = pkg === "barlow" ? "Barlow" : "Barlow Condensed";
    const woff = fs.readFileSync(require.resolve(`@fontsource/${pkg}/files/${pkg}-latin-${weight}-normal.woff2`));
    return `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${woff.toString("base64")}) format("woff2")}`;
  })).join("\n");
  const css = fonts + utilities.css + componentCss + readLocal("previa.css");
  const script = js.replace(/<\/script/gi, "<\\/script");
  const hash = createHash("sha256").update(script).digest("base64");
  const csp = `script-src 'sha256-${hash}'; ${contentCsp}`;
  const fontLicenses = ["barlow", "barlow-condensed"].map((pkg) =>
    fs.readFileSync(require.resolve(`@fontsource/${pkg}/LICENSE`), "utf8").replaceAll("--", "- -")).join("\n");
  const html = `<!doctype html>
<!-- Gerado por scripts/cosmeticos/previa-fundos/build.mjs
${fontLicenses}
-->
<html lang="pt-BR" class="dark" data-theme="fd-dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>Fundos de perfil · FORMULADOTA</title>
<link rel="icon" href="/brand/formuladota-mark.png">
<style>${css}</style>
</head>
<body><div id="raiz"></div><noscript>Habilite o JavaScript para comparar os fundos de perfil.</noscript><script>${script}</script></body>
</html>
`;

  const outputs = { html };
  for (const [ext, content] of Object.entries(outputs)) {
    const file = fromRoot(`public/planos/previa-fundos.${ext}`);
    if (process.argv.includes("--check")) {
      if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content) {
        throw Error(`Artefato desatualizado: ${path.relative(root, file)}`);
      }
    } else fs.writeFileSync(file, content);
    console.log(`previa-fundos.${ext} · ${Buffer.byteLength(content)} B`);
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
