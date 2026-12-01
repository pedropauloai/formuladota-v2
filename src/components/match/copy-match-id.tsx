"use client";

// O ID da partida com o copiar: é por ele que o jogador acha a partida dentro do Dota 2 (Assistir, buscar por ID).

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import { useSound } from "@/lib/sound/hooks";

export function CopyMatchId({ matchId }: { matchId: string }) {
  const t = useTranslations("scoreboard");
  const [copied, setCopied] = useState(false);
  const play = useSound();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(matchId);
      play("click");
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Sem área de transferência (página fora de https): fica como está.
    }
  };

  return (
    <button type="button" onClick={copy} title={t("copyMatchIdTitle")} className={cn(plate({ kind: "ghost", small: true }), "gap-2 font-body text-xs normal-case tracking-normal")}>
      <span className="font-display font-semibold uppercase tracking-[0.12em] text-text-faded">ID</span>
      <span className="tabular-nums text-text-body">{matchId}</span>
      {copied ? <Check size={14} className="text-play-primary" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      <span aria-live="polite" className={copied ? "text-play-primary" : "sr-only"}>
        {copied ? t("copyMatchIdCopied") : ""}
      </span>
    </button>
  );
}
