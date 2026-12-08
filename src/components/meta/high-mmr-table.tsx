"use client";

import { useMemo, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import catalog from "@/data/dota-heroes.json";
import type { HighMmrHeroRow } from "@/lib/dota/meta/high-mmr";
import { HeroFace } from "./meta-parts";

const heroes = new Map(catalog.map(h => [h.id, h]));
const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

export function HighMmrTable({rows, positions, minimum}: {
  rows: HighMmrHeroRow[];
  positions: {label: string; rows: HighMmrHeroRow[]}[];
  minimum: number;
}) {
  const t = useTranslations("meta");
  const format = useFormatter();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const list = role ? positions[Number(role) - 1]?.rows ?? [] : rows;
  const filtered = useMemo(() => list.map((row, index) => ({...row, rank: index + 1})).filter(row => {
    const hero = heroes.get(row.id);
    const q = normalize(query);
    return hero && (normalize(hero.name_en).includes(q) || normalize(hero.name_pt).includes(q));
  }), [list, query]);
  const field = "min-h-10 min-w-0 rounded-sm border border-border-subtle bg-bg-deep px-2.5 text-sm text-text-body focus-visible:outline focus-visible:outline-gold";

  return (
    <div className="space-y-2 rounded-md border border-border-subtle bg-bg-deep/40 p-2 sm:p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.78fr)] gap-2 sm:max-w-lg">
        <input className={field} type="search" aria-label={t("searchLabel")} placeholder={t("search")} value={query} onChange={e => setQuery(e.target.value)} />
        <select className={field} aria-label={t("filterRole")} value={role} onChange={e => setRole(e.target.value)}>
          <option value="">{t("roleAll")}</option>
          {positions.map((p, i) => <option key={p.label} value={i + 1}>{p.label}</option>)}
        </select>
      </div>
      {filtered.length ? (
        <table className="w-full table-fixed text-left text-xs sm:text-sm">
          <thead className="border-b border-border-subtle text-text-muted">
            <tr>
              <th scope="col" className="w-7 py-2 sm:w-12">{t("colRank")}</th>
              <th scope="col">{t("colHero")}</th>
              <th scope="col" className="w-[4.35rem] text-right sm:w-28">{t("colMatches")}</th>
              <th scope="col" className="w-[3.45rem] text-right sm:w-24">{t("colWinRate")}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(r => {
              const hero = heroes.get(r.id)!;
              return (
                <tr key={r.id} className="border-b border-border-subtle/50 last:border-0">
                  <td className="py-1.5 tabular-nums text-text-muted">{r.rank}</td>
                  <th scope="row" className="py-1.5 text-text-display">
                    <span className="flex items-center gap-1.5 sm:gap-2">
                      <HeroFace src={hero.image_icon} name="" size={23} />
                      <span className="min-w-0 break-words leading-tight">{locale === "pt" ? hero.name_pt : hero.name_en}</span>
                    </span>
                  </th>
                  <td className="text-right tabular-nums text-text-body">{format.number(r.picks)}</td>
                  <td className="text-right tabular-nums text-text-body">{r.picks < minimum ? `${r.wins}/${r.picks}` : format.number(r.wins / r.picks, {style:"percent", maximumFractionDigits:1})}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p role="status" className="py-2 text-sm text-text-muted">{t(query ? "noMatch" : "highMmr.roleEmpty")}</p>
      )}
    </div>
  );
}
