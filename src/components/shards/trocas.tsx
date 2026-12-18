"use client";

// As trocas de Shards na /planos/shards: a partida na party do PPA (1.500) e os cosméticos de mérito da coleção pelo preço
// da raridade. Trocar pede o segundo toque; o banco confere o saldo, debita e entrega na mesma transação.

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, LogIn, Swords } from "lucide-react";
import { ShardIcon } from "./shard-icon";
import { Link } from "@/i18n/navigation";
import { useSound } from "@/lib/sound/hooks";
import { formatarNumero } from "@/lib/progresso/extrato";
import { linkDeEntradaDosShards } from "@/lib/loja/shards/retorno";
import { RARITY_META } from "@/lib/cosmetics";
import { PRECO_PARTIDA_SHARDS, estadoDaTroca, type EstadoDaTroca } from "@/lib/loja/shards/trocas";
import type { CosmeticoATroca, VitrineDeCosmeticos } from "@/lib/loja/shards/cosmeticos";
import { trocarShardsPorCosmetico, trocarShardsPorPartida, type TrocarResult } from "@/app/planos/shards-actions";
import { Raridade } from "@/components/cosmetics/raridade";
import { CosmeticPreview } from "@/components/cosmetics/cosmetic-card";
import { HexBadge, Panel, panel, plate } from "@/components/v2";
import { cn } from "@/lib/utils";
import { SECAO, TITULO_SECAO } from "./estilo";
import { useConfirmacao } from "./use-confirmacao";

interface TrocasProps {
  saldo: number | null;
  temSteam: boolean;
  cosmeticos: VitrineDeCosmeticos;
}

function Preco({ valor, className }: { valor: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-display-condensed leading-none tabular-nums text-gold", className)}>
      <ShardIcon size={15} />
      {formatarNumero(valor)}
    </span>
  );
}

interface BotaoProps {
  estado: EstadoDaTroca;
  armado: boolean;
  ocupado: boolean;
  dados: Record<`data-${string}`, string>;
  onTrocar: () => void;
  /** Card estreito de cosmético: "Entrar" e "Confirmar" cabem numa linha. */
  curto?: boolean;
}

/** O botão de cada troca: trocar (e confirmar no segundo toque), quanto falta, já é seu ou entrar. */
function BotaoDaTroca({ estado, armado, ocupado, dados, onTrocar, curto = false }: BotaoProps) {
  const t = useTranslations("shards");
  const locale = useLocale();
  if (estado.tipo === "fora") return null;
  if (estado.tipo === "tem") return <span className="block py-1.5 text-center text-sm text-text-faded">{t("owned")}</span>;
  if (estado.tipo === "entrar") {
    return (
      <a href={linkDeEntradaDosShards("login", locale)} className={plate({ kind: "ghost", small: true, block: true })}>
        <LogIn size={14} aria-hidden="true" /> {t(curto ? "loginTradeShort" : "loginTrade")}
      </a>
    );
  }
  if (estado.tipo === "falta") {
    return (
      <span {...dados} data-shards-falta={estado.faltam} className="block py-1.5 text-center text-sm text-text-muted">
        {t("missing", { count: formatarNumero(estado.faltam) })}
      </span>
    );
  }
  return (
    <button type="button" {...dados} data-armado={armado ? "1" : "0"} disabled={ocupado} onClick={onTrocar} className={plate({ kind: armado ? "cta" : "ghost", small: true, block: true })}>
      {ocupado ? t("trading") : armado ? t(curto ? "confirmTradeShort" : "confirmTrade") : t("tradeCta")}
    </button>
  );
}

function Recado({ texto, ok }: { texto: string; ok: boolean }) {
  return (
    <p role={ok ? "status" : "alert"} data-shards-recado={ok ? "ok" : "erro"} className={cn("flex items-center gap-2 rounded-sm border px-3 py-2 text-sm", ok ? "border-success/40 bg-success/10 text-text-display" : "border-error/40 bg-error/10 text-text-body")}>
      {ok && <CheckCircle2 size={18} className="shrink-0 text-success" aria-hidden="true" />}
      {texto}
    </p>
  );
}

function Cosmetico({ item, nivel, estado, botao }: { item: CosmeticoATroca; nivel: number; estado: EstadoDaTroca; botao: ReactNode }) {
  const t = useTranslations("colecao");
  const raridade = RARITY_META[item.rarity];
  return (
    <li data-shards-cosmetico={item.slug} data-estado={estado.tipo} className={cn(panel("neutral"), "flex flex-col gap-2 p-3", raridade.border, estado.tipo === "tem" && "opacity-70")}>
      <div className="flex h-16 items-center justify-center">
        <CosmeticPreview item={item} level={nivel} />
      </div>
      <div className="min-h-[2.6rem] text-center">
        <p className="text-sm font-semibold leading-tight text-text-display">{item.name}</p>
        <Raridade grau={item.rarity} rotulo={t(`rarities.${item.rarity}`)} />
      </div>
      <p className="flex justify-center">
        <Preco valor={item.preco} className="text-[1.4rem]" />
      </p>
      {botao}
    </li>
  );
}

type Executar = (id: string, fazer: () => Promise<TrocarResult>, sucesso: string, som: "confirm" | "treasure", fila?: boolean) => void;

interface Execucao {
  alvo: string | null;
  ocupado: string | null;
  recado: { texto: string; ok: boolean; fila?: boolean } | null;
  executar: Executar;
}

/** Primeiro toque arma, segundo troca; o resultado vira recado e a página recarrega com o saldo novo. */
function useTroca(): Execucao {
  const t = useTranslations("shards");
  const router = useRouter();
  const play = useSound();
  const { alvo, armar, desarmar } = useConfirmacao();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [recado, setRecado] = useState<Execucao["recado"]>(null);
  const [, startTransition] = useTransition();
  const executar: Executar = (id, fazer, sucesso, som, fila = false) => {
    if (alvo !== id) {
      armar(id);
      return;
    }
    desarmar();
    setOcupado(id);
    setRecado(null);
    startTransition(async () => {
      const r = await fazer().catch((): TrocarResult => ({ ok: false, error: "falhou" }));
      if (r.ok) {
        play(som);
        setRecado({ texto: sucesso, ok: true, fila });
      } else {
        play("error");
        setRecado({ texto: "motivo" in r ? t(`errors.${r.motivo}`) : t(`errors.${r.error}`), ok: false });
      }
      router.refresh();
      setOcupado(null);
    });
  };
  return { alvo, ocupado, recado, executar };
}

/** A partida na party: fica à vista enquanto a lista de cosméticos rola. */
function CartaoDaPartida({ saldo, temSteam, troca }: { saldo: number | null; temSteam: boolean; troca: Execucao }) {
  const t = useTranslations("shards");
  const locale = useLocale();
  const estado = estadoDaTroca({ preco: PRECO_PARTIDA_SHARDS, saldo, jaTem: false });
  return (
    <Panel tone="gold" shadow="gold" className="flex flex-col gap-4 p-5" wrapperClassName="self-start lg:sticky lg:top-4" data-shards-troca="partida">
      <HexBadge size={56}>
        <Swords size={22} className="text-gold" aria-hidden="true" />
      </HexBadge>
      <div className="space-y-1.5">
        <h3 className="font-display-condensed text-[1.6rem] uppercase leading-none text-text-display">{t("matchTitle")}</h3>
        <p className="text-sm leading-relaxed text-text-body">{t("matchText")}</p>
      </div>
      <Preco valor={PRECO_PARTIDA_SHARDS} className="text-[2.2rem]" />
      {saldo !== null && !temSteam ? (
        <a href={linkDeEntradaDosShards("steam", locale)} className={plate({ kind: "ghost", small: true, block: true })}>
          {t("steamCta")}
        </a>
      ) : (
        <BotaoDaTroca
          estado={estado}
          armado={troca.alvo === "partida"}
          ocupado={troca.ocupado === "partida"}
          dados={{ "data-shards-trocar": "partida" }}
          onTrocar={() => troca.executar("partida", trocarShardsPorPartida, t("matchDone"), "confirm", true)}
        />
      )}
      {troca.recado?.ok && troca.recado.fila && (
        <Link href="/fila" className="text-sm text-text-muted underline underline-offset-2 hover:text-text-display">
          {t("queueLink")}
        </Link>
      )}
    </Panel>
  );
}

function GradeDeCosmeticos({ cosmeticos, saldo, troca }: { cosmeticos: VitrineDeCosmeticos; saldo: number | null; troca: Execucao }) {
  const t = useTranslations("shards");
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-text-body">{t("cosmeticsTitle")}</h3>
      <ul className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
        {cosmeticos.itens.map((item) => {
          const estado = estadoDaTroca({ preco: item.preco, saldo, jaTem: item.jaTem });
          const botao = (
            <BotaoDaTroca
              estado={estado}
              armado={troca.alvo === item.id}
              ocupado={troca.ocupado === item.id}
              dados={{ "data-shards-trocar": item.slug }}
              onTrocar={() => troca.executar(item.id, () => trocarShardsPorCosmetico(item.id), t("cosmeticDone", { name: item.name }), "treasure")}
              curto
            />
          );
          return <Cosmetico key={item.id} item={item} nivel={cosmeticos.nivel} estado={estado} botao={botao} />;
        })}
      </ul>
    </div>
  );
}

export function Trocas({ saldo, temSteam, cosmeticos }: TrocasProps) {
  const t = useTranslations("shards");
  const troca = useTroca();
  return (
    <section aria-labelledby="shards-trocar" className={SECAO}>
      <h2 id="shards-trocar" className={TITULO_SECAO}>
        {t("tradeTitle")}
      </h2>
      {troca.recado && <Recado texto={troca.recado.texto} ok={troca.recado.ok} />}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)] 2xl:gap-5">
        <CartaoDaPartida saldo={saldo} temSteam={temSteam} troca={troca} />
        <GradeDeCosmeticos cosmeticos={cosmeticos} saldo={saldo} troca={troca} />
      </div>
    </section>
  );
}
