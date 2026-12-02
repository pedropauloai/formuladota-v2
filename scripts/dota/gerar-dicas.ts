/**
 * Gera as dicas de mouse do site (item, habilidade, talento e herói) com o texto oficial da Valve.
 *
 * Fonte dos textos e dos números: o datafeed oficial do dota2.com (www.dota2.com/datafeed: itemlist, itemdata,
 * herolist e herodata), o mesmo que alimenta as páginas de herói da Valve, em brazilian (pt), english (en) e
 * latam (es, o espanhol da América Latina do cliente). Do jogo instalado (pak01_dir.vpk) saem os rótulos que o
 * datafeed não resolve ($str, funções, cabeçalho da habilidade) e, quando o datafeed deixa um marcador sem número,
 * o valor dos arquivos de dados (scripts/npc). Conferência: nome e descrição de cada item e habilidade do datafeed
 * são comparados letra a letra com o arquivo de idioma do jogo, e o gerador para se a maioria não bater.
 *
 * Saída: public/dicas/<pt|en|es>/{item,habilidade,heroi}/<chave>.json e src/lib/dota/dicas/versao.ts (a versão
 * entra no endereço das dicas e fura o cache do navegador). Refazer a cada patch, com o Dota atualizado:
 *   pnpm gen:dicas [--vpk "C:/.../game/dota/pak01_dir.vpk"] [--cache pasta-para-guardar-as-respostas]
 */

import { createHash } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Datafeed, emLotes, type IdiomaValve } from "./datafeed";
import { lerDoVpk, lerIndice, VPK_PADRAO } from "./vpk";
import { lerKv, valoresDoJogo, type ValoresJogo } from "../../src/lib/dota/dicas/kv";
import { lerLocalizacao, rotulosValve, type RotulosValve } from "../../src/lib/dota/dicas/localizacao";
import {
  blocosAtivosEmIngles,
  componentesDe,
  montarHabilidade,
  montarHeroi,
  montarItem,
  rotuloNeutro,
  type HabilidadeBruta,
  type HeroiBruto,
  type ItemListaBruto,
} from "../../src/lib/dota/dicas/montar";
import type { RotulosDica } from "../../src/lib/dota/dicas/tipos";

const IDIOMAS: { site: string; valve: IdiomaValve }[] = [
  { site: "pt", valve: "brazilian" },
  { site: "en", valve: "english" },
  { site: "es", valve: "latam" },
];
const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SAIDA = join(RAIZ, "public", "dicas");
const VERSAO = join(RAIZ, "src", "lib", "dota", "dicas", "versao.ts");
const ROTULOS = join(RAIZ, "src", "lib", "dota", "dicas", "rotulos.ts");
// Abaixo disto o datafeed e o jogo instalado estão em patches diferentes: atualize o Dota e rode de novo.
const MINIMO_IGUAL_AO_JOGO = 0.95;
// Frases tiradas por marcador sem número em lugar nenhum (texto velho da Valve). Muitas indicam quebra no gerador.
const MAXIMO_REMOVIDOS = 80;

function argumento(nome: string): string | undefined {
  const i = process.argv.indexOf(`--${nome}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

type IndiceVpk = ReturnType<typeof lerIndice>;

interface Contexto {
  feed: Datafeed;
  vpk: string;
  indice: IndiceVpk;
  itensJogo: ValoresJogo;
  geralJogo: ValoresJogo;
  arquivos: Map<string, string>;
  rotulos: Record<string, RotulosDica>;
  removidos: string[];
  conferencia: { iguais: number; total: number; diferentes: string[] };
}

const lerTexto = (ctx: Pick<Contexto, "vpk" | "indice">, caminho: string) => lerDoVpk(ctx.vpk, ctx.indice, caminho).toString("utf8");

function gravarJson(ctx: Contexto, caminho: string, dados: unknown): void {
  ctx.arquivos.set(caminho, JSON.stringify(dados));
}

const normalizar = (texto: string | undefined) => (texto ?? "").replace(/\s+/g, " ").trim();

/** Compara com o arquivo de idioma do jogo o nome e a descrição que existirem nele. */
function conferir(ctx: Contexto, mapa: Map<string, string>, raw: HabilidadeBruta, idioma: string): void {
  const nomeJogo = mapa.get(`dota_tooltip_ability_${raw.name}`.toLowerCase());
  const descJogo = mapa.get(`dota_tooltip_ability_${raw.name}_description`.toLowerCase());
  if (nomeJogo === undefined && descJogo === undefined) return;
  ctx.conferencia.total++;
  const nomeOk = nomeJogo === undefined || normalizar(nomeJogo) === normalizar(raw.name_loc);
  const descOk = descJogo === undefined || normalizar(descJogo) === normalizar(raw.desc_loc);
  if (nomeOk && descOk) ctx.conferencia.iguais++;
  else ctx.conferencia.diferentes.push(`${idioma} ${raw.name}`);
}

function rotulosDoJogo(ctx: Contexto, idioma: IdiomaValve) {
  const ler = (nome: string) => lerTexto(ctx, `resource/localization/${nome}_${idioma}.txt`);
  const mapa = lerLocalizacao(ler("abilities"), ler("dota"));
  return { rotulos: rotulosValve(mapa), mapa };
}

async function lista(feed: Datafeed, idioma: IdiomaValve): Promise<ItemListaBruto[]> {
  return (await feed.buscar<{ itemabilities: ItemListaBruto[] }>("itemlist", idioma)).itemabilities;
}

async function itensPorId(feed: Datafeed, idioma: IdiomaValve, ids: number[]): Promise<Map<number, HabilidadeBruta>> {
  const itens = await emLotes(ids, (id) => feed.buscar<{ items: HabilidadeBruta[] }>("itemdata", idioma, `&item_id=${id}`));
  return new Map(ids.map((id, i) => [id, itens[i]!.items[0]!]));
}

interface BaseIngles {
  itemIds: number[];
  custos: Map<number, number>;
  ativos: Map<number, number[]>;
  heroiIds: number[];
  /** O nome de cada herói em inglês: vai embaixo quando o idioma traduz o nome. */
  nomesIngles: Map<number, string>;
}

/** O que vale para todos os idiomas sai do inglês: quais itens existem, custos, blocos ativos e heróis. */
async function baseEmIngles(feed: Datafeed): Promise<BaseIngles> {
  const listaEn = await lista(feed, "english");
  const itemIds = listaEn.filter((i) => !i.name.startsWith("item_recipe_") && i.name_loc).map((i) => i.id);
  const receitaIds = listaEn.filter((i) => i.name.startsWith("item_recipe_")).map((i) => i.id);
  const itens = await itensPorId(feed, "english", [...itemIds, ...receitaIds]);
  const herois = await feed.buscar<{ heroes: { id: number; name_loc: string }[] }>("herolist", "english");
  return {
    itemIds,
    custos: new Map([...itens].map(([id, item]) => [id, item.item_cost ?? 0])),
    ativos: new Map(itemIds.map((id) => [id, blocosAtivosEmIngles(itens.get(id)!.desc_loc)])),
    heroiIds: herois.heroes.map((h) => h.id).sort((a, b) => a - b),
    nomesIngles: new Map(herois.heroes.map((h) => [h.id, h.name_loc])),
  };
}

async function gerarItens(ctx: Contexto, base: BaseIngles, site: string, valve: IdiomaValve, rotulos: RotulosValve, mapa: Map<string, string>) {
  const listaIdioma = await lista(ctx.feed, valve);
  const porId = new Map(listaIdioma.map((i) => [i.id, i]));
  const itens = await itensPorId(ctx.feed, valve, base.itemIds);
  for (const id of base.itemIds) {
    const raw = itens.get(id)!;
    if (!raw.name_loc) continue;
    conferir(ctx, mapa, raw, site);
    const tier = porId.get(id)?.neutral_item_tier ?? -1;
    const { dica, removidos } = montarItem(raw, {
      variaveis: rotulos.variaveis,
      ativos: base.ativos.get(id),
      componentes: componentesDe(raw.name, listaIdioma, base.custos),
      jogo: ctx.itensJogo,
      ...(tier >= 0 ? { neutro: rotuloNeutro(rotulos.neutro, tier + 1) } : {}),
    });
    ctx.removidos.push(...removidos.map((r) => `${site} item ${raw.name}: ${r}`));
    gravarJson(ctx, `${site}/item/${raw.name.replace(/^item_/, "")}.json`, dica);
  }
}

/** Os valores do arquivo de dados do herói, com os talentos genéricos que ele usa (npc_abilities.txt). */
function jogoDoHeroi(ctx: Contexto, heroi: HeroiBruto): ValoresJogo {
  const caminho = `scripts/npc/heroes/${heroi.name}.txt`;
  const proprio = ctx.indice.has(caminho) ? valoresDoJogo(lerKv(lerTexto(ctx, caminho))) : new Map();
  for (const talento of heroi.talents) {
    const generico = ctx.geralJogo.get(talento.name);
    if (generico && !proprio.has(talento.name)) proprio.set(talento.name, generico);
  }
  return proprio;
}

async function gerarHerois(ctx: Contexto, base: BaseIngles, site: string, valve: IdiomaValve, rotulos: RotulosValve, mapa: Map<string, string>) {
  const herois = await emLotes(base.heroiIds, (id) => ctx.feed.buscar<{ heroes: HeroiBruto[] }>("herodata", valve, `&hero_id=${id}`));
  for (const { heroes } of herois) {
    const heroi = heroes[0]!;
    const jogo = jogoDoHeroi(ctx, heroi);
    const montado = montarHeroi(heroi, rotulos, jogo, base.nomesIngles.get(heroi.id));
    ctx.removidos.push(...montado.removidos.map((r) => `${site} herói ${heroi.name}: ${r}`));
    gravarJson(ctx, `${site}/heroi/${heroi.id}.json`, montado.dica);
    for (const habilidade of heroi.abilities) {
      if (!habilidade.name_loc) continue;
      conferir(ctx, mapa, habilidade, site);
      const { dica, removidos } = montarHabilidade(habilidade, rotulos, { jogo, vizinhas: heroi.abilities });
      ctx.removidos.push(...removidos.map((r) => `${site} habilidade ${habilidade.name}: ${r}`));
      gravarJson(ctx, `${site}/habilidade/${habilidade.name}.json`, dica);
    }
  }
}

function gravarRotulos(rotulos: Record<string, RotulosDica>): void {
  writeFileSync(
    ROTULOS,
    `// Gerado por \`pnpm gen:dicas\` (scripts/dota/gerar-dicas.ts) com os termos do jogo instalado. Não editar à mão.\n` +
      `import type { RotulosDica } from "./tipos";\n\n` +
      `export const ROTULOS_DICAS: Record<"pt" | "en" | "es", RotulosDica> = ${JSON.stringify(rotulos, null, 2)};\n`,
    "utf8",
  );
}

function gravarTudo(arquivos: Map<string, string>): string {
  rmSync(SAIDA, { recursive: true, force: true });
  const hash = createHash("sha256");
  for (const caminho of [...arquivos.keys()].sort()) {
    const conteudo = arquivos.get(caminho)!;
    hash.update(`${caminho}\n${conteudo}\n`);
    const destino = join(SAIDA, caminho);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, conteudo + "\n", "utf8");
  }
  const versao = hash.digest("hex").slice(0, 10);
  writeFileSync(
    VERSAO,
    `// Gerado por \`pnpm gen:dicas\` (scripts/dota/gerar-dicas.ts). Não editar à mão.\n` +
      `/** Muda quando o conteúdo das dicas muda: vai no endereço de cada dica e fura o cache do navegador. */\n` +
      `export const VERSAO_DICAS = "${versao}";\n`,
    "utf8",
  );
  return versao;
}

function relatar(ctx: Contexto): boolean {
  const { iguais, total, diferentes } = ctx.conferencia;
  console.log(`Conferência com o jogo instalado: ${iguais} de ${total} nomes e descrições iguais letra a letra.`);
  if (diferentes.length) console.log(`Diferentes (até 20): ${diferentes.slice(0, 20).join(", ")}`);
  const removidos = [...new Set(ctx.removidos)];
  if (removidos.length) console.log(`${removidos.length} frases com marcador sem número em lugar nenhum saíram da dica:\n  ${removidos.join("\n  ")}`);
  if (total === 0 || iguais / total < MINIMO_IGUAL_AO_JOGO) {
    console.error("O datafeed não bate com o jogo instalado: atualize o Dota 2 na Steam e rode de novo.");
    return false;
  }
  if (removidos.length > MAXIMO_REMOVIDOS) {
    console.error(`Mais de ${MAXIMO_REMOVIDOS} frases saíram: o formato da Valve mudou e o gerador precisa de ajuste.`);
    return false;
  }
  return true;
}

async function main(): Promise<void> {
  const vpk = argumento("vpk") ?? VPK_PADRAO;
  const indice = lerIndice(vpk);
  const leitura = { vpk, indice };
  const ctx: Contexto = {
    feed: new Datafeed(argumento("cache")),
    ...leitura,
    itensJogo: valoresDoJogo(lerKv(lerTexto(leitura, "scripts/npc/items.txt"))),
    geralJogo: valoresDoJogo(lerKv(lerTexto(leitura, "scripts/npc/npc_abilities.txt"))),
    arquivos: new Map(),
    rotulos: {},
    removidos: [],
    conferencia: { iguais: 0, total: 0, diferentes: [] },
  };
  console.log("Lendo a base em inglês no datafeed da Valve...");
  const base = await baseEmIngles(ctx.feed);
  for (const { site, valve } of IDIOMAS) {
    console.log(`Montando ${site} (${valve})...`);
    const { rotulos, mapa } = rotulosDoJogo(ctx, valve);
    ctx.rotulos[site] = rotulos.interface;
    await gerarItens(ctx, base, site, valve, rotulos, mapa);
    await gerarHerois(ctx, base, site, valve, rotulos, mapa);
  }
  if (!relatar(ctx)) process.exit(1);
  gravarRotulos(ctx.rotulos);
  const versao = gravarTudo(ctx.arquivos);
  console.log(`Gravados ${ctx.arquivos.size} arquivos em public/dicas (versão ${versao}).`);
}

main().catch((erro) => {
  console.error("Erro em gerar-dicas:", erro);
  process.exit(1);
});
