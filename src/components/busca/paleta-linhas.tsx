"use client";

// O miolo de cada linha da busca: herói (foto e nome, com o apelido que casou), jogador (foto quadrada e nick),
// partida pelo ID e página (ícone da página). Só forma; a linha em si é o CommandItem da paleta.

import Image from "next/image";
import {
  Award,
  BarChart3,
  Bell,
  BellRing,
  Calendar,
  CalendarClock,
  Check,
  Coins,
  Crown,
  Gamepad2,
  Hash,
  Headphones,
  History,
  LayoutDashboard,
  LineChart,
  ListOrdered,
  Medal,
  MessagesSquare,
  Palette,
  Radio,
  ReceiptText,
  Settings,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Swords,
  TrendingUp,
  Trophy,
  User,
  Users,
  Vote,
  type LucideIcon,
} from "lucide-react";
import { ShardIcon } from "@/components/shards/shard-icon";
import { cn } from "@/lib/utils";
import { plate } from "@/components/v2";
import { UserAvatar } from "@/components/ui/avatar";
import type { HeroiBusca } from "@/lib/busca/herois";
import type { ChavePagina } from "@/lib/busca/paginas";

// Os mesmos ícones da barra de cima e da coluna do admin.
const ICONE: Record<ChavePagina, LucideIcon | typeof ShardIcon> = {
  fila: ListOrdered,
  sala: Headphones,
  partidas: Swords,
  overlay: BellRing,
  meta: BarChart3,
  loja: ShoppingBag,
  planos: Crown,
  shards: ShardIcon,
  liga: Award,
  ranking: Medal,
  mmr: Trophy,
  times: Users,
  torneios: Trophy,
  subirMmr: TrendingUp,
  novidades: Bell,
  minhasPartidas: LineChart,
  colecao: Palette,
  perfil: User,
  configuracoes: Settings,
  conduta: Shield,
  adminVisaoGeral: LayoutDashboard,
  adminLoja: ShoppingBag,
  adminCompras: ReceiptText,
  adminAgenda: CalendarClock,
  adminFila: ListOrdered,
  adminBattlepass: Crown,
  adminEnquetes: Vote,
  adminSalas: Headphones,
  adminPros: Radio,
  adminUsuarios: Users,
  adminFichas: Coins,
  adminTemporadas: Calendar,
  adminTorneios: Trophy,
  adminLobbies: Gamepad2,
  adminConduta: ShieldAlert,
  adminChat: MessagesSquare,
  adminPartidas: History,
};

// A coluna da esquerda tem a largura da foto do herói em toda linha: os nomes começam no mesmo ponto.
const COLUNA = "flex w-[3.55rem] shrink-0 justify-center";
const QUADRO = "flex size-8 items-center justify-center rounded-sm bg-bg-deep/80 text-text-muted ring-1 ring-white/10";

export function LinhaHeroi({ heroi, apelido, atual, rotuloAtual }: { heroi: HeroiBusca; apelido: string | null; atual: boolean; rotuloAtual: string }) {
  return (
    <>
      <Image
        src={heroi.imagem}
        alt=""
        width={64}
        height={36}
        className="h-8 w-[3.55rem] shrink-0 rounded-sm object-cover ring-1 ring-white/10"
      />
      <span className="min-w-0 flex-1 truncate font-display text-[0.95rem] font-semibold">{heroi.nome}</span>
      {apelido && <span className={cn(plate({ kind: "tag" }), "shrink-0 text-[0.65rem]")}>{apelido}</span>}
      {atual && (
        <>
          <Check size={16} aria-hidden="true" className="text-gold" />
          <span className="sr-only">{rotuloAtual}</span>
        </>
      )}
    </>
  );
}

export function LinhaJogador({ nome, avatar }: { nome: string; avatar: string | null }) {
  return (
    <>
      <span className={COLUNA}>
        <UserAvatar src={avatar ?? undefined} alt="" fallback={nome} size="sm" />
      </span>
      <span className="min-w-0 flex-1 truncate font-display text-[0.95rem] font-semibold">{nome}</span>
    </>
  );
}

export function LinhaPartida({ rotulo }: { rotulo: string }) {
  return (
    <>
      <span className={COLUNA}>
        <span className={QUADRO}>
          <Hash size={16} aria-hidden="true" />
        </span>
      </span>
      <span className="min-w-0 flex-1 truncate font-display text-[0.95rem] font-semibold tabular-nums">{rotulo}</span>
    </>
  );
}

export function LinhaPagina({ chave, rotulo }: { chave: ChavePagina; rotulo: string }) {
  const Icone = ICONE[chave];
  return (
    <>
      <span className={COLUNA}>
        <span className={QUADRO}>
          <Icone size={16} aria-hidden="true" />
        </span>
      </span>
      <span className="min-w-0 flex-1 truncate">{rotulo}</span>
    </>
  );
}
