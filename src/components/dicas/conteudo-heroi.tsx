// A caixinha do herói (atributo principal, tipo de ataque, funções, complexidade e a frase do jogo), a do talento e
// a da estatística.

/* eslint-disable @next/next/no-img-element -- ícone oficial de atributo da CDN da Valve, sem otimização. */

import { ATTR_ICON_URL } from "@/lib/dota/hero-assets";
import type { DicaHeroi, RotulosDica, TextoValve as Texto } from "@/lib/dota/dicas/tipos";
import { cn } from "@/lib/utils";
import { Cabecalho, Icone, imagemHeroi } from "./pecas";
import { TextoValve } from "./texto-valve";

const ROTULO = "font-display text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-text-faded";

/** Os três losangos de complexidade da grade de heróis do jogo. */
function Complexidade({ nivel, rotulo }: { nivel: number; rotulo: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className={ROTULO}>{rotulo}</span>
      <span className="flex items-center gap-1" role="img" aria-label={`${nivel}/3`}>
        {[1, 2, 3].map((n) => (
          <span key={n} className={cn("size-2 rotate-45 rounded-[1px]", n <= nivel ? "bg-gold" : "border border-white/20")} />
        ))}
      </span>
    </span>
  );
}

export function ConteudoHeroi({ dica, rotulos }: { dica: DicaHeroi; rotulos: RotulosDica }) {
  return (
    <div className="flex flex-col gap-2.5 p-3">
      <Cabecalho icone={<Icone src={imagemHeroi(dica.slug)} className="h-10 w-[71px]" />} nome={dica.nome} ingles={dica.ingles} />
      <p className="flex items-center gap-1.5 font-body text-[0.75rem] text-text-body">
        <img src={ATTR_ICON_URL[dica.atributo]} alt="" className="size-4" />
        <span className="font-semibold text-text-display">{dica.atributoNome}</span>
        <span className="text-text-faded" aria-hidden="true">·</span>
        <span>{dica.ataque}</span>
      </p>
      {dica.resumo && <p className="font-body text-[0.8125rem] leading-[1.45] text-text-muted">{dica.resumo}</p>}
      {dica.funcoes.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {dica.funcoes.map((f) => (
            <li key={f} className="rounded-sm bg-white/[0.06] px-1.5 py-0.5 font-body text-[0.7rem] text-text-body">
              {f}
            </li>
          ))}
        </ul>
      )}
      <Complexidade nivel={dica.complexidade} rotulo={rotulos.complexidade} />
    </div>
  );
}

export function ConteudoTalento({ texto, rotulos }: { texto: Texto; rotulos: RotulosDica }) {
  return (
    <div className="px-3 py-2.5">
      <p className={ROTULO}>{rotulos.talento}</p>
      <TextoValve texto={texto} className="mt-1 block font-body text-[0.8125rem] leading-snug text-text-body" />
    </div>
  );
}

export function ConteudoEstatistica({ nome, texto }: { nome: string; texto: string }) {
  return (
    <div className="px-3 py-2.5">
      <p className="font-body text-[0.8125rem] font-semibold leading-snug text-text-display">{nome}</p>
      <p className="mt-0.5 font-body text-[0.75rem] leading-snug text-text-muted">{texto}</p>
    </div>
  );
}
