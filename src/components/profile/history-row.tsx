// Uma linha do histórico do perfil, igual para a partida de lobby e a com a galera: herói, resultado, K/D/A,
// LH/DN, GPM, patrimônio e os itens. A partida com a galera não mexe no MMR: a coluna mostra o traço.

import Image from "next/image";
import Link from "next/link";
import { getHeroById } from "@/lib/queries/heroes";
import { itemImageUrl } from "@/lib/queries/items";
import { cn } from "@/lib/utils";

export interface HistoryItem {
  key: string;
  href: string;
  at: Date;
  heroId: number | null;
  /** Nome no lugar do herói quando ele não aparece (o nome gravado ou "jogou com outra conta"). */
  heroLabel: string | null;
  won: boolean | null;
  /** Modo da partida (lobby) ou "Com a galera". */
  mode: string | null;
  /** Variação de MMR; null na partida com a galera e no lobby sem variação. */
  mmr: number | null;
  stats: { kills: number; deaths: number; assists: number; lastHits: number; denies: number; goldPerMin: number; netWorth: number } | null;
  items: number[];
  neutral: number;
}

export interface HistoryLabels {
  win: string;
  loss: string;
  noResult: string;
  kda: (kda: string) => string;
}

const fmtK = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

export function HistoryRow({ item, labels }: { item: HistoryItem; labels: HistoryLabels }) {
  const hero = item.heroId ? getHeroById(item.heroId) : null;
  const s = item.stats;
  const result = item.won === null ? labels.noResult : item.won ? labels.win : labels.loss;
  const tone = item.won === null ? "text-text-muted" : item.won ? "text-play-primary" : "text-error";
  return (
    <li>
      <Link
        href={item.href}
        className={cn(
          "flex flex-col gap-2.5 rounded-[var(--radius-md)] border border-l-[3px] border-border-subtle bg-bg-deep/80 p-2.5 backdrop-blur-sm transition-colors hover:bg-bg-surface/70 lg:flex-row lg:items-center",
          item.won === null ? "border-l-border-strong" : item.won ? "border-l-play-primary" : "border-l-error"
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {hero ? (
            <Image src={hero.image_full} alt={hero.name_pt} title={hero.name_pt} width={64} height={36} unoptimized className="h-9 w-16 shrink-0 rounded-sm object-cover" />
          ) : (
            <span className="h-9 w-16 shrink-0 rounded-sm bg-bg-elevated" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <p className="truncate font-body text-sm font-semibold text-text-display">{hero?.name_pt ?? item.heroLabel ?? "-"}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className={cn("font-display text-[0.7rem] font-bold uppercase tracking-wide", tone)}>{result}</span>
              {item.mode && <span className="font-display text-[0.7rem] uppercase tracking-wide text-text-muted">· {item.mode}</span>}
              {item.at.getTime() > 0 && <span className="font-display text-[0.7rem] text-text-muted">· {dateFmt.format(item.at)}</span>}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4 sm:gap-5">
          <Stat label="MMR" accent={item.mmr == null ? "text-text-muted" : item.mmr >= 0 ? "text-play-primary" : "text-error"}>
            {item.mmr == null ? "-" : item.mmr >= 0 ? `+${item.mmr}` : item.mmr}
          </Stat>
          <Stat label={s ? labels.kda(((s.kills + s.assists) / Math.max(1, s.deaths)).toFixed(2)) : labels.kda("-")} accent="text-text-display">
            {s ? (
              <>
                <span className="text-play-primary">{s.kills}</span>
                <span className="text-text-muted">/</span>
                <span className="text-error">{s.deaths}</span>
                <span className="text-text-muted">/</span>
                <span className="text-gold">{s.assists}</span>
              </>
            ) : (
              "-"
            )}
          </Stat>
          <Stat label="LH / DN" accent="text-text-muted">
            {s ? (
              <>
                {s.lastHits}
                <span className="text-text-faded"> / </span>
                {s.denies}
              </>
            ) : (
              "-"
            )}
          </Stat>
          <Stat label="GPM" accent="text-gold">
            {s ? s.goldPerMin : "-"}
          </Stat>
          <Stat label="Patrim." accent="text-gold">
            {s ? fmtK(s.netWorth) : "-"}
          </Stat>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <ItemIcon key={idx} id={item.items[idx] ?? 0} />
          ))}
          <span className="mx-0.5 h-4 w-px bg-border-subtle/60" aria-hidden="true" />
          <ItemIcon id={item.neutral} neutral />
        </div>
      </Link>
    </li>
  );
}

function Stat({ label, accent, children }: { label: string; accent: string; children: React.ReactNode }) {
  return (
    <div className="text-right">
      <p className={`font-display text-sm font-bold tabular-nums ${accent}`}>{children}</p>
      <p className="font-display text-[0.65rem] uppercase tracking-wide text-text-muted">{label}</p>
    </div>
  );
}

function ItemIcon({ id, neutral = false }: { id: number; neutral?: boolean }) {
  const url = itemImageUrl(id);
  const ring = neutral ? "ring-1 ring-gold/50" : "";
  if (!url) {
    return <span className={`block h-[18px] w-6 shrink-0 rounded-sm border border-border-subtle/60 bg-bg-surface ${ring}`} aria-hidden="true" />;
  }
  return <Image src={url} alt="" width={24} height={18} unoptimized className={`h-[18px] w-6 shrink-0 rounded-sm object-cover ${ring}`} />;
}
