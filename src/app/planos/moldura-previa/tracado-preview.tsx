"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { MedalPair } from "@/components/ui/medal-pair";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { Raridade, type RaridadePrevia } from "@/components/planos/raridade-previa";
import { panel, plate, v2Page } from "@/components/v2/plate";
import { cn } from "@/lib/utils";
import { Aro, type Modelo, type TracadoPreset } from "@/components/cosmetics/aro";
import s from "./provador.module.css";

const PECAS = {
  aco: { nome: "Aço Escovado", grau: "comum", metal: "Aço e rebites" },
  mare: { nome: "Maré Alta", grau: "raro", metal: "Jade e prata" },
  tracado: { nome: "Traçado", grau: "epico", metal: "Esmalte e aço" },
  coroa: { nome: "Coroa Solar", grau: "lendario", metal: "Ouro e rubi" },
} as const satisfies Partial<Record<Modelo, { nome: string; grau: RaridadePrevia; metal: string }>>;
type Amostra = keyof typeof PECAS;
const OPCOES = [
  { id: "pulso", titulo: "Pulso leve" },
  { id: "feixe", titulo: "Feixe contínuo" },
  { id: "faiscas", titulo: "Feixe + faíscas" },
] as const;
const AVATAR = { src: "/brand/formuladota-mark.png", alt: "", fallback: "FD", level: 12, pct: .54 };

export function TracadoPreview() {
  const [modelo, setModelo] = useState<Amostra>("tracado");
  const [preset, setPreset] = useState<TracadoPreset>("faiscas");
  const [ativo, setAtivo] = useState(true);
  const [reflexo, setReflexo] = useState(false);
  const peca = PECAS[modelo];

  useEffect(() => {
    const preferencia = window.matchMedia("(prefers-reduced-motion: reduce)");
    function ajustarMovimento() {
      if (preferencia.matches) setReflexo(false);
    }
    preferencia.addEventListener("change", ajustarMovimento);
    return () => preferencia.removeEventListener("change", ajustarMovimento);
  }, []);

  return (
    <div className={cn(v2Page, s.pagina)} data-tracado-previa="" data-ativo={ativo ? "sim" : "nao"}>
      <header className={s.cabecalho}>
        <h1>Molduras</h1>
        <p>Prévia · Sua conta não muda.</p>
      </header>
      <div className={s.bancada}>
        <section aria-label="Perfil de exemplo" className={cn(panel("neutral"), s.destaque)}>
          <div className={s.vitrine} data-material={modelo}>
            <div className={s.avatar}>
              {ativo && <Aro modelo={modelo} ativo={reflexo} preset={preset} />}
              <XpAvatarRing {...AVATAR} size={116} />
            </div>
            <div className={s.descricao} role="status">
              <h2>{ativo ? peca.nome : "Sem moldura"}</h2>
              {ativo && <Raridade grau={peca.grau} />}
            </div>
          </div>
          {modelo === "tracado" && (
            <div className={s.variantes} role="group" aria-label="Acabamento da Traçado">
              {OPCOES.map(({ id, titulo }) => (
                <button key={id} type="button" className={plate({ kind: "tab" })} aria-pressed={id === preset} data-tracado-amostra={id}
                  onClick={() => { setPreset(id); setAtivo(true); }}>{titulo}</button>
              ))}
            </div>
          )}
          <div className={s.acoes}>
            <button type="button" aria-pressed={ativo} className={plate({ kind: "ghost" })}
              onClick={() => { if (ativo) setReflexo(false); setAtivo(!ativo); }}>
              {ativo ? "Ocultar moldura" : "Mostrar moldura"}
            </button>
            <button type="button" data-tracado-controle-reflexo="" className={plate({ kind: "ghost" })}
              disabled={!ativo} onClick={() => setReflexo((atual) => !atual)}>
              {reflexo ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
              {reflexo ? "Parar reflexos" : "Reproduzir reflexos"}
            </button>
            <span className={s.reduzido}>Movimento reduzido</span>
          </div>
        </section>
        <section aria-label="Coleção" className={s.colecao}>
          <div className={s.grade} role="group" aria-label="Escolher moldura">
            {(Object.keys(PECAS) as Amostra[]).map((id) => (
              <button key={id} type="button" className={cn(panel("neutral"), s.amostra)}
                aria-pressed={modelo === id && ativo} data-modelo={id}
                onClick={() => { setModelo(id); setAtivo(true); }}>
                <span aria-hidden className={s.mini}><Aro modelo={id} /></span>
                <span className={s.texto}>
                  <strong>{PECAS[id].nome}</strong>
                  <Raridade grau={PECAS[id].grau} />
                </span>
                <span className={s.metal}>{PECAS[id].metal}</span>
              </button>
            ))}
          </div>
          <div className={s.lista} data-tracado-tamanho="24">
            <div className={s.avatar}>
              {ativo && <Aro modelo={modelo} preset={preset} />}
              <XpAvatarRing {...AVATAR} size={24} />
            </div>
            <MedalPair dotaRank="legend" dotaStars={3} size="sm" />
            <strong>Vigia</strong>
            <span>Na lista</span>
          </div>
        </section>
      </div>
    </div>
  );
}
