"use client";

// A caixinha da dica: lê o texto (pedido já no primeiro mouse), escolhe o lado que cabe, nunca sai da tela e cresce
// na mesma proporção da página no monitor de 1440 de altura. Carrega sob demanda: nenhuma página leva este código
// de saída, só quem passa o mouse num ícone.

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { dicaDoEvento } from "@/components/match/timeline/event-tip";
import { useNumberFormats } from "@/components/match/timeline/format";
import { computePos, floatingRoot, type FloatingPos } from "@/components/ui/floating-position";
import { panel } from "@/components/v2/plate";
import type { AlvoDica, LadoDica } from "@/lib/dota/dicas/alvo";
import { dicas, type Idioma, type PastaDica } from "@/lib/dota/dicas/carregar";
import { textoEstatistica } from "@/lib/dota/dicas/estatisticas";
import { ROTULOS_DICAS } from "@/lib/dota/dicas/rotulos";
import type { DicaEvento, DicaHabilidade, DicaHeroi, DicaItem } from "@/lib/dota/dicas/tipos";
import { linhaDoTempo } from "@/lib/dota/timeline/tip-source";
import { cn } from "@/lib/utils";
import { ConteudoEvento } from "./conteudo-evento";
import { ConteudoHabilidade } from "./conteudo-habilidade";
import { ConteudoEstatistica, ConteudoHeroi, ConteudoTalento } from "./conteudo-heroi";
import { ConteudoItem } from "./conteudo-item";
import { Esqueleto, Icone, imagemHabilidade, imagemItem } from "./pecas";

type Pedido = { pasta: PastaDica; chave: string };

function pedidoDe(alvo: AlvoDica): Pedido | null {
  if (alvo.tipo === "item" || alvo.tipo === "habilidade") return { pasta: alvo.tipo, chave: alvo.chave };
  if (alvo.tipo === "heroi") return { pasta: "heroi", chave: String(alvo.id) };
  if (alvo.tipo === "talento") return { pasta: "heroi", chave: String(alvo.heroi) };
  return null;
}

/** Começa a buscar a dica no primeiro mouse em cima do ícone, antes de a caixinha abrir. */
export function preCarregar(alvo: AlvoDica, idioma: Idioma): void {
  const pedido = pedidoDe(alvo);
  if (pedido) void dicas.carregar(idioma, pedido.pasta, pedido.chave);
}

/** A dica em memória ou a caminho: undefined enquanto chega, null quando não existe. */
function useDica(pedido: Pedido | null, idioma: Idioma): unknown {
  const pasta = pedido?.pasta;
  const chave = pedido?.chave;
  const [dados, setDados] = useState<unknown>(() => (pasta && chave ? dicas.pronta(idioma, pasta, chave) : null));
  useEffect(() => {
    if (!pasta || !chave || dados !== undefined) return;
    let viva = true;
    void dicas.carregar(idioma, pasta, chave).then((d) => {
      if (viva) setDados(d);
    });
    return () => {
      viva = false;
    };
  }, [pasta, chave, idioma, dados]);
  return dados;
}

/** A dica do acontecimento, montada na hora com a linha do tempo que a aba Gráficos registrou. */
function useEvento(alvo: AlvoDica): DicaEvento | null {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  return useMemo(() => (alvo.tipo === "evento" ? dicaDoEvento(linhaDoTempo(), alvo.ref, t, fmt) : null), [alvo, t, fmt]);
}

const LARGURA: Record<AlvoDica["tipo"], string> = {
  item: "w-[21.5rem]",
  habilidade: "w-[22.5rem]",
  heroi: "w-[19rem]",
  talento: "w-max max-w-[18rem]",
  estatistica: "w-max max-w-[18rem]",
  evento: "w-[19rem]",
};

const ORIGEM: Record<LadoDica, string> = { top: "origin-bottom", bottom: "origin-top", left: "origin-right", right: "origin-left" };

/** O conteúdo de cada tipo; undefined enquanto chega; null quando não há o que mostrar. */
function conteudoDe(alvo: AlvoDica, dados: unknown, idioma: Idioma, evento: DicaEvento | null): ReactNode | null | undefined {
  if (alvo.tipo === "evento") return evento ? <ConteudoEvento dica={evento} /> : null;
  const rotulos = ROTULOS_DICAS[idioma];
  if (alvo.tipo === "estatistica") {
    const texto = textoEstatistica(alvo.id, idioma);
    return texto ? <ConteudoEstatistica nome={texto.nome} texto={texto.texto} /> : null;
  }
  if (dados === undefined || dados === null) return dados;
  if (alvo.tipo === "item") return <ConteudoItem chave={alvo.chave} dica={dados as DicaItem} rotulos={rotulos} />;
  if (alvo.tipo === "habilidade") return <ConteudoHabilidade chave={alvo.chave} dica={dados as DicaHabilidade} rotulos={rotulos} />;
  if (alvo.tipo === "heroi") return <ConteudoHeroi dica={dados as DicaHeroi} rotulos={rotulos} />;
  if (alvo.tipo !== "talento") return null;
  const talento = (dados as DicaHeroi).talentos[alvo.chave];
  return talento ? <ConteudoTalento texto={talento} rotulos={rotulos} /> : null;
}

function esqueletoDe(alvo: AlvoDica): ReactNode {
  if (alvo.tipo === "item") return <Esqueleto icone={<Icone src={imagemItem(alvo.chave)} className="h-[41px] w-14" />} />;
  if (alvo.tipo === "habilidade") return <Esqueleto icone={<Icone src={imagemHabilidade(alvo.chave)} className="size-11" />} />;
  return <Esqueleto />;
}

export interface BolhaDicaProps {
  el: HTMLElement;
  alvo: AlvoDica;
  lado: LadoDica;
  /** Abriu colada em outra dica: sem animação, para correr o mouse pela fileira de ícones. */
  instantanea: boolean;
  idioma: Idioma;
  aoFechar: () => void;
}

export default function BolhaDica({ el, alvo, lado, instantanea, idioma, aoFechar }: BolhaDicaProps) {
  const id = useId();
  const caixa = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<FloatingPos | null>(null);
  const dados = useDica(pedidoDe(alvo), idioma);
  const evento = useEvento(alvo);
  const conteudo = conteudoDe(alvo, dados, idioma, evento);
  const visivel = conteudo !== null;

  // Mede antes da pintura e de novo quando o texto chega e a caixinha cresce: o lado e o encaixe na tela mudam junto.
  useLayoutEffect(() => {
    const bolha = caixa.current;
    if (!bolha) return;
    const medir = () => {
      if (!el.isConnected) return aoFechar();
      const b = bolha.getBoundingClientRect();
      setPos(computePos(el.getBoundingClientRect(), b.width, b.height, lado, "center", 8));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(bolha);
    return () => observador.disconnect();
  }, [el, lado, aoFechar, visivel]);

  // O leitor de tela lê a dica junto com o ícone em foco.
  useEffect(() => {
    if (!visivel) return;
    const antes = el.getAttribute("aria-describedby");
    el.setAttribute("aria-describedby", antes ? `${antes} ${id}` : id);
    return () => {
      if (antes) el.setAttribute("aria-describedby", antes);
      else el.removeAttribute("aria-describedby");
    };
  }, [el, id, visivel]);

  if (!visivel) return null;
  // O site cresce com zoom na tela de 1440 de altura; a caixinha, fora da página, cresce igual ao ícone.
  const zoom = (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
  return createPortal(
    <div
      ref={caixa}
      id={id}
      role="tooltip"
      className="pointer-events-none fixed left-0 top-0 z-[var(--z-takeover)]"
      style={{ transform: pos ? `translate(${Math.round(pos.x)}px, ${Math.round(pos.y)}px)` : undefined, visibility: pos ? "visible" : "hidden" }}
    >
      <div
        style={zoom !== 1 ? { zoom } : undefined}
        className={cn(
          panel(),
          "overflow-hidden shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85),0_0_0_1px_rgba(0,0,0,0.55)]",
          LARGURA[alvo.tipo],
          pos && !instantanea && "animate-in fade-in-0 zoom-in-97 duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:zoom-in-100",
          pos && ORIGEM[pos.side],
        )}
      >
        {conteudo === undefined ? esqueletoDe(alvo) : conteudo}
      </div>
    </div>,
    floatingRoot(document),
  );
}
