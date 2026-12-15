"use client";

import { useState } from "react";
import { MiniProfilePanel } from "@/components/client-shell/mini-profile-panel";
import { MedalPair } from "@/components/ui/medal-pair";
import type { TracadoPreset } from "@/components/ui/tracado-frame";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { Panel, plate, v2Page } from "@/components/v2";
import type { FrameAsset } from "@/lib/cosmetics";
import { cn } from "@/lib/utils";

const TRACADO: FrameAsset = { kind: "tracado" };
const NOME = "Jogador de teste";
const NIVEL = 12;
const XP = 0.54;
const PATENTE = { rank: "legend", stars: 3 } as const;
const OPCOES = [
  { id: "pulso", titulo: "Pulso leve", detalhe: "Contorno sempre visível" },
  { id: "feixe", titulo: "Feixe contínuo", detalhe: "Luz nos dois cantos" },
  { id: "faiscas", titulo: "Feixe + faíscas", detalhe: "Chanfro metálico e faíscas pontuais" },
] as const satisfies readonly { id: TracadoPreset; titulo: string; detalhe: string }[];

export function TracadoPreview() {
  const [ativo, setAtivo] = useState(false);
  const [reflexo, setReflexo] = useState(false);
  const frame = ativo ? TRACADO : null;

  return (
    <div className={cn(v2Page, "mx-auto w-full max-w-5xl px-4 py-5 sm:px-8 sm:py-10")} data-tracado-previa data-ativo={ativo ? "sim" : "nao"}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-display text-xs font-semibold uppercase tracking-widest text-text-muted">Prévia local</p>
          <h1 className="font-display-condensed text-4xl font-bold uppercase text-text-display">Moldura Traçado</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={ativo}
            aria-describedby="tracado-estado"
            className={cn(plate({ kind: "ghost" }), "min-h-11 focus-visible:ring-2 focus-visible:ring-gold", ativo && "shadow-[inset_0_-2px_0_var(--color-brand-primary)]")}
            onClick={() => {
              if (ativo) setReflexo(false);
              setAtivo(!ativo);
            }}
          >
            Experimentar moldura
          </button>
          <button
            type="button"
            data-tracado-controle-reflexo=""
            className={cn(plate({ kind: "ghost" }), "min-h-11 min-w-44 focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50")}
            disabled={!ativo}
            onClick={() => setReflexo((atual) => !atual)}
          >
            {reflexo ? "Parar reflexos" : "Reproduzir reflexos"}
          </button>
        </div>
      </div>
      <Panel as="section" aria-labelledby="tracado-comparar" className="p-4 sm:p-6">
        <h2 id="tracado-comparar" className="mb-4 font-display text-sm font-semibold uppercase tracking-widest text-text-muted">Perfil · comparar efeito</h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {OPCOES.map(({ id, titulo, detalhe }) => (
            <li key={id} className="min-w-0 rounded-sm border border-border-subtle bg-bg-deep/30 px-3 py-3" data-tracado-amostra={id}>
              <h3 className="font-display text-base font-bold text-text-display">{titulo}</h3>
              <p className="mb-2 text-xs text-text-muted">{detalhe}</p>
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-4" data-tracado-tamanho="72">
                <XpAvatarRing alt={NOME} fallback="JT" level={NIVEL} pct={XP} size={72} frame={frame} tracadoReflexo={ativo && reflexo} tracadoPreset={id} />
                <MedalPair dotaRank={PATENTE.rank} dotaStars={PATENTE.stars} size="sm" className="shrink-0" />
                <p className="min-w-0 font-display text-sm font-bold leading-tight text-text-display">{NOME}</p>
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel as="section" aria-label="Identidade na lista" className="mt-3 p-4 sm:p-6">
        <p className="mb-4 font-display text-sm font-semibold uppercase tracking-widest text-text-muted">Lista de jogadores · estática</p>
        <div className="flex items-center gap-2.5 px-1" data-tracado-tamanho="24">
          <XpAvatarRing alt={NOME} fallback="JT" level={NIVEL} pct={XP} size={24} frame={frame} />
          <MedalPair dotaRank={PATENTE.rank} dotaStars={PATENTE.stars} size="sm" className="shrink-0" />
          <p className="font-display text-sm font-semibold text-text-display">{NOME}</p>
        </div>
      </Panel>
      <p id="tracado-estado" role="status" className="mt-3 text-sm text-text-muted">
        {ativo ? "Moldura aplicada na prévia." : "Sem moldura."}
      </p>
      <p id="tracado-reduzido" className="hidden text-sm text-text-muted motion-reduce:block">
        Movimento reduzido: moldura estática.
      </p>
      <div inert aria-hidden="true">
        <MiniProfilePanel
          isVisitor={false}
          persona={NOME}
          avatar={null}
          tag="FD"
          isAdmin={false}
          level={NIVEL}
          xpPct={XP}
          valveMedal={PATENTE}
          initialExpanded={false}
          currentUserId={null}
          initialFriends={[]}
          frame={frame}
        />
      </div>
    </div>
  );
}
