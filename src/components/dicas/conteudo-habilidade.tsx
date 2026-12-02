// A caixinha da habilidade como a do cliente do Dota: o cabeçalho (tipo, quem afeta, tipo de dano, imunidade,
// dissipação), o texto, os valores por nível, a melhoria do Cetro e do Fragmento de Aghanim, o intervalo entre
// usos e a mana, e a lore.

import type { DicaHabilidade, LinhaValve, RotulosDica, TextoValve as Texto } from "@/lib/dota/dicas/tipos";
import { Cabecalho, Icone, Secao, TempoEMana, imagemHabilidade, imagemItem } from "./pecas";
import { TextoValve } from "./texto-valve";

const TEXTO = "block font-body text-[0.8125rem] leading-[1.45] text-text-muted";
const ROTULO = "font-display text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-text-faded";

function Linha({ linha }: { linha: LinhaValve }) {
  if ("bonus" in linha) return <TextoValve texto={linha.bonus} className={TEXTO} />;
  return (
    <span className="flex items-baseline justify-between gap-3">
      <span className={ROTULO}>{linha.rotulo}</span>
      <span className="shrink-0 font-body text-[0.8125rem] font-semibold tabular-nums text-text-display">{linha.valor}</span>
    </span>
  );
}

function Aghanim({ icone, titulo, texto }: { icone: string; titulo: string; texto: Texto }) {
  return (
    <Secao>
      <span className="mb-1 flex items-center gap-1.5">
        <Icone src={imagemItem(icone)} className="h-[15px] w-5" />
        <span className="font-body text-[0.75rem] font-semibold text-[#8ec2ff]">{titulo}</span>
      </span>
      <TextoValve texto={texto} className={TEXTO} />
    </Secao>
  );
}

export function ConteudoHabilidade({ chave, dica, rotulos }: { chave: string; dica: DicaHabilidade; rotulos: RotulosDica }) {
  return (
    <>
      <div className="p-3">
        <Cabecalho icone={<Icone src={imagemHabilidade(chave)} className="size-11" />} nome={dica.nome} ingles={dica.ingles} />
        {dica.inata && <p className="mt-2 font-body text-[0.72rem] font-semibold text-gold">{rotulos.inata}</p>}
        {dica.cabecalho.length > 0 && (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
            {dica.cabecalho.map((c) => (
              <div key={c.rotulo} className="contents">
                <dt className={`${ROTULO} leading-5`}>{c.rotulo}</dt>
                <dd className="font-body text-[0.75rem] leading-5 text-text-body">
                  <TextoValve texto={c.valor} />
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {dica.texto.length > 0 && (
        <Secao>
          <TextoValve texto={dica.texto} className={TEXTO} />
        </Secao>
      )}
      {dica.linhas.length > 0 && (
        <Secao className="flex flex-col gap-1">
          {dica.linhas.map((linha, i) => (
            <Linha key={i} linha={linha} />
          ))}
        </Secao>
      )}
      {dica.cetro && <Aghanim icone="ultimate_scepter" titulo={rotulos.cetro} texto={dica.cetro} />}
      {dica.fragmento && <Aghanim icone="aghanims_shard" titulo={rotulos.fragmento} texto={dica.fragmento} />}
      {(dica.recarga || dica.mana) && (
        <Secao className="flex justify-end">
          <TempoEMana recarga={dica.recarga} mana={dica.mana} rotulos={rotulos} />
        </Secao>
      )}
      {dica.lore && (
        <Secao>
          <p className="font-body text-[0.75rem] italic leading-snug text-text-faded">{dica.lore}</p>
        </Secao>
      )}
    </>
  );
}
