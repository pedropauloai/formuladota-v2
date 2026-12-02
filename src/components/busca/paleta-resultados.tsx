"use client";

// O que a busca acha para o que se digitou, e a lista na ordem da tela: a partida pelo ID, os heróis, os jogadores do
// site e as páginas (as do admin à parte). Filtrada em heróis (pela ficha), só os heróis, todos os que casam.

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import catalogo from "@/data/dota-heroes.json";
import doJogo from "@/data/dota-hero-aliases.json";
import { APELIDOS_BR } from "@/lib/busca/apelidos";
import { buscarHerois, indiceDeHerois, type AchadoHeroi, type ApelidosDoJogo } from "@/lib/busca/herois";
import type { JogadorBusca } from "@/lib/busca/jogadores-regras";
import { filtrarPaginas, type PaginaRotulada } from "@/lib/busca/paginas";
import { idDaPartida } from "@/lib/busca/partida";
import { CommandEmpty, CommandGroup, CommandItem, CommandLoading } from "@/components/ui/command";
import { LinhaHeroi, LinhaJogador, LinhaPagina, LinhaPartida } from "./paleta-linhas";
import { useJogadores } from "./use-jogadores";

const INDICE = indiceDeHerois(catalogo, doJogo as ApelidosDoJogo[], APELIDOS_BR);
// Na busca do site inteiro, os melhores heróis; filtrada em heróis, todos os que casam.
const HEROIS_NA_BUSCA = 6;

export interface Resultados {
  partida: string | null;
  herois: AchadoHeroi[];
  jogadores: JogadorBusca[];
  carregando: boolean;
  falhou: boolean;
  doSite: PaginaRotulada[];
  doAdmin: PaginaRotulada[];
  /** O valor de cada linha, na ordem da tela: a primeira é a escolhida quando a escolha some da lista. */
  valores: string[];
}

export function useResultados(busca: string, { aberta, soHerois, paginas }: { aberta: boolean; soHerois: boolean; paginas: PaginaRotulada[] }): Resultados {
  const digitado = busca.trim();
  const partida = soHerois ? null : idDaPartida(busca);
  const herois = useMemo(
    () => (soHerois || digitado ? buscarHerois(busca, INDICE, soHerois ? Infinity : HEROIS_NA_BUSCA) : []),
    [busca, digitado, soHerois],
  );
  const { jogadores, carregando, falhou } = useJogadores(busca, aberta && !soHerois && !partida);
  const achadas = useMemo(() => (soHerois ? [] : filtrarPaginas(busca, paginas)), [busca, paginas, soHerois]);
  const doSite = achadas.filter((p) => p.grupo === "site");
  const doAdmin = achadas.filter((p) => p.grupo === "admin");
  const valores = [
    ...(partida ? [`partida:${partida}`] : []),
    ...herois.map((h) => `heroi:${h.heroi.id}`),
    ...jogadores.map((j) => `jogador:${j.href}`),
    ...doSite.map((p) => `pagina:${p.chave}`),
    ...doAdmin.map((p) => `pagina:${p.chave}`),
  ];
  return { partida, herois, jogadores, carregando, falhou, doSite, doAdmin, valores };
}

interface Acoes {
  /** O herói desta ficha, que ganha o visto; null fora da ficha. */
  heroiAtual: number | null;
  heroiHref: (id: number, slug: string) => string;
  ir: (href: string) => void;
  fechar: () => void;
  abrirPagina: (p: PaginaRotulada) => void;
}

function GrupoDePaginas({ titulo, paginas, abrirPagina }: { titulo: string; paginas: PaginaRotulada[]; abrirPagina: (p: PaginaRotulada) => void }) {
  if (paginas.length === 0) return null;
  return (
    <CommandGroup heading={titulo}>
      {paginas.map((p) => (
        <CommandItem key={p.chave} value={`pagina:${p.chave}`} onSelect={() => abrirPagina(p)}>
          <LinhaPagina chave={p.chave} rotulo={p.rotulo} />
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

function GrupoDeJogadores({ r, ir }: { r: Resultados; ir: (href: string) => void }) {
  const t = useTranslations("busca");
  if (r.jogadores.length === 0 && !r.carregando && !r.falhou) return null;
  return (
    <CommandGroup heading={t("grupoJogadores")}>
      {r.jogadores.map((j) => (
        <CommandItem key={j.href} value={`jogador:${j.href}`} onSelect={() => ir(j.href)}>
          <LinhaJogador nome={j.nome} avatar={j.avatar} />
        </CommandItem>
      ))}
      {r.carregando && r.jogadores.length === 0 && (
        <CommandLoading label={t("buscandoJogadores")}>
          <span className="flex items-center gap-2">
            <Loader2 size={14} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
            {t("buscandoJogadores")}
          </span>
        </CommandLoading>
      )}
      {r.falhou && <p className="px-3 py-2 text-sm text-text-muted">{t("falhaJogadores")}</p>}
    </CommandGroup>
  );
}

export function ListaDeResultados({ r, busca, acoes }: { r: Resultados; busca: string; acoes: Acoes }) {
  const t = useTranslations("busca");
  const digitado = busca.trim();
  return (
    <>
      {r.partida && (
        <CommandGroup heading={t("grupoPartida")}>
          <CommandItem value={`partida:${r.partida}`} onSelect={() => acoes.ir(`/partida/historico/${r.partida}`)}>
            <LinhaPartida rotulo={t("abrirPartida", { id: r.partida })} />
          </CommandItem>
        </CommandGroup>
      )}
      {r.herois.length > 0 && (
        <CommandGroup heading={t("grupoHerois")}>
          {r.herois.map(({ heroi, apelido }) => {
            const atual = acoes.heroiAtual === heroi.id;
            const escolher = () => (atual ? acoes.fechar() : acoes.ir(acoes.heroiHref(heroi.id, heroi.slug)));
            return (
              <CommandItem key={heroi.id} value={`heroi:${heroi.id}`} onSelect={escolher}>
                <LinhaHeroi heroi={heroi} apelido={apelido} atual={atual} rotuloAtual={t("atual")} />
              </CommandItem>
            );
          })}
        </CommandGroup>
      )}
      <GrupoDeJogadores r={r} ir={acoes.ir} />
      <GrupoDePaginas titulo={t("grupoPaginas")} paginas={r.doSite} abrirPagina={acoes.abrirPagina} />
      <GrupoDePaginas titulo={t("grupoAdmin")} paginas={r.doAdmin} abrirPagina={acoes.abrirPagina} />
      {r.valores.length === 0 && digitado !== "" && !r.carregando && <CommandEmpty>{t("vazio", { busca: digitado })}</CommandEmpty>}
    </>
  );
}
