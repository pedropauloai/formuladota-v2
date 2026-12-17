"use client";

// Painel de feature flags no admin dashboard. Cada flag = um toggle que liga/desliga
// a feature para todos, inclusive o admin (a flag é autoritativa). Otimista + useTransition.

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { setFeatureFlag } from "@/app/admin/feature-flags-actions";
import type { FeatureFlagKey, FeatureFlags } from "@/lib/queries/feature-flags";

interface FlagDef {
  key: FeatureFlagKey;
  label: string;
  /** Só o efeito que o nome não diz. */
  description?: string;
}

const FLAG_DEFS: FlagDef[] = [
  { key: "fila_competitiva", label: "Busca de partida e liga (bot do Dota)" },
  { key: "times_torneios_nav", label: "Times e Torneios na barra", description: "Oculta só as duas abas. Não pausa a busca nem muda as páginas existentes." },
  { key: "salas_manuais", label: "Salas criadas pelo jogador" },
  { key: "conduta_liga", label: "Conduta da liga (denúncia, punição e aviso da fila)", description: "Ligar junto com a busca de partida." },
  { key: "battlepass_venda", label: "Venda do Battlepass" },
  { key: "ranked_com_pro", label: "Subir MMR / Ranked com PRO" },
  { key: "doctrine_quiz", label: "Quiz de doutrina (gate de matchmaking)" },
  { key: "match_dodge_penalty", label: "Cooldown de recusa (5 min)", description: "Só afeta cooldowns novos." },
  { key: "matchmaking_mmr_range", label: "Faixa de MMR no matchmaking" },
  { key: "enquete_liga", label: "Enquete da Liga do FORMULADOTA" },
  { key: "sala_voz", label: "Sala de voz com tela", description: "Desligado: quem estiver numa sala sai em até 2 s." },
  { key: "chat_global", label: "Chat global (a conversa de todo o site no chat de baixo)", description: "Desligado: a aba Global some e o visitante deixa de ver o chat." },
  { key: "loja", label: "Loja do site", description: "Desligado: a página do pedido já feito continua abrindo." },
  { key: "loja_shards", label: "Loja de Shards (comprar e trocar na /planos)", description: "Desligado: a parte dos Shards some da /planos; o saldo de cada um continua." },
  { key: "minhas_partidas", label: "Minhas partidas e o Relatório FORMULADOTA (Battlepass)", description: "Desligado: a página e o placar das ranked importadas somem, e a importação para." },
];

export function FeatureFlagsPanel({ initial }: { initial: FeatureFlags }) {
  const [flags, setFlags] = useState<FeatureFlags>(initial);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle(key: FeatureFlagKey, next: boolean) {
    setError(null);
    setPendingKey(key);
    setFlags((f) => ({ ...f, [key]: next })); // otimista
    startTransition(async () => {
      const res = await setFeatureFlag(key, next);
      if (!res.success) {
        setFlags((f) => ({ ...f, [key]: !next })); // reverte
        setError(res.error);
      }
      setPendingKey(null);
    });
  }

  return (
    <div className="space-y-2">
      {error && (
        <p className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 font-body text-sm text-error">
          {error}
        </p>
      )}
      {FLAG_DEFS.map((def) => {
        const on = flags[def.key];
        const loading = pendingKey === def.key;
        return (
          <div
            key={def.key}
            className="flex items-start justify-between gap-4 rounded-[var(--radius-md)] border border-border-subtle bg-bg-elevated/40 p-4"
          >
            <div className="min-w-0">
              <p className="font-display text-sm font-bold uppercase tracking-wide text-text-display">
                {def.label}
              </p>
              {def.description && <p className="mt-1 font-body text-sm text-text-muted">{def.description}</p>}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              disabled={loading}
              onClick={() => toggle(def.key, !on)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                on ? "bg-play-primary" : "bg-bg-surface border border-border-strong"
              }`}
            >
              <span
                className={`inline-flex size-4 items-center justify-center rounded-full bg-white transition-transform ${
                  on ? "translate-x-6" : "translate-x-1"
                }`}
              >
                {loading && <Loader2 size={10} className="animate-spin text-bg-deep" aria-hidden="true" />}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
