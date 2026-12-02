"use client";

// As três partes do /admin/chat: denúncias abertas (apagar a mensagem, silenciar quem escreveu, descartar), quem está
// silenciado agora (tirar o silêncio) e o registro das últimas ações, com a cópia do texto apagado.

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Undo2, VolumeX, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { UserAvatar } from "@/components/ui/avatar";
import { plate } from "@/components/v2";
import { SilenciarDialogo, type AlvoDoSilencio } from "@/components/chat/silenciar-dialogo";
import { apagarChatGlobal, descartarDenunciaChatGlobal, removerSilencioChatGlobal, type RespostaAdmin } from "@/actions/chat-global";
import type { DenunciaAberta, LinhaDoRegistro, PainelDoChat, SilencioVigente } from "@/lib/chat-global/dados";

export interface Pessoa {
  nome: string;
  avatarUrl: string | null;
}

const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
const MOTIVO: Record<string, string> = {
  assedio: "Assédio ou ofensa", conteudo_sexual: "Conteúdo sexual", menor_em_risco: "Criança ou adolescente em risco",
  ameaca: "Ameaça ou violência", discriminacao: "Discriminação", spam: "Spam", outro: "Outro",
};
const DURACAO: Record<string, string> = { "1h": "1 hora", "1d": "1 dia", "7d": "7 dias", sempre: "para sempre" };
const ACAO: Record<string, string> = {
  apagar: "Apagou", silenciar: "Silenciou", remover_silencio: "Tirou o silêncio", descartar_denuncia: "Descartou a denúncia", palavra_bloqueada: "Barrada pela lista",
};

function Quem({ id, pessoas }: { id: string | null; pessoas: Record<string, Pessoa> }) {
  if (!id) return <span className="text-text-muted">conta apagada</span>;
  const p = pessoas[id] ?? { nome: "jogador", avatarUrl: null };
  return (
    <Link href={`/perfil/u/${id}`} className="inline-flex items-center gap-2 hover:underline">
      <UserAvatar src={p.avatarUrl ?? undefined} alt="" fallback={p.nome.slice(0, 2).toUpperCase()} size="xs" className="rounded-sm" />
      <span className="text-text-display">{p.nome}</span>
    </Link>
  );
}

/** Um botão de ação do admin: roda, mostra o erro em uma linha e relê a página. */
function useAcao() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, comecar] = useTransition();
  const rodar = (acao: () => Promise<RespostaAdmin>) =>
    comecar(async () => {
      const r = await acao();
      setErro(r.ok ? null : r.erro);
      if (r.ok) router.refresh();
    });
  return { erro, pendente, rodar };
}

function LinhaDenuncia({ d, pessoas, silenciar }: { d: DenunciaAberta; pessoas: Record<string, Pessoa>; silenciar: (a: AlvoDoSilencio) => void }) {
  const { erro, pendente, rodar } = useAcao();
  const autor = d.autorId ? (pessoas[d.autorId] ?? { nome: "jogador", avatarUrl: null }) : null;
  return (
    <li className="space-y-2 border-t border-border-subtle py-3" data-admin-chat-denuncia={d.id}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <Quem id={d.autorId} pessoas={pessoas} />
        <span className="font-semibold text-text-display">{MOTIVO[d.motivo] ?? d.motivo}</span>
        <span className="text-text-muted">denunciada por</span>
        <Quem id={d.denuncianteId} pessoas={pessoas} />
        <span className="tabular-nums text-text-muted">{quando(d.criadaEm)}</span>
        {!d.mensagemNoChat && <span className="text-text-muted">já saiu do chat</span>}
      </div>
      <blockquote className="border-l-2 border-border-strong pl-3 text-sm text-text-body">{d.texto}</blockquote>
      {d.detalhes && <p className="text-sm text-text-muted">{d.detalhes}</p>}
      <div className="flex flex-wrap gap-2">
        {d.mensagemNoChat && (
          <button type="button" disabled={pendente} onClick={() => rodar(() => apagarChatGlobal({ mensagemId: d.mensagemId }))} className={plate({ kind: "ghost", small: true })} data-admin-chat-apagar="">
            <Trash2 className="size-3.5" aria-hidden="true" /> Apagar a mensagem
          </button>
        )}
        {d.autorId && autor && (
          <button
            type="button"
            disabled={pendente}
            onClick={() => silenciar({ userId: d.autorId as string, nome: autor.nome, avatarUrl: autor.avatarUrl, mensagemId: d.mensagemNoChat ? d.mensagemId : null, texto: d.texto })}
            className={plate({ kind: "brand", small: true })}
            data-admin-chat-silenciar=""
          >
            <VolumeX className="size-3.5" aria-hidden="true" /> Silenciar
          </button>
        )}
        <button type="button" disabled={pendente} onClick={() => rodar(() => descartarDenunciaChatGlobal({ id: d.id }))} className={plate({ kind: "ghost", small: true })} data-admin-chat-descartar="">
          <X className="size-3.5" aria-hidden="true" /> Descartar
        </button>
      </div>
      {erro && <p role="alert" className="text-sm text-error">{erro}</p>}
    </li>
  );
}

function LinhaSilencio({ s, pessoas }: { s: SilencioVigente; pessoas: Record<string, Pessoa> }) {
  const { erro, pendente, rodar } = useAcao();
  return (
    <tr className="border-t border-border-subtle align-top" data-admin-chat-silencio={s.userId}>
      <td className="py-2 pr-3"><Quem id={s.userId} pessoas={pessoas} /></td>
      <td className="py-2 pr-3 text-text-display">{s.ate ? `até ${quando(s.ate)}` : "para sempre"}</td>
      <td className="py-2 pr-3 text-text-muted">{s.motivo}</td>
      <td className="py-2 pr-3"><Quem id={s.criadoPor} pessoas={pessoas} /></td>
      <td className="py-2 pr-3 tabular-nums text-text-muted">{quando(s.criadoEm)}</td>
      <td className="py-2">
        <button type="button" disabled={pendente} onClick={() => rodar(() => removerSilencioChatGlobal({ id: s.id }))} className={plate({ kind: "ghost", small: true })} data-admin-chat-tirar="">
          <Undo2 className="size-3.5" aria-hidden="true" /> Tirar o silêncio
        </button>
        {erro && <p role="alert" className="mt-1 text-xs text-error">{erro}</p>}
      </td>
    </tr>
  );
}

function detalheDoRegistro(l: LinhaDoRegistro): string {
  const d = l.detalhe;
  if (l.acao === "silenciar") return `${DURACAO[String(d.duracao)] ?? ""}${d.motivo ? `: ${String(d.motivo)}` : ""}`;
  if (l.acao === "palavra_bloqueada" && Array.isArray(d.termos)) return d.termos.join(", ");
  if (l.acao === "apagar" && d.motivo) return String(d.motivo);
  return "";
}

export function PainelChatGlobal({ painel, pessoas }: { painel: PainelDoChat; pessoas: Record<string, Pessoa> }) {
  const router = useRouter();
  const [alvo, setAlvo] = useState<AlvoDoSilencio | null>(null);
  return (
    <>
      <section className="space-y-2" data-admin-chat-denuncias={painel.denuncias.length}>
        <h2 className="font-display text-lg font-bold uppercase text-text-display">Denúncias ({painel.denuncias.length})</h2>
        {painel.denuncias.length > 0 && <ul>{painel.denuncias.map((d) => <LinhaDenuncia key={d.id} d={d} pessoas={pessoas} silenciar={setAlvo} />)}</ul>}
      </section>

      <section className="space-y-2" data-admin-chat-silenciados={painel.silencios.length}>
        <h2 className="font-display text-lg font-bold uppercase text-text-display">Silenciados ({painel.silencios.length})</h2>
        {painel.silencios.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-text-muted">
              <tr><th className="pb-2 pr-3">Quem</th><th className="pb-2 pr-3">Até</th><th className="pb-2 pr-3">Motivo</th><th className="pb-2 pr-3">Por</th><th className="pb-2 pr-3">Desde</th><th className="pb-2" /></tr>
            </thead>
            <tbody>{painel.silencios.map((s) => <LinhaSilencio key={s.id} s={s} pessoas={pessoas} />)}</tbody>
          </table>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-lg font-bold uppercase text-text-display">Registro</h2>
        {painel.registro.length > 0 && (
          <table className="w-full text-left text-sm">
            <tbody>
              {painel.registro.map((l) => (
                <tr key={l.id} className="border-t border-border-subtle align-top" data-admin-chat-registro={l.acao}>
                  <td className="py-2 pr-3 tabular-nums text-text-muted">{quando(l.criadaEm)}</td>
                  <td className="py-2 pr-3">{l.adminId ? <Quem id={l.adminId} pessoas={pessoas} /> : <span className="text-text-muted">automática</span>}</td>
                  <td className="py-2 pr-3 font-semibold text-text-display">{ACAO[l.acao] ?? l.acao}</td>
                  <td className="py-2 pr-3"><Quem id={l.alvoId} pessoas={pessoas} /></td>
                  <td className="py-2 pr-3 text-text-body">{l.texto ? `“${l.texto}”` : ""}</td>
                  <td className="py-2 text-text-muted">{detalheDoRegistro(l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <SilenciarDialogo alvo={alvo} onClose={() => setAlvo(null)} onFeito={() => router.refresh()} />
    </>
  );
}
