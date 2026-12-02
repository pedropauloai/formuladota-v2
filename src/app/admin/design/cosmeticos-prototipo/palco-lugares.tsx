"use client";

// PROTÓTIPO: os quatro lugares onde o jogador vê o cosmético, no molde das telas de hoje (cartão do mouse,
// coluna de amigos do cliente, coluna de time da sala e linha do placar). A arte vem do kit da direção.

import { Crown, MessageCircle, Search, ChevronDown, UsersRound } from "lucide-react";
import { DotaRankMedal } from "@/components/ui/dota-rank-medal";
import { mmrToDotaRank } from "@/lib/dota/rank-badges";
import { cn } from "@/lib/utils";
import { panel } from "@/components/v2";
import { AMIGOS, DONO, JOGADORES, imgHeroi, imgItem, usa, type Jogador, type Kit } from "./amostra";
import { Foto } from "./foto";

const TITULO = "font-display-condensed text-[1.05rem] uppercase leading-none tracking-[0.12em]";

function NomeComSelo({ kit, j, className, selo = 15 }: { kit: Kit; j: Jogador; className?: string; selo?: number }) {
  const s = usa(j, "selo");
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <kit.Nome jogador={j} className={cn("truncate", className)} />
      {s && <kit.Selo item={s} tamanho={selo} />}
    </span>
  );
}

/** O cartão que abre ao passar o mouse no jogador: o que os outros veem, com o fundo do perfil atrás. */
export function CartaoPerfil({ kit, j = DONO }: { kit: Kit; j?: Jogador }) {
  return (
    <div data-lugar="cartao" className={cn(panel("neutral"), "relative w-[340px] shrink-0 overflow-hidden")}>
      <kit.FundoCartao jogador={j} contexto="cartao" />
      <div className="relative space-y-3 p-4">
        <div className="flex items-start gap-3">
          <kit.Avatar jogador={j} tamanho={60} contexto="cartao" />
          <DotaRankMedal rank={mmrToDotaRank(j.mmr)} size="md" tooltip={false} className="self-center" />
          <div className="min-w-0 flex-1 pt-1">
            <NomeComSelo kit={kit} j={j} className="font-display text-lg font-semibold" selo={18} />
            <p className="mt-0.5 font-display text-xs font-semibold uppercase tracking-wide text-text-muted">
              Nível {j.nivel} · <span className="text-success">{j.status}</span>
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 rounded-sm border border-white/10 bg-bg-deep/70 p-2 text-center backdrop-blur-[2px]">
          {[["12", "MVPs"], ["148", "Partidas"], ["Meio", "Função"]].map(([v, r]) => (
            <div key={r} className="leading-tight">
              <p className="font-display-condensed text-xl tabular-nums text-gold">{v}</p>
              <p className="font-display text-[0.6rem] uppercase tracking-wide text-text-faded">{r}</p>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-display text-[0.65rem] uppercase tracking-wide text-text-faded">Heróis</span>
          {["tinker", "invoker", "storm_spirit"].map((h) => (
            <Foto key={h} src={imgHeroi(h)} nome={h} tamanho={28} />
          ))}
        </div>
        <div className="flex gap-1.5 border-t border-white/10 pt-2.5">
          {[[MessageCircle, "Mensagem"], [UsersRound, "Grupo"]].map(([Icone, rotulo]) => {
            const I = Icone as typeof MessageCircle;
            return (
              <span key={rotulo as string} className="flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-border-strong bg-bg-elevated/90 px-2.5 py-1.5 font-display text-sm font-semibold uppercase tracking-wide text-text-body">
                <I size={14} aria-hidden="true" />
                {rotulo as string}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Coluna de amigos do cliente: o cartão de identidade de quem está logado e a lista de amigos. */
export function ColunaAmigos({ kit }: { kit: Kit }) {
  return (
    <aside data-lugar="amigos" className={cn(panel("neutral"), "flex w-[300px] shrink-0 flex-col overflow-hidden")}>
      <div className="relative h-[124px] overflow-hidden border-b border-white/10">
        <kit.FundoCartao jogador={DONO} contexto="identidade" />
        <div className="relative flex items-center gap-3 p-3">
          <kit.Avatar jogador={DONO} tamanho={48} contexto="identidade" />
          <div className="min-w-0 flex-1">
            <NomeComSelo kit={kit} j={DONO} className="font-display text-base font-semibold" />
            <p className="font-display text-xs text-text-muted">Menu principal</p>
          </div>
          <DotaRankMedal rank={mmrToDotaRank(DONO.mmr)} size="sm" tooltip={false} />
        </div>
      </div>
      <div className="m-2 flex h-8 items-center justify-between rounded-sm border border-border-strong bg-bg-deep/80 px-2.5 font-display text-xs uppercase tracking-[0.12em] text-text-faded">
        Buscar amigos
        <Search size={14} aria-hidden="true" />
      </div>
      <p className={cn(TITULO, "flex items-center gap-1 px-3 pb-1 text-[0.85rem] text-text-muted")}>
        <ChevronDown size={14} aria-hidden="true" /> Online ({AMIGOS.length})
      </p>
      <ul className="pb-2">
        {AMIGOS.map((j) => (
          <li key={j.id} className="relative flex h-12 items-center gap-2.5 px-3">
            <kit.FundoLinha jogador={j} contexto="amigos" />
            <span className="relative">
              <kit.Avatar jogador={j} tamanho={30} contexto="amigos" />
            </span>
            <div className="relative min-w-0 flex-1">
              <NomeComSelo kit={kit} j={j} className="font-display text-[13px] font-semibold text-text-body" selo={14} />
              <p className={cn("truncate font-display text-[12px] font-semibold", j.status.startsWith("Visto") ? "text-text-faded" : j.status.startsWith("Na sala") ? "text-play-primary" : j.status === "Na fila" ? "text-brand-text" : "text-success")}>
                {j.status}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function Time({ kit, time }: { kit: Kit; time: "radiant" | "dire" }) {
  const jogadores = JOGADORES.filter((j) => j.time === time);
  const radiant = time === "radiant";
  return (
    <section className={cn("flex flex-col", radiant ? "bg-success/[0.04]" : "bg-error/[0.04]")}>
      <header className={cn("flex items-center justify-between border-b px-3 py-1.5", radiant ? "border-success/40 bg-success/10" : "border-error/40 bg-error/10")}>
        <h3 className={cn(TITULO, "text-lg", radiant ? "text-success" : "text-error")}>{radiant ? "Iluminados" : "Temidos"}</h3>
        <span className="font-display text-sm font-semibold tabular-nums text-text-faded">5/5</span>
      </header>
      <ol>
        {jogadores.map((j) => (
          <li key={j.id} className="relative flex h-[52px] items-center gap-2.5 border-b border-border-subtle/60 px-3">
            <kit.FundoLinha jogador={j} contexto="sala" />
            <span className={cn("relative w-3 text-center font-display-condensed text-base opacity-70", radiant ? "text-success" : "text-error")}>{j.pos}</span>
            <span className="relative">
              <kit.Avatar jogador={j} tamanho={34} contexto="sala" />
            </span>
            <span className="relative flex min-w-0 flex-1 items-center gap-1">
              <NomeComSelo kit={kit} j={j} className="font-body text-[15px] text-text-body" />
              {j.id === "ppa" && <Crown size={12} className="shrink-0 text-gold" aria-label="Líder" />}
            </span>
            <span className="relative w-11 text-right font-display text-[15px] font-semibold tabular-nums text-gold">{j.mmr}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A sala: as duas colunas de time do cliente, com o lugar de cada jogador. */
export function Sala({ kit }: { kit: Kit }) {
  return (
    <section data-lugar="sala" className={cn(panel("neutral"), "min-w-0 flex-1 overflow-hidden")}>
      <header className="flex items-baseline justify-between px-3 py-2">
        <h2 className="font-display text-xl font-semibold text-text-display">Treino da Liga</h2>
        <span className="font-display text-sm text-text-muted">Líder: PPA</span>
      </header>
      <div className="grid grid-cols-2 gap-2 px-2 pb-2">
        <Time kit={kit} time="radiant" />
        <Time kit={kit} time="dire" />
      </div>
    </section>
  );
}

const fmtK = (n: number) => `${(n / 1000).toFixed(1).replace(".", ",")}k`;

/** A linha do placar da partida: herói, foto com o cosmético, medalha, nome, K/D/A, patrimônio e itens. */
export function Placar({ kit }: { kit: Kit }) {
  const time = JOGADORES.filter((j) => j.time === "radiant");
  const maior = Math.max(...time.map((j) => j.patrimonio));
  const colunas = "grid grid-cols-[minmax(0,1fr)_92px_60px_110px_206px] items-center gap-3";
  return (
    <section data-lugar="placar" className={cn(panel("neutral"), "overflow-hidden")}>
      <header className={cn(colunas, "border-b border-success/40 bg-success/10 px-3 py-1.5 font-display text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-text-faded")}>
        <span className={cn(TITULO, "text-success")}>Iluminados · Vitória</span>
        <span className="text-center">K / D / A</span>
        <span className="text-center">MMR</span>
        <span>Patrimônio</span>
        <span>Itens</span>
      </header>
      {time.map((j) => (
        <div key={j.id} className={cn(colunas, "relative h-[50px] border-b border-border-subtle/60 px-3")}>
          <kit.FundoLinha jogador={j} contexto="placar" />
          <span className="relative flex min-w-0 items-center gap-2">
            <Foto src={imgHeroi(j.heroi)} nome={j.heroi} tamanho={32} className="h-8 w-14" style={{ width: 56, objectPosition: "50% 20%" }} />
            <kit.Avatar jogador={j} tamanho={28} contexto="placar" />
            <DotaRankMedal rank={mmrToDotaRank(j.mmr)} size="xs" tooltip={false} />
            <span className="min-w-0">
              <NomeComSelo kit={kit} j={j} className="font-body text-sm font-semibold text-text-display" selo={13} />
              <span className="block truncate font-display text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-text-muted">{j.heroi.replace(/_/g, " ")}</span>
            </span>
          </span>
          <span className="relative text-center font-display text-sm font-semibold tabular-nums">
            <span className="text-play-primary">{j.kda[0]}</span>
            <span className="text-text-faded"> / </span>
            <span className="text-brand-text">{j.kda[1]}</span>
            <span className="text-text-faded"> / </span>
            <span className="text-gold">{j.kda[2]}</span>
          </span>
          <span className="relative text-center font-display text-sm font-semibold tabular-nums text-play-primary">+{Math.round(20 + j.nivel / 3)}</span>
          <span className="relative font-display text-sm tabular-nums">
            <span className="block text-gold">{fmtK(j.patrimonio)}</span>
            <span className="mt-1 block h-1 w-full overflow-hidden rounded-sm bg-bg-deep">
              <span className="block h-full bg-gold/70" style={{ width: `${Math.round((j.patrimonio / maior) * 100)}%` }} />
            </span>
          </span>
          <span className="relative flex items-center gap-0.5">
            {j.itens.map((it, i) =>
              it ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={imgItem(it)} alt={it} width={32} height={23} className="h-[23px] w-8 rounded-sm object-cover" />
              ) : (
                <span key={i} className="h-[23px] w-8 rounded-sm border border-border-subtle/60 bg-bg-deep/60" />
              ),
            )}
          </span>
        </div>
      ))}
    </section>
  );
}
