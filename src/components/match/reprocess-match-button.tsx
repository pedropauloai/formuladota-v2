"use client";

// Botão do admin no placar: busca a partida de novo no OpenDota e regrava os dados (para quando o registro rodou
// antes de o replay ser analisado e as abas ficaram vazias).

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { RefreshCw, Loader2, Check, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import { useSound } from "@/lib/sound/hooks";
import { reprocessMatchOpenDota } from "@/app/admin/pros/actions";

export function ReprocessMatchButton({ matchId, dotaMatchId }: { matchId: string; dotaMatchId: string }) {
  const t = useTranslations("scoreboard");
  const play = useSound();
  const [state, setState] = useState<"idle" | "ok" | "error">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    play("click");
    setState("idle");
    setMsg(null);
    startTransition(async () => {
      const res = await reprocessMatchOpenDota(matchId, dotaMatchId);
      if (res.success) {
        setState("ok");
        setMsg(t("reprocessDone", { count: res.data?.updated ?? 0 }));
      } else {
        setState("error");
        setMsg(res.error);
      }
    });
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={run} disabled={pending} title={t("reprocessTitle")} className={cn(plate({ kind: "ghost", small: true }), "gap-1.5")}>
        {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-3.5" aria-hidden="true" />}
        {t("reprocessLabel")}
      </button>
      {msg && (
        <span role="status" className={cn("inline-flex items-center gap-1 font-body text-xs", state === "ok" ? "text-play-primary" : "text-error")}>
          {state === "ok" ? <Check className="size-3.5" aria-hidden="true" /> : <AlertCircle className="size-3.5" aria-hidden="true" />}
          {msg}
        </span>
      )}
    </span>
  );
}
