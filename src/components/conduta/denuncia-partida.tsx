// "Conduta da partida" no placar: só para quem jogou a partida da liga, dentro da janela de denúncia, com a chave
// ligada. O banco diz quem jogou e o que quem olha já denunciou (conduta_contexto_denuncia); nada de outro jogador
// vaza, e o denunciado nunca vê a denúncia.

import { getLocale, getTranslations } from "next-intl/server";
import { Panel } from "@/components/v2";
import { condutaLigaOn } from "@/lib/conduta/flag";
import { MOTIVOS_DENUNCIA, type MotivoDenuncia } from "@/lib/conduta/regras";
import { createClient } from "@/lib/supabase/server";
import { DenunciaLista, type JogadorDenunciavel } from "./denuncia-lista";

interface Contexto {
  lobbyId: string;
  ate: string;
  participantes: string[];
  feitas: Record<string, MotivoDenuncia>;
}

const DATA_LOCAL: Record<string, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };

function lerContexto(bruto: unknown): Contexto | null {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const o = bruto as { lobby_id?: unknown; ate?: unknown; participantes?: unknown; minhas?: unknown };
  if (typeof o.lobby_id !== "string" || typeof o.ate !== "string" || !Array.isArray(o.participantes)) return null;
  const feitas: Record<string, MotivoDenuncia> = {};
  for (const m of Array.isArray(o.minhas) ? o.minhas : []) {
    const { denunciado_id: id, motivo } = (m ?? {}) as { denunciado_id?: unknown; motivo?: unknown };
    if (typeof id === "string" && (MOTIVOS_DENUNCIA as readonly unknown[]).includes(motivo)) feitas[id] = motivo as MotivoDenuncia;
  }
  return { lobbyId: o.lobby_id, ate: o.ate, participantes: o.participantes.filter((p): p is string => typeof p === "string"), feitas };
}

export async function DenunciaPartida({ dotaMatchId, jogadores }: { dotaMatchId: string; jogadores: JogadorDenunciavel[] }) {
  if (!(await condutaLigaOn())) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.rpc("conduta_contexto_denuncia", { p_dota_match_id: dotaMatchId });
  const ctx = lerContexto(data);
  if (!ctx) return null;
  const [t, locale] = await Promise.all([getTranslations("condutaLiga"), getLocale()]);
  const outros = jogadores.filter((j) => j.userId !== user.id && ctx.participantes.includes(j.userId));
  const ate = new Date(ctx.ate).toLocaleString(DATA_LOCAL[locale] ?? "pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  return (
    <Panel as="section" className="space-y-3 p-4" aria-label={t("partidaTitulo")} data-conduta-partida={ctx.lobbyId}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xs font-bold uppercase tracking-[0.15em] text-text-display">{t("partidaTitulo")}</h2>
        <span className="text-xs text-text-muted">
          {t("partidaAnonima")} {t("partidaAte", { data: ate })}
        </span>
      </header>
      <DenunciaLista lobbyId={ctx.lobbyId} dotaMatchId={dotaMatchId} jogadores={outros} feitas={ctx.feitas} />
    </Panel>
  );
}
