"use client";

import { useState } from "react";
import { Check, Play } from "lucide-react";
import { AssinaturaSocial } from "@/components/profile/assinatura-social";
import { Raridade, type RaridadePrevia } from "@/components/planos/raridade-previa";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { plate } from "@/components/v2/plate";
import { Gravura, type Selo } from "./gravura";
import { Entrada, type Estilo } from "./entrada";
import type { Textos } from "./textos";
import styles from "./identidade.module.css";

const NOME_EXEMPLO = "Fagulha";
type Acabamento = Estilo | null;
type Escolha = { acabamento: Acabamento; entrada?: number };

const PLACAS = {
  largada: "comum", mare: "raro", convergencia: "epico", sol: "lendario",
} as const satisfies Record<NonNullable<Acabamento>, RaridadePrevia>;
const SELOS = {
  olho: "comum", mapa: "comum", formacao: "raro", farol: "raro",
  juntos: "epico", funcoes: "epico", brasa: "lendario", tempo: "lendario",
} as const satisfies Record<Selo, RaridadePrevia>;

export function Placa({ nome, acabamento, entrada }: Escolha & { nome: string }) {
  if (!acabamento) return <bdi>{nome}</bdi>;
  return (
    <span className={styles.palco} data-placa-ativa={acabamento}>
      <AcabamentoPlaca nome={nome} acabamento={acabamento} />
      {entrada !== undefined && <Entrada key={entrada} estilo={acabamento} />}
    </span>
  );
}

function AcabamentoPlaca({ nome, acabamento }: { nome: string; acabamento: Estilo }) {
  if (acabamento !== "mare" && acabamento !== "sol") {
    return <AssinaturaSocial nome={nome} acabamento={acabamento} />;
  }
  return (
    <span className={styles.placa} data-fd-acabamento={acabamento}>
      <bdi>{nome}</bdi>
      <svg viewBox="0 0 80 48" aria-hidden>
        {acabamento === "mare" ? <>
          <path d="M3 40Q15 37 24 19Q38-9 67 11Q49 8 47 22Q42 45 3 40" fill="#30988d" />
          <path d="M4 40Q19 34 24 19Q40-9 67 11Q44 3 34 24Q26 40 4 40" fill="#c9fff2" />
          <path d="M51 36Q67 20 52 20Q60 12 69 18Q80 31 51 36" fill="#83e7d2" />
          <path d="M0 45Q33 39 39 29Q58 44 75 31Q52 50 0 45" fill="#86e6ec" />
        </> : <>
          <path d="M8 40 0 4 26 21 39 0 53 21 78 4 68 40Z" fill="var(--color-gold-muted)" />
          <path d="M1 6 21 28 39 0 54 29 77 5 64 36 40 31 13 36Z" fill="var(--color-gold-bright)" />
          <path d="M38 8 51 24 38 43 26 24Z" fill="var(--color-brand-primary)" stroke="var(--color-gold-cream)" strokeWidth="2" />
          <path d="M38 9 38 28 28 24Z" fill="#ffa571" />
          <path d="M9 45 23 40 53 40 68 45Z" fill="var(--color-gold)" />
        </>}
      </svg>
    </span>
  );
}

export function ColecaoIdentidade({ t }: { t: Textos }) {
  const [escolha, escolher] = useState<Escolha>({ acabamento: "largada" });
  const [selo, setSelo] = useState<Selo>("formacao");
  const [comSelo, setComSelo] = useState(true);
  const [apelido, setApelido] = useState("");
  const nome = apelido.trim() || NOME_EXEMPLO;
  const titulos = { largada: t.largada, convergencia: t.placa, mare: t.mare, sol: t.sol };
  const rotulos = {
    formacao: t.selo, olho: t.olho, juntos: t.juntos, mapa: t.mapa,
    farol: t.farol, funcoes: t.funcoes, brasa: t.brasa, tempo: t.tempo,
  };
  const condicoes = {
    formacao: t.primeiraPartida, olho: t.observar, juntos: t.repetir, mapa: t.rever,
    farol: t.apoiar, funcoes: t.variar, brasa: t.dominar, tempo: t.durar,
  };
  const estilo = escolha.acabamento;
  function reproduzir(acabamento: Estilo) {
    escolher((anterior) => ({ acabamento, entrada: (anterior.entrada ?? 0) + 1 }));
  }
  const grau = SELOS[selo];

  return (
    <div className={styles.colunas}>
      <div className={styles.pecas}>
        <div className={styles.linha}>
          <h2 className={styles.sobretitulo}>{t.nomeDoJogador}</h2>
          {estilo && <Raridade grau={PLACAS[estilo]} rotulo={t.graus[PLACAS[estilo]]} />}
        </div>
        <p className={styles.ampliada} dir="auto" id="placa-em-destaque" data-fd-previa="placa">
          <Placa nome={nome} {...escolha} />
        </p>
        <div className={styles.opcoes} role="group" aria-label={t.acabamento}>
          {(Object.keys(PLACAS) as (keyof typeof PLACAS)[]).map((valor) => (
            <button key={valor} type="button" data-placa={valor} className={plate({ kind: "tab" })} aria-pressed={valor === estilo}
              onClick={() => reproduzir(valor)}>{titulos[valor]}</button>
          ))}
          <button type="button" className={plate({ kind: "tab" })} aria-pressed={!estilo}
            onClick={() => escolher({ acabamento: null })}>{t.semPlaca}</button>
        </div>
        <button type="button" className={plate({ kind: "ghost", block: true })}
          disabled={!estilo} onClick={() => estilo && reproduzir(estilo)}
          aria-controls="placa-em-destaque miniperfil-placa">
          <Play size={16} aria-hidden />{estilo ? t.entrada + " · " + titulos[estilo] : t.entrada}
        </button>
        <section className={styles.blocoDoSelo}>
          <div className={styles.seloAmpliado} aria-hidden><Gravura tipo={selo} rotulo={rotulos[selo]} /></div>
          <div>
            <div className={styles.linha}>
              <p className={styles.sobretitulo}>{t.merito}</p>
              <Raridade grau={grau} rotulo={t.graus[grau]} />
            </div>
            <h2 aria-live="polite">{rotulos[selo]}</h2>
            <p>{condicoes[selo]}</p>
            <button type="button" className={plate({ kind: "ghost" })} aria-label={t.seloNoMiniperfil}
              aria-pressed={comSelo} onClick={() => setComSelo(!comSelo)}>
              {comSelo && <Check size={15} aria-hidden />}{comSelo ? t.comSelo : t.semSelo}
            </button>
          </div>
          <div className={styles.fita} role="group" aria-label={t.merito}>
            {(Object.keys(SELOS) as Selo[]).map((id) => (
              <button type="button" key={id} data-selo={id} data-grau={SELOS[id]} className={plate({ kind: "tab" })}
                aria-label={rotulos[id] + " · " + t.graus[SELOS[id]]}
                aria-pressed={selo === id} onClick={() => { setSelo(id); setComSelo(true); }}>
                <Gravura tipo={id} rotulo={rotulos[id]} />
              </button>
            ))}
          </div>
        </section>
      </div>
      <div className={styles.lateral}>
        <section aria-labelledby="miniperfil-exemplo">
          <h2 id="miniperfil-exemplo" className={styles.sobretitulo}>{t.mini}</h2>
          <div className={styles.miniperfil} data-fd-previa="miniperfil">
            <div className={styles.identidade}>
              <div className={styles.avatar}>
                <XpAvatarRing src="/brand/formuladota-mark.png" alt="" fallback="FD" size={44} level={14} pct={0.86} />
                <span aria-hidden className={styles.presenca} />
              </div>
              <div className={styles.nome}>
                <p className={styles.nick}>
                  <span dir="auto" id="miniperfil-placa"><Placa nome={nome} {...escolha} /></span>
                  {comSelo && <Gravura tipo={selo} rotulo={rotulos[selo]} />}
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
        <label className={styles.apelido}>
          {t.apelido}
          <input type="text" maxLength={42} autoComplete="off" value={apelido} placeholder={NOME_EXEMPLO} onChange={(event) => setApelido(event.target.value)} />
        </label>
      </div>
    </div>
  );
}
