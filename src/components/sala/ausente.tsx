"use client";

// O canal Ausente por dentro (R25): quem está ausente, em quadros, sem microfone, tela, chat nem volume, porque ali
// ninguém transmite nem recebe. Fica o botão de sair; "Voltar para" o canal de antes e as configurações de voz ficam
// no painel de voz, no pé da coluna de canais.

import { useTranslations } from "next-intl";
import { PhoneOff } from "lucide-react";
import type { SessaoSala, SessaoSnapshot } from "@/lib/sala/cliente/sessao-sala";
import { Participantes } from "./participantes";

export function NoAusente({ roomId, snap, sessao }: { roomId: string; snap: SessaoSnapshot; sessao: SessaoSala }) {
  const t = useTranslations("sala");
  return (
    <div className="space-y-3" data-sala-id={roomId} data-sala-ausente="">
      <Participantes membros={snap.estado?.membros ?? []} pessoas={snap.pessoas} falando={[]} soPalco={false} />
      <div className="flex justify-end rounded-sm border border-border-subtle bg-bg-deep/60 p-1.5" data-sala-controles="">
        <button type="button" onClick={() => sessao.sair()} data-sala-sair="" title={t("sair")} className="flex h-9 items-center gap-1.5 rounded-sm bg-brand-primary px-3 text-xs font-bold uppercase tracking-wide text-white hover:bg-brand-primary/85">
          <PhoneOff className="size-4" aria-hidden="true" />
          {t("sair")}
        </button>
      </div>
    </div>
  );
}
