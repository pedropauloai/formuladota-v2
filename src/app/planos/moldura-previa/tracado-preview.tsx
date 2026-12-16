"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { MedalPair } from "@/components/ui/medal-pair";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { Raridade } from "@/components/cosmetics/raridade";
import type { CosmeticRarity } from "@/lib/cosmetics";
import { panel, plate, v2Page } from "@/components/v2/plate";
import { cn } from "@/lib/utils";
import { Aro, type Modelo, type TracadoPreset } from "@/components/cosmetics/aro";
import s from "./provador.module.css";

const PREVIAS = ["aco", "cobre", "mare", "gelo", "tracado", "raio", "coroa", "eclipse"] as const;
const MERITO = ["forja", "dourada", "mistica"] as const;
const PECAS = {
  aco: { nome: "Aço Escovado", grau: "comum", metal: "Aço e rebites" },
  cobre: { nome: "Cobre Batido", grau: "comum", metal: "Cobre e bronze" },
  mare: { nome: "Maré Alta", grau: "raro", metal: "Jade e prata" },
  gelo: { nome: "Geada", grau: "raro", metal: "Cristal e prata" },
  tracado: { nome: "Traçado", grau: "epico", metal: "Esmalte e aço" },
  raio: { nome: "Arco Voltaico", grau: "epico", metal: "Ametista e ferro" },
  coroa: { nome: "Coroa Solar", grau: "lendario", metal: "Ouro e rubi" },
  eclipse: { nome: "Eclipse", grau: "lendario", metal: "Ônix e ouro" },
  forja: { nome: "Fórmula", grau: "raro", metal: "Ferro e esmalte" },
  dourada: { nome: "Dourada", grau: "epico", metal: "Ouro gravado" },
  mistica: { nome: "Mística", grau: "imortal", metal: "Ouro e granada" },
} as const satisfies Record<Modelo, { nome: string; grau: CosmeticRarity; metal: string }>;
const OPCOES = [
  { id: "pulso", titulo: "Brasa" },
  { id: "feixe", titulo: "Feixe" },
  { id: "faiscas", titulo: "Cascata" },
] as const;
const AVATAR = { src: "/brand/formuladota-mark.png", alt: "", fallback: "FD", level: 12, pct: .54 };

export function TracadoPreview() {
  const [modelo, setModelo] = useState<Modelo>("tracado");
  const [preset, setPreset] = useState<TracadoPreset>("faiscas");
  const [ativo, setAtivo] = useState(true);
  const [reflexo, setReflexo] = useState(false);
  const peca = PECAS[modelo];
  const merito = MERITO.some((id) => id === modelo);
  const animavel = !merito || modelo === "mistica";
  const acabamento = merito ? "faiscas" : preset;

  function escolher(id: Modelo) {
    setModelo(id);
    setAtivo(true);
    if (id === "forja" || id === "dourada") setReflexo(false);
  }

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
        <p>Provador · Sua conta não muda.</p>
      </header>
      <div className={s.bancada}>
        <section aria-label="Perfil de exemplo" className={cn(panel("neutral"), s.destaque)}>
          <div className={s.vitrine} data-material={modelo}>
            <div className={s.avatar}>
              {ativo && <Aro modelo={modelo} ativo={animavel && reflexo} preset={acabamento} equipado={merito} />}
              <XpAvatarRing {...AVATAR} size={148} />
            </div>
            <div className={s.descricao} role="status">
              <h2>{ativo ? peca.nome : "Sem moldura"}</h2>
              {ativo && <>
                <Raridade grau={peca.grau} />
                <span className={s.metal}>{peca.metal}</span>
              </>}
            </div>
          </div>
          {!merito && (
            <div className={s.variantes} role="group" aria-label="Intensidade do feixe com faíscas">
              {OPCOES.map(({ id, titulo }) => (
                <button key={id} type="button" className={plate({ kind: "tab" })} aria-pressed={id === preset} data-tracado-amostra={id}
                  onClick={() => { setPreset(id); setAtivo(true); setReflexo(true); }}>{titulo}</button>
              ))}
            </div>
          )}
          <div className={s.acoes}>
            <button type="button" aria-pressed={ativo} className={plate({ kind: "ghost" })}
              onClick={() => { if (ativo) setReflexo(false); setAtivo(!ativo); }}>
              {ativo ? "Ocultar moldura" : "Mostrar moldura"}
            </button>
            {animavel && <button type="button" data-tracado-controle-reflexo="" className={plate({ kind: "ghost" })}
              disabled={!ativo} onClick={() => setReflexo((atual) => !atual)}>
              {reflexo ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
              {reflexo ? "Parar reflexos" : "Reproduzir reflexos"}
            </button>}
            {animavel && <span className={s.reduzido}>Movimento reduzido</span>}
          </div>
        </section>
        <section aria-label="Coleção" className={s.colecao}>
          <div className={s.grupos} role="group" aria-label="Origem das molduras">
            <button type="button" className={plate({ kind: "tab" })} aria-pressed={!merito}
              onClick={() => escolher("tracado")}>Em prévia</button>
            <button type="button" className={plate({ kind: "tab" })} aria-pressed={merito}
              onClick={() => escolher("mistica")}>Por mérito</button>
          </div>
          <p className={s.origem}>{merito ? "Na coleção, conforme seu nível." : "Disponíveis só no provador."}</p>
          <div className={s.grade} role="group" aria-label="Escolher moldura">
            {(merito ? MERITO : PREVIAS).map((id) => (
              <button key={id} type="button" className={cn(panel("neutral"), s.amostra)}
                aria-pressed={modelo === id && ativo} data-modelo={id}
                onClick={() => escolher(id)}>
                <span aria-hidden className={s.mini}><Aro modelo={id} /></span>
                <span className={s.texto}>
                  <strong>{PECAS[id].nome}</strong>
                  <Raridade grau={PECAS[id].grau} />
                </span>
              </button>
            ))}
          </div>
          <div className={s.lista} data-tracado-tamanho="24">
            <div className={s.avatar}>
              {ativo && <Aro modelo={modelo} equipado={merito} />}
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
