// Desenha o texto da Valve já resolvido pelo gerador: o número em destaque branco, como no cliente do Dota, e o
// destaque colorido do jogo (tipo de dano, "Sim" verde) com a cor que veio do arquivo de idioma. A linha em branco
// do texto vira espaço curto entre parágrafos, e o número por nível ("4 / 8 / 12 / 16") não quebra no meio.

import type { TextoValve as Texto, Trecho } from "@/lib/dota/dicas/tipos";
import { cn } from "@/lib/utils";

const COR = /^#[0-9a-f]{6}$/i;

function Pedaco({ trecho }: { trecho: Exclude<Trecho, string> }) {
  const [texto, estilo, cor] = trecho;
  if (estilo === "v") return <span className="whitespace-nowrap font-semibold text-text-display">{texto}</span>;
  if (estilo === "b") return <strong className="font-semibold text-text-body">{texto}</strong>;
  if (estilo === "i") return <em>{texto}</em>;
  if (estilo === "m") return <span className="text-text-faded">{texto}</span>;
  return (
    <span className="font-semibold text-text-display" style={cor && COR.test(cor) ? { color: cor } : undefined}>
      {texto}
    </span>
  );
}

/** Separa o texto nos parágrafos da Valve (a linha em branco entre eles). */
function paragrafos(texto: Texto): Texto[] {
  const saida: Texto[] = [[]];
  for (const trecho of texto) {
    if (typeof trecho !== "string") {
      saida.at(-1)!.push(trecho);
      continue;
    }
    trecho.split(/\n{2,}/).forEach((parte, i) => {
      if (i > 0) saida.push([]);
      if (parte) saida.at(-1)!.push(parte);
    });
  }
  return saida.filter((p) => p.length > 0);
}

const desenhar = (texto: Texto) => texto.map((trecho, i) => (typeof trecho === "string" ? trecho : <Pedaco key={i} trecho={trecho} />));

export function TextoValve({ texto, className }: { texto: Texto; className?: string }) {
  const lista = paragrafos(texto);
  if (lista.length <= 1) return <span className={cn("whitespace-pre-line", className)}>{desenhar(lista[0] ?? [])}</span>;
  return (
    // O flex vem depois da classe de quem usa: um "block" dela não desfaz o espaço entre os parágrafos.
    <span className={cn(className, "flex flex-col gap-[0.45em] whitespace-pre-line")}>
      {lista.map((p, i) => (
        <span key={i}>{desenhar(p)}</span>
      ))}
    </span>
  );
}
