"use client";

// "Editar nome" no botão direito da pessoa na sala, só para o admin: corrige o nick de quem entrou com o
// nome errado sem a pessoa precisar achar o perfil. A ação confere de novo que é o admin.

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { editarNomeNaSala } from "@/app/sala/editar-nome-action";
import { Dialog } from "@/components/ui/dialog";
import { plate } from "@/components/v2";

const campo = "h-9 w-full rounded-sm border border-border-subtle bg-bg-deep px-2 text-sm text-text-display";

export interface AlvoDoNome {
  userId: string;
  nome: string;
}

export function EditarNome({ alvo, onFechar, onSalvo }: { alvo: AlvoDoNome; onFechar: () => void; onSalvo: () => void }) {
  const t = useTranslations("sala");
  const [nome, setNome] = useState(alvo.nome);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const r = await editarNomeNaSala(alvo.userId, nome);
    if (!r.ok) {
      setErro(r.erro);
      setSalvando(false);
      return;
    }
    onSalvo();
  }

  return (
    <Dialog.Root open onOpenChange={(aberto) => !aberto && onFechar()}>
      <Dialog.Content playSoundOnOpen={false} className="max-w-sm" data-editar-nome={alvo.userId}>
        <Dialog.Title>{t("menuEditarNome")}</Dialog.Title>
        <form onSubmit={(e) => void salvar(e)} className="mt-5 space-y-4">
          <input
            value={nome} onChange={(e) => setNome(e.target.value)} minLength={2} maxLength={32} required autoFocus
            aria-label={t("menuEditarNome")} className={campo} data-editar-nome-campo=""
          />
          {erro && <p role="alert" className="text-xs text-error">{erro}</p>}
          <div className="flex justify-end gap-2">
            <Dialog.Close className={plate({ kind: "ghost", small: true })}>{t("cancelar")}</Dialog.Close>
            <button type="submit" disabled={salvando || nome.trim().length < 2} className={plate({ kind: "cta", small: true })} data-editar-nome-salvar="">
              {t("salvar")}
            </button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}
