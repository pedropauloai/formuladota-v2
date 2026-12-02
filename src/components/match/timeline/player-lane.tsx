"use client";

// A faixa de um herói em foco, embaixo do gráfico: cada morte é uma parada no box com o preço dela (ouro perdido +
// ouro entregue + farm perdido, a conta inteira ao passar o mouse), e em volta os abates, buybacks, runas e as
// compras que contam. Sem o preço (partida sem o registro das mortes), a morte é só a caveira.

import Image from "next/image";
import { useTranslations } from "next-intl";
import { RotateCcw, Skull, Sparkles } from "lucide-react";
import { clock } from "@/lib/dota/timeline/instant";
import type { DeathStop, TimelineData } from "@/lib/dota/timeline/types";
import { deathLabel, killerName, type T } from "./event-labels";
import { useNumberFormats, type NumberFormats } from "./format";
import { Lane, type LaneItem } from "./event-lane";
import type { TimelineApi } from "./use-timeline";
import { dicaEvento, dicaHeroi, dicaItem } from "@/lib/dota/dicas/alvo";
import { useEventTips } from "./use-event-tips";

const ROW = 18;

/** O preço curto da etiqueta: 417, 1,2k, 4,1k. */
function shortPrice(n: number, fmt: NumberFormats): string {
  return n < 1000 ? fmt.full(n) : `${fmt.decimal(n / 1000)}k`;
}

function deathItem(t: T, data: TimelineData, d: DeathStop, i: number, fmt: NumberFormats): LaneItem {
  if (d.price === null) {
    return { key: `d${i}`, t: d.t, size: 14, label: deathLabel(t, data, d), dica: dicaEvento({ tipo: "morte", indice: i }, { focavel: false }), node: <Skull size={13} className="text-brand-text" aria-hidden="true" /> };
  }
  const text = shortPrice(d.price, fmt);
  const label = t("evDeathPrice", {
    time: clock(d.t),
    killer: killerName(t, data, d),
    out: d.timeDead ?? 0,
    lost: fmt.full(d.goldLost ?? 0),
    fed: fmt.full(d.goldFed ?? 0),
    missed: fmt.full(d.missedFarm ?? 0),
    price: fmt.full(d.price),
  });
  const node = <span className="block w-full rounded-[2px] bg-brand-primary text-center font-display-condensed text-[0.8rem] leading-4 tabular-nums text-text-display">{text}</span>;
  return { key: `d${i}`, t: d.t, size: 16, width: text.length * 6 + 8, label, node, dica: dicaEvento({ tipo: "morte", indice: i }, { focavel: false }) };
}

function playerItems(t: T, data: TimelineData, player: number, fmt: NumberFormats): LaneItem[] {
  const hero = data.players[player]?.heroName ?? "";
  const color = data.players[player]?.color;
  const kills = (data.kills[player] ?? []).map((s, i) => ({
    key: `k${i}`, t: s, size: 10, label: t("evKill", { hero, time: clock(s) }), dica: dicaEvento({ tipo: "vitima", jogador: player, t: s }, { focavel: false }),
    node: <span className="size-2 rounded-full ring-2 ring-bg-deep" style={{ backgroundColor: color }} />,
  }));
  // Os índices são os da lista inteira da partida: são o endereço da dica de cada acontecimento.
  const deaths = data.deaths.flatMap((d, i) => (d.victim === player ? [deathItem(t, data, d, i, fmt)] : []));
  const buybacks = data.buybacks.flatMap((b, i) => (b.player !== player ? [] : [{
    key: `b${i}`, t: b.t, size: 14, label: t("evBuyback", { hero, time: clock(b.t) }), dica: dicaEvento({ tipo: "recompra", indice: i }, { focavel: false }),
    node: <RotateCcw size={13} className="text-gold-bright" aria-hidden="true" />,
  }]));
  const runes = data.runes.flatMap((r, i) => (r.player !== player ? [] : [{
    key: `r${i}`, t: r.t, size: 14, label: t("evRune", { rune: t(`rune.${r.rune}`), hero, time: clock(r.t) }), dica: dicaEvento({ tipo: "runa", indice: i }, { focavel: false }),
    node: <Sparkles size={12} className="text-gold-cream" aria-hidden="true" />,
  }]));
  const buys = data.purchases.filter((p) => p.player === player).map((p, i) => ({
    key: `p${i}`, t: p.t, size: 16, label: t("evPurchase", { item: p.dname, hero, time: clock(p.t) }), dica: dicaItem(p.item, { focavel: false }),
    node: p.img ? <Image src={p.img} alt="" width={16} height={12} unoptimized className="h-3 w-4 rounded-[1px] object-cover" /> : null,
  }));
  return [...kills, ...buybacks, ...runes, ...buys, ...deaths];
}

export function PlayerLane({ data, api, player }: { data: TimelineData; api: TimelineApi; player: number }) {
  const t = useTranslations("linhaTempo");
  const fmt = useNumberFormats();
  useEventTips(data);
  const p = data.players[player];
  const icon = p?.heroIcon ? (
    <span {...dicaHeroi(p.heroId)} className="ml-auto rounded-sm">
      <Image src={p.heroIcon} alt={p.heroName} width={18} height={18} unoptimized className="block size-[18px] rounded-sm" />
    </span>
  ) : null;
  return <Lane api={api} items={playerItems(t, data, player, fmt)} rowHeight={ROW} className="border-t border-border-subtle/50" label={icon} />;
}
