// A caixinha do item, na ordem do cliente do Dota: imagem, nome e custo; bônus; cada bloco (ativa com intervalo
// entre usos e mana, passiva); a receita com as peças; e a frase de lore.

import type { DicaItem, RotulosDica } from "@/lib/dota/dicas/tipos";
import { Cabecalho, Custo, Icone, Secao, TempoEMana, imagemItem } from "./pecas";
import { TextoValve } from "./texto-valve";

const TEXTO = "block font-body text-[0.8125rem] leading-[1.45] text-text-muted";

function Componentes({ dica, rotulos }: { dica: DicaItem; rotulos: RotulosDica }) {
  if (!dica.componentes?.length) return null;
  return (
    <div className="flex items-center gap-2">
      <span className="font-display text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-text-faded">{rotulos.receita}</span>
      <span className="flex flex-wrap items-center gap-1">
        {dica.componentes.map((c, i) => (
          <span key={`${c.chave}-${i}`} className="flex flex-col items-center gap-0.5">
            <Icone src={imagemItem(c.chave)} className="h-[22px] w-[30px]" />
            <span className="sr-only">{c.nome}</span>
            {c.custo > 0 && <span className="font-body text-[0.6rem] leading-none tabular-nums text-gold/80">{c.custo}</span>}
          </span>
        ))}
      </span>
    </div>
  );
}

export function ConteudoItem({ chave, dica, rotulos }: { chave: string; dica: DicaItem; rotulos: RotulosDica }) {
  return (
    <>
      <div className="p-3">
        <Cabecalho
          icone={<Icone src={imagemItem(chave)} className="h-[41px] w-14" />}
          nome={dica.nome}
          ingles={dica.ingles}
          lado={dica.custo > 0 ? <Custo valor={dica.custo} rotulo={rotulos.ouro} /> : undefined}
        />
        {dica.neutro && <TextoValve texto={dica.neutro} className="mt-2 block font-body text-[0.72rem] text-text-faded" />}
      </div>
      {dica.bonus.length > 0 && (
        <Secao>
          <ul className="flex flex-col gap-0.5">
            {dica.bonus.map((linha, i) => (
              <li key={i} className={TEXTO}>
                <TextoValve texto={linha} />
              </li>
            ))}
          </ul>
        </Secao>
      )}
      {dica.blocos.map((bloco, i) => (
        <Secao key={i}>
          {bloco.titulo && (
            <div className={bloco.ativo ? "-mx-1 mb-1.5 flex items-center justify-between gap-3 rounded-sm bg-white/[0.05] px-1 py-1" : "mb-1 flex items-center justify-between gap-3"}>
              <span className="font-body text-[0.8125rem] font-semibold leading-snug text-text-display">{bloco.titulo}</span>
              <TempoEMana recarga={bloco.recarga} mana={bloco.mana} rotulos={rotulos} />
            </div>
          )}
          <TextoValve texto={bloco.texto} className={TEXTO} />
        </Secao>
      ))}
      {(dica.componentes?.length || dica.lore) && (
        <Secao className="flex flex-col gap-2">
          <Componentes dica={dica} rotulos={rotulos} />
          {dica.lore && <p className="font-body text-[0.75rem] italic leading-snug text-text-faded">{dica.lore}</p>}
        </Secao>
      )}
    </>
  );
}
