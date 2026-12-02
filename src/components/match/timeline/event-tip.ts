// A dica de mouse de cada acontecimento da aba Gráficos (faixas embaixo do gráfico e minimapa): o endereço que o
// ícone leva (data-dica="evento:...") vira a caixinha com quem, quando e quanto. A legenda do mapa diz o que cada
// tipo de ícone é; esta dica conta o que aconteceu naquele.

import type { EventoRef } from "@/lib/dota/dicas/alvo";
import type { DicaEvento } from "@/lib/dota/dicas/tipos";
import type { TimelineData } from "@/lib/dota/timeline/types";
import type { T } from "./event-labels";
import { dicaBatalha, dicaObjetivo, dicaPortal, dicaPredio, dicaRoshanNoInstante, dicaSentinela } from "./event-tip-map";
import { dicaMorte, dicaRecompra, dicaRuna, dicaVitima, type Contexto } from "./event-tip-parts";
import type { NumberFormats } from "./format";

/** A caixinha do acontecimento; null sem a linha do tempo ou quando o acontecimento não existe nela. */
export function dicaDoEvento(data: TimelineData | null, ref: EventoRef, t: T, fmt: NumberFormats): DicaEvento | null {
  if (!data) return null;
  const c: Contexto = { data, t, fmt };
  switch (ref.tipo) {
    case "vitima":
      return dicaVitima(c, ref.jogador, ref.t);
    case "morte":
      return dicaMorte(c, ref.indice);
    case "runa":
      return dicaRuna(c, ref.indice);
    case "recompra":
      return dicaRecompra(c, ref.indice);
    case "sentinela":
      return dicaSentinela(c, ref.indice);
    case "predio": {
      const b = data.buildings.find((x) => x.id === ref.id);
      return b ? dicaPredio(c, b) : null;
    }
    case "objetivo":
      return dicaObjetivo(c, ref.indice);
    case "batalha":
      return dicaBatalha(c, ref.indice);
    case "roshan":
      return dicaRoshanNoInstante(c, ref.t);
    default:
      return dicaPortal(c);
  }
}
