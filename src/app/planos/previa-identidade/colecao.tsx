"use client";

import { useState } from "react";
import { Check, Play } from "lucide-react";
import { AssinaturaSocial, SeloFormacao, type AcabamentoNome } from "@/components/profile/assinatura-social";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { plate } from "@/components/v2/plate";
import type { Textos } from "./textos";
import styles from "./identidade.module.css";

const NOME_EXEMPLO = "Fagulha";
type Acabamento = AcabamentoNome | null;
type Escolha = { acabamento: Acabamento; entrada?: number };

export function ColecaoIdentidade({ t }: { t: Textos }) {
  const [escolha, escolher] = useState<Escolha>({ acabamento: "largada" });
  const [comSelo, setComSelo] = useState(true);
  const [apelido, setApelido] = useState("");
  const nome = apelido.trim() || NOME_EXEMPLO;

  return (
    <div className={styles.colunas}>
      <div className={styles.pecas}>
        <h2 className={styles.sobretitulo}>{t.nomeDoJogador}</h2>
        <p className={styles.ampliada} dir="auto" id="placa-em-destaque" data-fd-previa="placa">
          <AssinaturaSocial nome={nome} acabamento={escolha.acabamento} entrada={escolha.entrada} />
        </p>
        <Opcoes t={t} escolhida={escolha.acabamento} escolher={(acabamento) => escolher({ acabamento })} />
        <button
          type="button"
          className={plate({ kind: "ghost", block: true })}
          onClick={() => escolher((anterior) => ({ acabamento: "convergencia", entrada: (anterior.entrada ?? 0) + 1 }))}
          aria-controls="placa-em-destaque"
        >
          <Play size={16} aria-hidden />
          {t.entrada}
        </button>
        <BlocoDoSelo t={t} comSelo={comSelo} alternar={() => setComSelo((atual) => !atual)} />
      </div>
      <div className={styles.lateral}>
        <MiniPerfil t={t} nome={nome} acabamento={escolha.acabamento} comSelo={comSelo} />
        <label className={styles.apelido}>
          {t.apelido}
          <input type="text" maxLength={42} autoComplete="off" value={apelido} placeholder={NOME_EXEMPLO} onChange={(event) => setApelido(event.target.value)} />
        </label>
      </div>
    </div>
  );
}

function Opcoes({ t, escolhida, escolher }: {
  t: Textos; escolhida: Acabamento; escolher: (acabamento: Acabamento) => void;
}) {
  const opcoes = [
    { label: "Largada", valor: "largada" },
    { label: t.placa, valor: "convergencia" },
    { label: t.semPlaca, valor: null },
  ] as const;
  return (
    <div className={styles.opcoes} role="group" aria-label={t.acabamento}>
      {opcoes.map(({ label, valor }) => (
        <button key={label} type="button" className={plate({ kind: "tab" })} aria-pressed={valor === escolhida} onClick={() => escolher(valor)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function BlocoDoSelo({ t, comSelo, alternar }: { t: Textos; comSelo: boolean; alternar: () => void }) {
  return (
    <section className={styles.blocoDoSelo}>
      <div className={styles.seloAmpliado} aria-hidden><SeloFormacao rotulo={t.selo} /></div>
      <div>
        <p className={styles.sobretitulo}>{t.merito}</p>
        <h2>{t.selo}</h2>
        <p>{t.primeiraPartida}</p>
        <button type="button" className={plate({ kind: "ghost" })} aria-label={t.seloNoMiniperfil} aria-pressed={comSelo} onClick={alternar}>
          {comSelo && <Check size={15} aria-hidden />}
          {comSelo ? t.comSelo : t.semSelo}
        </button>
      </div>
    </section>
  );
}

function MiniPerfil({ t, nome, acabamento, comSelo }: {
  t: Textos; nome: string; acabamento: Acabamento; comSelo: boolean;
}) {
  return (
    <section aria-labelledby="miniperfil-exemplo">
      <h2 id="miniperfil-exemplo" className={styles.sobretitulo}>{t.mini}</h2>
      <div className={styles.miniperfil} data-fd-previa="miniperfil">
        <div className={styles.identidade}>
          <div className={styles.avatar}>
            <XpAvatarRing src="/brand/formuladota-mark.png" alt="" fallback="FD" size={44} level={14} pct={0.86} />
            <span aria-hidden className={styles.presenca} />
          </div>
          <div className={styles.nome}>
            <p dir="auto" className={styles.nick}>
              <AssinaturaSocial nome={nome} acabamento={acabamento} rotuloPrimeiraFormacao={comSelo ? t.selo : undefined} />
            </p>
            <p className={styles.nivel}>{t.nivel} · <span>{t.online}</span></p>
          </div>
        </div>
        <p className={styles.recado}>“{t.recado}”</p>
        <dl className={styles.numeros}>
          {[[t.mvp, "3"], [t.partidas, "18"], [t.funcao, t.meio]].map(([rotulo, valor]) => (
            <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>
          ))}
        </dl>
        <p className={styles.exemplo}>{t.ilustrativo}</p>
      </div>
    </section>
  );
}
