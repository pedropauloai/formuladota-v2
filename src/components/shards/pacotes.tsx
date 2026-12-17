"use client";

// Os pacotes de Shards na /planos/shards: três cartões com os Shards, o bônus e o preço, e o Pix ou o cartão na própria
// página. O pagamento em aberto abre dentro do cartão do pacote escolhido (os outros continuam à mão); a página
// confere o Mercado Pago a cada 4 s e, quando o pagamento cai, mostra os Shards que entraram (o crédito é do
// banco, migration 224).

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, CreditCard, LogIn } from "lucide-react";
import { Comparador, GravuraDoPacote } from "./vitrine";
import { sugerirPacote } from "./sugestao";
import styles from "./vitrine.module.css";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { useSound } from "@/lib/sound/hooks";
import { formatarNumero } from "@/lib/progresso/extrato";
import { linkDeEntradaDosShards } from "@/lib/loja/shards/retorno";
import type { Pacote } from "@/lib/loja/shards/pacotes";
import type { PedidoDeShardsPendente } from "@/lib/loja/shards/server";
import { comprarShards, conferirCompraDeShards } from "@/app/planos/shards-actions";
import { CtaWarp, Panel, plate } from "@/components/v2";
import { BrandGlyph } from "@/components/loja/brand-glyph";
import { PixPanel } from "@/components/loja/pix-panel";
import { CardPaymentBox } from "@/components/loja/card-payment-box";
import { SECAO, TITULO_SECAO } from "./estilo";

type Metodo = "pix" | "cartao";

interface PacotesProps {
  pacotes: Pacote[];
  logado: boolean;
  pendente: PedidoDeShardsPendente | null;
  mpPublicKey: string | null;
}

function BotoesDePagar({ pacote, ocupado, onComprar }: { pacote: Pacote; ocupado: string | null; onComprar: (m: Metodo) => void }) {
  const t = useTranslations("shards");
  const travado = ocupado !== null;
  return (
    <div className="space-y-2">
      <button type="button" data-shards-comprar="pix" disabled={travado} onClick={() => onComprar("pix")} className={plate({ kind: "cta", block: true })}>
        <CtaWarp />
        <BrandGlyph brand="pix" mono size={18} />
        {ocupado === `${pacote.id}:pix` ? t("buyingPix") : t("payPix")}
      </button>
      <button type="button" data-shards-comprar="cartao" disabled={travado} onClick={() => onComprar("cartao")} className={plate({ kind: "ghost", block: true })}>
        <CreditCard size={18} aria-hidden="true" />
        {ocupado === `${pacote.id}:cartao` ? t("buyingCard") : t("payCard")}
      </button>
    </div>
  );
}

/** O pagamento em aberto, dentro do cartão do pacote: o Pix com o QR e o código, ou o formulário do cartão. */
function PagamentoPendente({ pendente, mpPublicKey, onConferir }: { pendente: PedidoDeShardsPendente; mpPublicKey: string | null; onConferir: () => Promise<void> }) {
  const t = useTranslations("shards");
  return (
    <div className="space-y-3" data-shards-pendente={pendente.method}>
      <p className="font-display-condensed text-[1.6rem] uppercase leading-none text-text-display">
        {pendente.method === "pix" ? t("pendingPix") : t("pendingCard")}
      </p>
      {pendente.method === "pix" && pendente.pix ? (
        <div data-shards-pix>
          <PixPanel copiaECola={pendente.pix.copiaECola} qrDataUrl={pendente.pix.qrDataUrl} expiresAt={pendente.pix.expiresAt} codeData={{ "data-shards-pix-codigo": "1" }} />
        </div>
      ) : pendente.method === "cartao" && mpPublicKey ? (
        <CardPaymentBox orderId={pendente.id} amountCents={pendente.amountCents} email={pendente.email} publicKey={mpPublicKey} onSettled={onConferir} />
      ) : (
        <p className="text-sm text-text-body">{t("pendingWait")}</p>
      )}
    </div>
  );
}

interface CartaoProps {
  pacote: Pacote;
  destaque: boolean;
  grau: number;
  sugestao: boolean;
  logado: boolean;
  ocupado: string | null;
  pagamento: ReactNode;
  onComprar: (m: Metodo) => void;
}

function CartaoDoPacote({ pacote, destaque, grau, sugestao, logado, ocupado, pagamento, onComprar }: CartaoProps) {
  const t = useTranslations("shards");
  const locale = useLocale();
  const [outroMeio, setOutroMeio] = useState(false);
  const comPagamento = pagamento !== null && !outroMeio;
  return (
    <Panel
      tone={destaque ? "gold" : "neutral"} shadow={destaque ? "gold" : "dark"}
      wrapperClassName="min-w-0" className={cn(styles.pack, "flex flex-col gap-4 p-5")}
      role="group" aria-label={pacote.label} data-shards-pacote={pacote.slug} data-sugestao={sugestao ? "1" : "0"}
    >
      <GravuraDoPacote pacote={pacote} grau={grau} />
      {!logado ? (
        <a href={linkDeEntradaDosShards("login", locale)} className={cn(plate({ kind: "brand", block: true }), "whitespace-normal px-2 py-1 text-center")}>
          <CtaWarp />
          <LogIn size={18} aria-hidden="true" /> {t("loginCta")}
        </a>
      ) : comPagamento ? (
        <>
          {pagamento}
          <button type="button" onClick={() => setOutroMeio(true)} className="text-sm text-text-muted underline-offset-2 hover:text-text-display hover:underline">
            {t("otherMethod")}
          </button>
        </>
      ) : (
        <BotoesDePagar pacote={pacote} ocupado={ocupado} onComprar={onComprar} />
      )}
    </Panel>
  );
}

/** Confere o pedido em aberto a cada 4 s; quando ele é pago, avisa quantos Shards entraram. */
function useConferencia(pendente: PedidoDeShardsPendente | null, onPago: (shards: number) => void) {
  const latest = useRef(onPago);
  useEffect(() => {
    latest.current = onPago;
  });
  useEffect(() => {
    if (!pendente) return;
    let vivo = true;
    const conferir = async () => {
      const r = await conferirCompraDeShards(pendente.id).catch(() => null);
      if (vivo && r?.ok && r.status === "pago") latest.current(r.shards ?? pendente.shards);
    };
    const timer = setInterval(() => void conferir(), 4000);
    return () => {
      vivo = false;
      clearInterval(timer);
    };
  }, [pendente]);
}

/** Comprar um pacote e acompanhar o pagamento: o botão em andamento, o erro e os Shards que entraram. */
function useCompra(pendente: PedidoDeShardsPendente | null) {
  const t = useTranslations("shards");
  const router = useRouter();
  const play = useSound();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [creditado, setCreditado] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const aoPagar = (shards: number) => {
    play("confirm");
    setCreditado(shards);
    router.refresh();
  };
  useConferencia(pendente, aoPagar);
  const comprar = (pacote: Pacote, metodo: Metodo) => {
    setOcupado(`${pacote.id}:${metodo}`);
    setErro(null);
    setCreditado(null);
    startTransition(async () => {
      const r = await comprarShards(pacote.id, metodo).catch(() => ({ ok: false as const, error: "pagamento" as const }));
      if (!r.ok) {
        play("error");
        setErro(t(`errors.${r.error}`));
      }
      router.refresh();
      setOcupado(null);
    });
  };
  const conferirAgora = async () => {
    if (!pendente) return;
    const r = await conferirCompraDeShards(pendente.id).catch(() => null);
    if (r?.ok && r.status === "pago") aoPagar(r.shards ?? pendente.shards);
  };
  return { ocupado, erro, creditado, comprar, conferirAgora };
}

export function Pacotes({ pacotes, logado, pendente, mpPublicKey }: PacotesProps) {
  const t = useTranslations("shards");
  const { ocupado, erro, creditado, comprar, conferirAgora } = useCompra(pendente);
  const [texto, setTexto] = useState("");
  const sugestao = sugerirPacote(texto, pacotes);
  const maior = Math.max(...pacotes.map((p) => p.shards));
  const aberto = creditado === null ? pendente : null;
  const indicado = !aberto && sugestao.tipo === "pacote" ? sugestao.pacote.id : null;
  const emFoco = aberto?.pacoteId ?? indicado;

  return (
    <section aria-labelledby="shards-comprar" className={SECAO}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="shards-comprar" className={TITULO_SECAO}>{t("buyTitle")}</h2>
        {!aberto && <Comparador texto={texto} sugestao={sugestao} onChange={setTexto} />}
      </div>
      {creditado !== null && (
        <p role="status" data-shards-creditado={creditado} className="flex items-center gap-2 rounded-sm border border-success/40 bg-success/10 px-3 py-2 text-sm text-text-display">
          <CheckCircle2 size={18} className="shrink-0 text-success" aria-hidden="true" /> {t("paid", { count: formatarNumero(creditado) })}
        </p>
      )}
      <div className={styles.packs}>
        {/* A chave muda com o pedido novo (outro meio ou outro pacote): o cartão volta ao estado de pagamento. */}
        {pacotes.map((p) => (
          <CartaoDoPacote
            key={`${p.id}:${aberto?.pacoteId === p.id ? aberto.id : ""}`}
            pacote={p}
            grau={p.shards === maior ? 3 : p.bonusPct > 0 ? 2 : 1}
            sugestao={indicado === p.id}
            destaque={emFoco ? emFoco === p.id : sugestao.tipo === "vazio" && p.shards === maior}
            logado={logado}
            ocupado={ocupado}
            pagamento={aberto?.pacoteId === p.id ? <PagamentoPendente pendente={aberto} mpPublicKey={mpPublicKey} onConferir={conferirAgora} /> : null}
            onComprar={(m) => comprar(p, m)}
          />
        ))}
      </div>
      {erro && (
        <p role="alert" className="rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-sm text-text-body">
          {erro}
        </p>
      )}
      <p className="text-sm leading-relaxed text-text-muted">
        {t("buyNote")}{" "}
        <Link href="/termos" className="underline underline-offset-2 hover:text-text-body">
          {t("termsLink")}
        </Link>
      </p>
    </section>
  );
}
