"use client";

// A aba Global da ChatBar (spec docs/comunicacao/chat-global.md): a mesma lista das outras abas, com o botão direito e os
// botões do mouse em cada mensagem (copiar, ver o perfil, denunciar; o admin apaga e silencia). Quem está logado escreve;
// o visitante vê o botão de entrar com o Discord; o silenciado vê até quando, no lugar do campo.

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Copy, Flag, Trash2, User, VolumeX } from "lucide-react";
import { signInWithDiscordReturning } from "@/app/login/actions";
import { apagarChatGlobal, denunciarChatGlobal } from "@/actions/chat-global";
import { BrandGlyph } from "@/components/loja/brand-glyph";
import { Denuncia, type AlvoTela } from "@/components/sala/denuncia";
import type { Motivo } from "@/components/sala/textos";
import { useConfirm } from "@/components/ui/confirm";
import { ContextMenuActions, type MenuAction } from "@/components/ui/context-menu";
import { useToast } from "@/components/ui/toast";
import { plate } from "@/components/v2";
import { acoesDaMensagemGlobal, type AcaoGlobal } from "@/lib/chat-global/acoes";
import type { LinhaGlobal } from "@/lib/chat-global/linha";
import { TEXTO_MAX } from "@/lib/chat-global/regras";
import { Composer, MessageList, TEXTO_CHAT, type ChatLineData } from "./chat-lista";
import { SilenciarDialogo, type AlvoDoSilencio } from "./silenciar-dialogo";
import type { ProblemaDoEnvio } from "./use-conversa-global";

interface Props {
  linhas: LinhaGlobal[];
  carregado: boolean;
  eu: string | null;
  souAdmin: boolean;
  silencio: { ate: string | null } | null;
  enviar: (texto: string) => Promise<ProblemaDoEnvio | null>;
  tirar: (id: number) => void;
}

const paraLinha = (l: LinhaGlobal): ChatLineData => ({ id: String(l.id), senderId: l.autorId, senderName: l.nick, senderAvatarUrl: l.foto, body: l.texto, createdAt: l.em });

export function GlobalChannelPanel(p: Props) {
  const t = useTranslations("chat");
  const { botoes, envolver, dialogos } = useAcoesDaLinha(p);
  return (
    // Pronto: a lista foi lida depois de o canal conectar (a leitura só sai do aviso de conexão).
    <div data-chat-global="" data-chat-global-pronto={p.carregado ? "sim" : "nao"}>
      <MessageList messages={p.linhas.map(paraLinha)} currentUserId={p.eu} emptyHint={p.carregado ? t("globalEmpty") : ""} acoes={botoes} envolver={envolver} />
      <Rodape p={p} />
      {dialogos}
    </div>
  );
}

interface Gestos {
  apagar: (l: LinhaGlobal, jaConfirmado: boolean) => void;
  denunciar: (l: LinhaGlobal) => void;
  silenciar: (l: LinhaGlobal) => void;
}

/** Os gestos de cada mensagem (botão direito e botões do mouse) e as janelas de denúncia e de silêncio. */
function useAcoesDaLinha(p: Props) {
  const t = useTranslations("chat");
  const confirm = useConfirm();
  const { toast } = useToast();
  const [denuncia, setDenuncia] = useState<(AlvoTela & { id: number }) | null>(null);
  const [silencio, setSilencio] = useState<AlvoDoSilencio | null>(null);
  const porId = new Map(p.linhas.map((l) => [String(l.id), l] as const));
  const acoesDe = (l: LinhaGlobal) => acoesDaMensagemGlobal({ eu: p.eu, souAdmin: p.souAdmin, autor: l.autorId });

  const gestos: Gestos = {
    apagar: async (l, jaConfirmado) => {
      if (!jaConfirmado && !(await confirm({ title: t("apagarMensagem"), message: l.texto, confirmLabel: t("apagar"), variant: "destructive" }))) return;
      const r = await apagarChatGlobal({ mensagemId: l.id });
      if (r.ok) p.tirar(l.id);
      else toast({ type: "error", title: r.erro });
    },
    denunciar: (l) => setDenuncia({ tipo: "mensagem", texto: l.texto, nome: l.nick, avatarUrl: l.foto, id: l.id }),
    silenciar: (l) => setSilencio({ userId: l.autorId, nome: l.nick, avatarUrl: l.foto, mensagemId: l.id, texto: l.texto }),
  };
  const copiar = (l: LinhaGlobal) =>
    void navigator.clipboard.writeText(l.texto).then(
      () => toast({ type: "success", title: t("textoCopiado") }),
      () => toast({ type: "error", title: t("copiaFalhou") }),
    );

  const botoes = (m: ChatLineData): ReactNode => {
    const l = porId.get(m.id);
    return l ? <BotoesDaLinha l={l} acoes={acoesDe(l)} gestos={gestos} /> : null;
  };
  const envolver = (m: ChatLineData, linha: ReactNode) => {
    const l = porId.get(m.id);
    if (!l) return linha;
    const itens = () => itensDoMenu(t, l, acoesDe(l), gestos, () => copiar(l));
    return <ContextMenuActions actions={itens} testAttr="data-chat-global-menu">{linha}</ContextMenuActions>;
  };
  const enviarDenuncia = async (motivo: Motivo, detalhes: string) => {
    if (!denuncia) return { ok: false };
    const r = await denunciarChatGlobal({ mensagemId: denuncia.id, motivo, detalhes });
    return r.ok ? { ok: true } : { ok: false, code: r.code };
  };
  const depoisDoSilencio = (apagou: boolean) => {
    if (apagou && silencio?.mensagemId) p.tirar(silencio.mensagemId);
  };
  const dialogos = (
    <>
      <Denuncia alvo={denuncia} onClose={() => setDenuncia(null)} onSend={enviarDenuncia} />
      <SilenciarDialogo alvo={silencio} onClose={() => setSilencio(null)} onFeito={depoisDoSilencio} />
    </>
  );
  return { botoes, envolver, dialogos };
}

type Tradutor = ReturnType<typeof useTranslations<"chat">>;

function itensDoMenu(t: Tradutor, l: LinhaGlobal, acoes: AcaoGlobal[], g: Gestos, copiar: () => void): MenuAction[] {
  const item: Record<AcaoGlobal, MenuAction> = {
    copiar: { key: "copiar", label: t("copiarTexto"), icon: <Copy size={16} />, run: copiar, testId: "copiar" },
    perfil: { key: "perfil", label: t("verPerfilDe", { nome: l.nick }), icon: <User size={16} />, href: `/perfil/u/${l.autorId}`, testId: "perfil" },
    apagar: { key: "apagar", label: t("apagarMensagem"), icon: <Trash2 size={16} />, tone: "danger", separatorBefore: true, confirm: t("confirmarApagar"), run: () => g.apagar(l, true), testId: "apagar" },
    silenciar: { key: "silenciar", label: t("silenciarAutor", { nome: l.nick }), icon: <VolumeX size={16} />, tone: "danger", run: () => g.silenciar(l), testId: "silenciar" },
    denunciar: { key: "denunciar", label: t("denunciarMensagem"), icon: <Flag size={16} />, separatorBefore: true, run: () => g.denunciar(l), testId: "denunciar" },
  };
  return acoes.map((a) => item[a]);
}

/** Os botões do mouse no fim da linha: aparecem com o mouse em cima (ou no foco do teclado). */
function BotoesDaLinha({ l, acoes, gestos }: { l: LinhaGlobal; acoes: AcaoGlobal[]; gestos: Gestos }) {
  const t = useTranslations("chat");
  const botao = (acao: AcaoGlobal, titulo: string, icone: ReactNode, onClick: () => void) =>
    acoes.includes(acao) && (
      <button type="button" title={titulo} aria-label={titulo} onClick={onClick} {...{ [`data-chat-global-${acao}`]: l.id }} className="rounded-sm p-0.5 text-text-faded opacity-0 transition-opacity hover:text-text-display focus-visible:opacity-100 group-hover:opacity-100">
        {icone}
      </button>
    );
  return (
    <span className="flex shrink-0 items-start gap-0.5 pt-px">
      {botao("denunciar", t("denunciarMensagem"), <Flag size={13} aria-hidden="true" />, () => gestos.denunciar(l))}
      {botao("silenciar", t("silenciarAutor", { nome: l.nick }), <VolumeX size={13} aria-hidden="true" />, () => gestos.silenciar(l))}
      {botao("apagar", t("apagarMensagem"), <Trash2 size={13} aria-hidden="true" />, () => gestos.apagar(l, false))}
    </span>
  );
}

/** A data e a hora no idioma da pessoa (o prazo do silêncio). */
function useQuando() {
  const locale = useLocale();
  return (ate: string) => new Date(ate).toLocaleString(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** O pé da aba: o campo para quem escreve, o silêncio para quem está silenciado, o botão do Discord para o visitante. */
function Rodape({ p }: { p: Props }) {
  const t = useTranslations("chat");
  const quando = useQuando();
  const voltar = usePathname() || "/";
  if (!p.eu) {
    return (
      <form action={signInWithDiscordReturning} className="flex justify-center border-t border-border-subtle p-2" data-chat-global-visitante="">
        <input type="hidden" name="next" value={voltar} />
        <button type="submit" data-chat-entrar="" className={`${plate({ kind: "ghost", small: true })} gap-2`}>
          <BrandGlyph brand="discord" size={14} />
          {t("entrarParaEscrever")}
        </button>
      </form>
    );
  }
  const silenciado = (ate: string | null | undefined) => (ate ? t("globalSilenciadoAte", { quando: quando(ate) }) : t("globalSilenciado"));
  if (p.silencio) {
    return (
      <p data-chat-global-silenciado="" className={`border-t border-border-subtle px-3 py-3 text-center font-display ${TEXTO_CHAT} text-text-muted`}>
        {silenciado(p.silencio.ate)}
      </p>
    );
  }
  const textoDoProblema = (pr: ProblemaDoEnvio): string => {
    if (pr.motivo === "ritmo") return t("globalRitmo", { segundos: Math.max(1, Math.ceil((pr.esperaMs ?? 3000) / 1000)) });
    if (pr.motivo === "repetida") return t("globalRepetida");
    if (pr.motivo === "palavra") return t("globalPalavra");
    if (pr.motivo === "silenciado") return silenciado(pr.ate);
    if (pr.motivo === "longa") return t("globalLonga", { max: TEXTO_MAX });
    if (pr.motivo === "conta_bloqueada") return t("globalContaBloqueada");
    return t("sendError");
  };
  return (
    <Composer
      placeholder={t("globalPlaceholder")}
      maxLength={TEXTO_MAX}
      onSend={async (body) => {
        const problema = await p.enviar(body);
        return problema ? textoDoProblema(problema) : null;
      }}
    />
  );
}
