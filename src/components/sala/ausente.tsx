"use client";

// O Ausente por dentro (R25): só quem está lá e sair, porque ali ninguém transmite nem recebe; "Voltar para" fica no painel.

import { useTranslations } from "next-intl";
import { PhoneOff } from "lucide-react";
import type { SessaoSala, SessaoSnapshot } from "@/lib/sala/cliente/sessao-sala";
import { Participantes } from "./participantes";

export function NoAusente({ roomId, snap, sessao }: { roomId: string; snap: SessaoSnapshot; sessao: SessaoSala }) {
  const t = useTranslations("sala");
  return (
    <div className="space-y-3" data-sala-id={roomId} data-sala-ausente="">
      <Participantes membros={snap.estado?.membros ?? []} pessoas={snap.pessoas} falando={[]} soPalco={false} />
      {/* Só o sair, alinhado ao fim dos quadros: ali não há microfone, tela nem volume. */}
      <div className="flex w-full max-w-4xl justify-end px-6" data-sala-controles="">
        <button type="button" onClick={() => sessao.sair()} data-sala-sair="" title={t("sair")} className="flex h-9 items-center gap-1.5 rounded-sm bg-brand-primary px-3 text-xs font-bold uppercase tracking-wide text-white hover:bg-brand-primary/85">
          <PhoneOff className="size-4" aria-hidden="true" />
          {t("sair")}
        </button>
      </div>
    </div>
  );
}
