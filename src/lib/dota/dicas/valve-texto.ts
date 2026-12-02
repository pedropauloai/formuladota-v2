// O texto das dicas como a Valve escreve: marcadores %valor% que viram os números do jogo, %% que vira %,
// {s:valor} dos talentos e o pouco de HTML do cliente (<b>, <i>, <br>, <font color>, o destaque
// GameplayValues). Sai em trechos simples, que o navegador desenha sem HTML cru. Sem rede e sem disco: o
// gerador (scripts/dota/gerar-dicas.ts) e os testes usam o mesmo código.

import type { Estilo, TextoValve, Trecho } from "./tipos";

/** Os valores por nível de um marcador, ou null quando o item ou a habilidade não tem esse valor. */
export type Resolvedor = (nome: string) => readonly number[] | null;

// Quatro casas tiram a sobra do ponto flutuante (3.6000001) sem perder valor de verdade (0.0425).
const CASAS = 4;

export function formatarNumero(valor: number): string {
  if (!Number.isFinite(valor)) return "0";
  const arredondado = Number(valor.toFixed(CASAS));
  return String(Object.is(arredondado, -0) ? 0 : arredondado);
}

/** "25 / 30 / 35 / 40", ou um valor só quando todos os níveis são iguais. true põe "%" em cada um. */
export function formatarValores(valores: readonly number[], porcentagem: boolean | string = false): string {
  if (valores.length === 0) return "";
  const textos = valores.map(formatarNumero);
  const iguais = textos.every((t) => t === textos[0]);
  const sufixo = porcentagem === true ? "%" : porcentagem || "";
  return (iguais ? textos.slice(0, 1) : textos).map((t) => `${t}${sufixo}`).join(" / ");
}

// "Em inglês: <b><font color='#F2A93E'>Blink Dagger</font></b>": a linha que a Valve põe nos outros idiomas.
const LINHA_INGLES = /[ \t]*[^\n<>]*:[ \t]*<b><font color=['"]#F2A93E['"]>([^<]+)<\/font><\/b>\.?/i;

/** Tira do texto a linha do nome em inglês e devolve o nome à parte. */
export function separarIngles(texto: string): { texto: string; ingles: string | null } {
  const achado = LINHA_INGLES.exec(texto);
  if (!achado) return { texto, ingles: null };
  const antes = texto.slice(0, achado.index).replace(/\s+$/, "");
  const depois = texto.slice(achado.index + achado[0].length).replace(/^\s+/, "");
  const junta = antes && depois ? "\n" : "";
  return { texto: `${antes}${junta}${depois}`, ingles: decodificar(achado[1]!.trim()) };
}

/** Os blocos de um item: cada <h1> ("Ativa: Avatar") com o texto que vem depois dele. */
export function blocosHtml(html: string): { titulo: string | null; html: string }[] {
  const blocos: { titulo: string | null; html: string }[] = [];
  const titulo = /<h1>([\s\S]*?)<\/h1>/gi;
  let atual: string | null = null;
  let desde = 0;
  for (let achado = titulo.exec(html); achado; achado = titulo.exec(html)) {
    const trecho = html.slice(desde, achado.index);
    if (atual !== null || trecho.trim()) blocos.push({ titulo: atual, html: trecho });
    atual = decodificar(achado[1]!.replace(/<[^>]+>/g, "")).trim();
    desde = titulo.lastIndex;
  }
  const resto = html.slice(desde);
  if (atual !== null || resto.trim()) blocos.push({ titulo: atual, html: resto });
  return blocos;
}

const MARCADORES = /%([A-Za-z_][A-Za-z0-9_]*)%|\{[a-z]:([A-Za-z0-9_]+)\}/g;
// Uma frase termina no ponto seguido de espaço, na quebra de linha ou no <br>.
const FIM_DE_FRASE = /(<br\s*\/?>|\n|(?<=\.)[ \t]+)/i;

/** Tira as frases que usam um marcador que `remover` aponta (o número dele não existe fora da partida). */
export function semFrasesCom(html: string, remover: (marcador: string) => boolean): string {
  return html
    .split(FIM_DE_FRASE)
    .filter((pedaco) => ![...pedaco.matchAll(MARCADORES)].some((m) => remover(m[1] ?? m[2]!)))
    .join("")
    .replace(/[ \t]{2,}/g, " ");
}

const ENTIDADES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodificar(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (inteiro, nome: string) => {
    if (nome.startsWith("#x") || nome.startsWith("#X")) return String.fromCodePoint(parseInt(nome.slice(2), 16));
    if (nome.startsWith("#")) return String.fromCodePoint(parseInt(nome.slice(1), 10));
    return ENTIDADES[nome.toLowerCase()] ?? inteiro;
  });
}

interface Pedaco {
  texto: string;
  estilo?: Estilo;
  cor?: string;
}

interface Aberta {
  tag: string;
  estilo?: Estilo;
  cor?: string;
}

// Cor neutra clara é ênfase; neutra escura é texto apagado; cor de verdade fica com o destaque e a cor.
function estiloDaCor(cor: string): Pick<Aberta, "estilo" | "cor"> {
  const hex = cor.length === 4 ? cor.replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3") : cor.slice(0, 7);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  if (Math.max(r, g, b) - Math.min(r, g, b) < 16) return { estilo: r >= 200 ? "s" : "m" };
  return { estilo: "s", cor: hex.toLowerCase() };
}

function abrirTag(bruta: string): Aberta | null {
  const nome = /^([a-z0-9]+)/i.exec(bruta)?.[1]?.toLowerCase() ?? "";
  if (nome === "b" || nome === "strong" || nome === "h1") return { tag: nome, estilo: "b" };
  if (nome === "i" || nome === "em") return { tag: nome, estilo: "i" };
  if (nome === "font") {
    const cor = /color\s*=\s*['"]?(#[0-9a-f]{3}(?:[0-9a-f]{3})?)\b/i.exec(bruta)?.[1];
    return { tag: nome, ...(cor ? estiloDaCor(cor) : {}) };
  }
  if (nome === "span") return { tag: nome, ...(/Gameplay(Values|Variable)/.test(bruta) ? { estilo: "s" as const } : {}) };
  return null;
}

class Montador {
  readonly pedacos: Pedaco[] = [];
  private readonly abertas: Aberta[] = [];

  texto(texto: string): void {
    const ativa = [...this.abertas].reverse().find((a) => a.estilo);
    this.juntar({ texto, estilo: ativa?.estilo, cor: ativa?.cor });
  }

  valor(texto: string): void {
    this.juntar({ texto, estilo: "v" });
  }

  tag(bruta: string): void {
    const fechando = bruta.startsWith("/");
    const nome = /^\/?\s*([a-z0-9]+)/i.exec(bruta)?.[1]?.toLowerCase() ?? "";
    if (nome === "br") return this.texto("\n");
    if (fechando) {
      const onde = this.abertas.map((a) => a.tag).lastIndexOf(nome);
      if (onde >= 0) this.abertas.splice(onde);
      if (nome === "h1") this.texto("\n");
      return;
    }
    const aberta = abrirTag(bruta);
    if (aberta && !bruta.endsWith("/")) this.abertas.push(aberta);
  }

  private juntar(pedaco: Pedaco): void {
    const ultimo = this.pedacos.at(-1);
    if (ultimo && ultimo.estilo === pedaco.estilo && ultimo.cor === pedaco.cor) ultimo.texto += pedaco.texto;
    else this.pedacos.push(pedaco);
  }
}

// Depois do marcador, "%%" (ou o espaço fino do espanhol e "%%") põe a porcentagem em cada nível.
function sufixoPorcentagem(html: string, desde: number): { sufixo: string | false; fim: number } {
  if (html.startsWith("%%", desde)) return { sufixo: "%", fim: desde + 2 };
  const espaco = html[desde];
  if ((espaco === " " || espaco === " ") && html.startsWith("%%", desde + 1)) return { sufixo: `${espaco}%`, fim: desde + 3 };
  return { sufixo: false, fim: desde };
}

const NOME_MARCADOR = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** O texto da Valve com os números no lugar, em trechos. `faltando` lista os marcadores sem valor. */
export function textoValve(html: string, resolver: Resolvedor): { trechos: TextoValve; faltando: string[] } {
  const montador = new Montador();
  const faltando: string[] = [];
  const marcador = (nome: string, sufixo: string | false) => {
    const valores = resolver(nome);
    if (valores === null) faltando.push(nome);
    else montador.valor(formatarValores(valores, sufixo));
  };
  let i = 0;
  while (i < html.length) {
    const c = html[i]!;
    if (c === "<") {
      const fim = html.indexOf(">", i);
      if (fim < 0) {
        montador.texto(decodificar(html.slice(i)));
        break;
      }
      montador.tag(html.slice(i + 1, fim).trim());
      i = fim + 1;
      continue;
    }
    if (c === "%") {
      if (html[i + 1] === "%") {
        montador.texto("%");
        i += 2;
        continue;
      }
      const fim = html.indexOf("%", i + 1);
      const nome = fim < 0 ? "" : html.slice(i + 1, fim);
      if (NOME_MARCADOR.test(nome)) {
        const { sufixo, fim: depois } = sufixoPorcentagem(html, fim + 1);
        marcador(nome, sufixo);
        i = depois;
        continue;
      }
      montador.texto("%");
      i += 1;
      continue;
    }
    if (c === "{") {
      const achado = /^\{[a-z]:([A-Za-z0-9_]+)\}/.exec(html.slice(i, i + 96));
      if (achado) {
        marcador(achado[1]!, false);
        i += achado[0].length;
        continue;
      }
    }
    if (c === "&") {
      const achado = /^&(#x[0-9a-f]+|#\d+|[a-z]+);/i.exec(html.slice(i, i + 12));
      if (achado) {
        montador.texto(decodificar(achado[0]));
        i += achado[0].length;
        continue;
      }
    }
    montador.texto(c === "\r" ? "" : c);
    i += 1;
  }
  return { trechos: emTrechos(limpar(montador.pedacos)), faltando };
}

// Espaço colado na quebra de linha some, três quebras viram duas e as pontas do texto saem.
function limpar(pedacos: Pedaco[]): Pedaco[] {
  const limpos = pedacos.map((p) => ({ ...p, texto: p.texto.replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n").replace(/\n{3,}/g, "\n\n") }));
  for (let k = 0; k + 1 < limpos.length; k++) {
    const atual = limpos[k]!;
    const proximo = limpos[k + 1]!;
    if (proximo.texto.startsWith("\n")) atual.texto = atual.texto.replace(/[ \t]+$/, "");
    if (atual.texto.endsWith("\n")) proximo.texto = proximo.texto.replace(/^[ \t]+/, "");
  }
  const primeiro = limpos[0];
  if (primeiro) primeiro.texto = primeiro.texto.replace(/^[ \t\n]+/, "");
  const ultimo = limpos.at(-1);
  if (ultimo) ultimo.texto = ultimo.texto.replace(/[ \t\n]+$/, "");
  return limpos.filter((p) => p.texto !== "");
}

function emTrechos(pedacos: Pedaco[]): TextoValve {
  return pedacos.map((p): Trecho => {
    if (!p.estilo) return p.texto;
    if (p.estilo === "s" && p.cor) return [p.texto, "s", p.cor];
    return [p.texto, p.estilo];
  });
}
