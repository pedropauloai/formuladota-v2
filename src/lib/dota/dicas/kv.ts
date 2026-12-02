// Os arquivos de dados do jogo (KeyValues da Valve: scripts/npc/items.txt e scripts/npc/heroes/*.txt no
// pak01_dir.vpk). O gerador das dicas usa os valores daqui quando o datafeed deixa um marcador sem número.

export type NoKv = { [chave: string]: string | NoKv };

/** Lê um arquivo KeyValues: chaves entre aspas, blocos { }, comentários //. Chave em minúscula. */
export function lerKv(texto: string): NoKv {
  const raiz: NoKv = {};
  const pilha: NoKv[] = [raiz];
  let chave: string | null = null;
  let i = 0;
  const lerToken = (): string | null => {
    while (i < texto.length) {
      const c = texto[i]!;
      if (/\s/.test(c)) i++;
      else if (c === "/" && texto[i + 1] === "/") i = texto.indexOf("\n", i) < 0 ? texto.length : texto.indexOf("\n", i);
      else break;
    }
    if (i >= texto.length) return null;
    const c = texto[i]!;
    if (c === "{" || c === "}") return texto[i++]!;
    if (c === '"') {
      let valor = "";
      for (i++; i < texto.length && texto[i] !== '"'; i++) valor += texto[i] === "\\" ? texto[++i] ?? "" : texto[i];
      i++;
      return `"${valor}`;
    }
    const inicio = i;
    while (i < texto.length && !/[\s{}"]/.test(texto[i]!)) i++;
    return `"${texto.slice(inicio, i)}`;
  };
  for (let token = lerToken(); token !== null; token = lerToken()) {
    const atual = pilha.at(-1)!;
    if (token === "{") {
      const filho: NoKv = {};
      if (chave !== null) atual[chave] = filho;
      pilha.push(filho);
      chave = null;
    } else if (token === "}") {
      if (pilha.length > 1) pilha.pop();
      chave = null;
    } else if (chave === null) {
      chave = token.slice(1).toLowerCase();
    } else if (token.startsWith('"[')) {
      // Condição de plataforma ([$WIN32]) depois do valor: ignora.
    } else {
      atual[chave] = token.slice(1);
      chave = null;
    }
  }
  return raiz;
}

/** "+1.5" soma, "-50" tira, "=175" define, "x2" multiplica; sem sinal, soma. */
export interface BonusJogo {
  valor: number;
  operacao: "+" | "-" | "=" | "x";
}

export interface ValorJogo {
  valores: number[];
  /** Bônus por chave em minúscula: special_bonus_scepter, special_bonus_shard e os talentos. */
  bonus: Record<string, BonusJogo>;
}

export type ValoresJogo = Map<string, Map<string, ValorJogo>>;

const numeros = (texto: string) => texto.trim().split(/\s+/).map((n) => parseFloat(n)).filter((n) => Number.isFinite(n));

// Campos do bloco da habilidade que o texto também usa como marcador.
const CAMPOS_TOPO = ["abilitycooldown", "abilitymanacost", "abilitycastrange", "abilityduration", "abilitychanneltime", "abilitydamage", "abilitycharges", "abilitychargerestoretime"];

function valoresDaHabilidade(bloco: NoKv): Map<string, ValorJogo> {
  const saida = new Map<string, ValorJogo>();
  for (const campo of CAMPOS_TOPO) {
    const valor = bloco[campo];
    if (typeof valor === "string" && numeros(valor).length) saida.set(campo, { valores: numeros(valor), bonus: {} });
  }
  const especiais = bloco.abilityvalues;
  if (typeof especiais !== "object") return saida;
  for (const [nome, valor] of Object.entries(especiais)) {
    if (typeof valor === "string") {
      saida.set(nome, { valores: numeros(valor), bonus: {} });
      continue;
    }
    const bonus: Record<string, BonusJogo> = {};
    for (const [chave, texto] of Object.entries(valor)) {
      if (!chave.startsWith("special_bonus") || typeof texto !== "string") continue;
      const achado = /^([+\-x=]?)\s*(\d+(?:\.\d+)?)/i.exec(texto.trim());
      if (achado) bonus[chave] = { valor: parseFloat(achado[2]!), operacao: (achado[1]!.toLowerCase() || "+") as BonusJogo["operacao"] };
    }
    saida.set(nome, { valores: numeros(typeof valor.value === "string" ? valor.value : ""), bonus });
  }
  return saida;
}

/** Os valores de cada habilidade e item, pelo nome interno, de qualquer arquivo de dados do jogo. */
export function valoresDoJogo(...raizes: NoKv[]): ValoresJogo {
  const saida: ValoresJogo = new Map();
  const juntar = (blocos: NoKv) => {
    for (const [nome, bloco] of Object.entries(blocos)) {
      if (typeof bloco === "object" && (bloco.abilityvalues || bloco.abilitybehavior || bloco.abilitycooldown)) saida.set(nome, valoresDaHabilidade(bloco));
    }
  };
  for (const raiz of raizes) {
    if (typeof raiz.dotaabilities === "object") juntar(raiz.dotaabilities);
    if (typeof raiz.dotaheroes !== "object") continue;
    for (const heroi of Object.values(raiz.dotaheroes)) {
      if (typeof heroi === "object" && typeof heroi.abilitydefinitions === "object") juntar(heroi.abilitydefinitions);
    }
  }
  return saida;
}
