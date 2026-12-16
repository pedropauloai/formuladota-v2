// TabProgresso: a progressão nova (decisão do PPA de 01/12/2026). O Nível com o XP até o próximo, o saldo de
// Shards e o extrato de XP e Shards (só para o dono). Usado pela aba Progresso do perfil (/me?tab=progresso e o
// perfil público, que mostra só o nível) e pela página /progresso. A faixa Novato a Místico, a tabela de
// níveis e o histórico antigo de XP saíram da tela.

import { getLocale, getTranslations } from "next-intl/server";
import { Gem } from "lucide-react";
import { Panel } from "@/components/v2";
import { XpAvatarRing } from "@/components/ui/xp-avatar-ring";
import { getEquippedForUser, type EquippedCosmetics } from "@/lib/queries/cosmetics";
import { createClient } from "@/lib/supabase/server";
import { displayName, displayAvatar } from "@/lib/identity";
import { xpNoNivel } from "@/lib/levels";
import { comSinal, formatarNumero, rotuloDaLinha, EXTRATO_LIMITE, type LinhaExtrato } from "@/lib/progresso/extrato";
import { lerMeuExtrato, lerMeuProgresso, lerRecompensasDeNivel } from "@/lib/progresso/server";
import { cn } from "@/lib/utils";

type Aparencia = Pick<EquippedCosmetics, "frame" | "ring">;

interface TabProgressoProps {
  /** Dono da progressão. */
  userId: string;
  /** Próprio perfil: mostra os Shards e o extrato (só o dono vê). */
  isOwn: boolean;
  /** Identidade já resolvida (o perfil passa); omitida, o componente busca. */
  persona?: string;
  avatar?: string | null;
  cosmetics?: Aparencia;
}

interface Identidade {
  persona: string;
  avatar: string | null;
  cosmetics?: Aparencia;
}

async function lerIdentidade(userId: string): Promise<Identidade> {
  const supabase = await createClient();
  const [{ data: profile }, cosmetics, { data: steamLink }] = await Promise.all([
    supabase.from("profiles").select("username, avatar_url").eq("id", userId).maybeSingle(),
    getEquippedForUser(supabase, userId),
    supabase.from("steam_links").select("persona, avatar_url").eq("user_id", userId).maybeSingle(),
  ]);
  const src = {
    steamPersona: steamLink?.persona,
    steamAvatar: steamLink?.avatar_url,
    discordUsername: profile?.username,
    discordAvatar: profile?.avatar_url,
  };
  return { persona: displayName(src), avatar: displayAvatar(src), cosmetics };
}

/** XP de outra pessoa pela coluna pública (o saldo de Shards não sai para ninguém além do dono). */
async function lerXpPublico(userId: string): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.from("user_levels").select("total_xp_earned").eq("user_id", userId).maybeSingle();
  return data?.total_xp_earned ?? 0;
}

export async function TabProgresso({ userId, isOwn, persona, avatar, cosmetics }: TabProgressoProps) {
  const [meu, extrato, recompensas, identidade, xpPublico, locale] = await Promise.all([
    isOwn ? lerMeuProgresso() : Promise.resolve(null),
    isOwn ? lerMeuExtrato() : Promise.resolve([] as LinhaExtrato[]),
    lerRecompensasDeNivel(),
    persona === undefined ? lerIdentidade(userId) : Promise.resolve({ persona, avatar: avatar ?? null, cosmetics }),
    isOwn ? Promise.resolve(0) : lerXpPublico(userId),
    getLocale(),
  ]);
  const xpTotal = isOwn ? (meu?.xpTotal ?? 0) : xpPublico;
  const premioDoProximo = recompensas.get(xpNoNivel(xpTotal).level + 1) ?? 0;
  const t = await getTranslations("perfil");

  return (
    <div className="space-y-5" data-progresso>
      <Panel as="section" className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_auto] 2xl:p-8" aria-label={t("progressoAria")}>
        <Nivel identidade={identidade} xpTotal={xpTotal} premioDoProximo={premioDoProximo} />
        {isOwn && meu && <Saldo shards={meu.shards} />}
      </Panel>
      {isOwn && <Extrato linhas={extrato} locale={locale} />}
    </div>
  );
}

const NUMERO_GRANDE =
  "font-display-condensed text-[4.2rem] leading-[0.8] tabular-nums text-gold [text-shadow:0_0_18px_var(--fd-raw-gold-glow)]";
const ROTULO = "font-display text-sm font-semibold uppercase tracking-[0.14em] text-text-muted";

async function Nivel({ identidade, xpTotal, premioDoProximo }: { identidade: Identidade; xpTotal: number; premioDoProximo: number }) {
  const t = await getTranslations("perfil");
  const barra = xpNoNivel(xpTotal);
  const proximo = barra.level + 1;
  return (
    <div className="flex min-w-0 items-center gap-6">
      <XpAvatarRing
        src={identidade.avatar}
        alt={identidade.persona}
        fallback={identidade.persona.slice(0, 2).toUpperCase()}
        level={barra.level}
        pct={barra.pct}
        size={88}
        frame={identidade.cosmetics?.frame}
        ringVariant={identidade.cosmetics?.ring}
        molduraEmDestaque
        premiumEffect
      />
      <div className="min-w-0 flex-1">
        <p className={cn(ROTULO, "truncate tracking-[0.12em]")}>{identidade.persona}</p>
        <p className="mt-1 flex items-baseline gap-3" data-progresso-nivel={barra.level}>
          <span className={ROTULO}>{t("level")}</span>
          <span className={NUMERO_GRANDE}>{barra.level}</span>
        </p>
        {barra.level >= 30 ? (
          <p className="mt-3 font-display text-sm font-semibold uppercase tracking-wide text-gold">{t("nivelMaximo")}</p>
        ) : (
          <div className="mt-4 max-w-xl">
            <div
              className="h-2 overflow-hidden rounded-full bg-bg-deep"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={barra.custo}
              aria-valuenow={barra.xp}
              aria-label={t("xpBarAria", { next: proximo })}
            >
              <div className="h-full rounded-full bg-brand-primary transition-[width]" style={{ width: `${Math.round(barra.pct * 100)}%` }} />
            </div>
            <p className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-display text-sm font-semibold uppercase tracking-wide">
              <span className="tabular-nums text-text-body">{t("xpDoNivel", { xp: formatarNumero(barra.xp), custo: formatarNumero(barra.custo) })}</span>
              {premioDoProximo > 0 && (
                <span className="inline-flex items-center gap-1.5 text-text-muted">
                  {t("proximoNivel", { nivel: proximo })}
                  <Gem size={13} className="text-info" aria-hidden="true" />
                  <span className="tabular-nums text-gold">+{formatarNumero(premioDoProximo)}</span>
                </span>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

async function Saldo({ shards }: { shards: number }) {
  const t = await getTranslations("perfil");
  return (
    <div className="flex items-center gap-4 border-border-subtle lg:border-l lg:pl-8" data-progresso-shards={shards}>
      <Gem size={40} className="shrink-0 text-info" aria-hidden="true" />
      <p className="flex flex-col">
        <span className={NUMERO_GRANDE}>{formatarNumero(shards)}</span>
        <span className={cn(ROTULO, "mt-1")}>{t("shardsLabel")}</span>
        <span className="mt-2 max-w-[17rem] font-body text-sm leading-snug text-text-muted">{t("shardsExplica")}</span>
      </p>
    </div>
  );
}

async function Extrato({ linhas, locale }: { linhas: LinhaExtrato[]; locale: string }) {
  const t = await getTranslations("perfil");
  const quando = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  return (
    <Panel as="section" className="p-5 2xl:p-6" aria-labelledby="extrato-titulo">
      <h2 id="extrato-titulo" className="font-display-condensed text-[1.9rem] uppercase leading-none text-text-display">
        {t("extratoTitulo")}
      </h2>
      {linhas.length === 0 ? (
        <p className="mt-3 text-sm text-text-muted">{t("extratoVazio")}</p>
      ) : (
        <ol className="mt-3 divide-y divide-white/[0.06]" data-progresso-extrato>
          {linhas.map((linha) => (
            <LinhaDoExtrato key={linha.id} linha={linha} quando={quando.format(new Date(linha.criadoEm))} shardsLabel={t("shardsLabel")} xpLabel={(valor) => t("extratoXp", { valor })} />
          ))}
        </ol>
      )}
      {linhas.length >= EXTRATO_LIMITE && <p className="pt-2 text-xs text-text-muted">{t("extratoLimite", { count: EXTRATO_LIMITE })}</p>}
    </Panel>
  );
}

function LinhaDoExtrato({
  linha,
  quando,
  shardsLabel,
  xpLabel,
}: {
  linha: LinhaExtrato;
  quando: string;
  shardsLabel: string;
  xpLabel: (valor: string) => string;
}) {
  const { titulo, detalhe } = rotuloDaLinha(linha);
  return (
    <li className="grid grid-cols-[6.5rem_minmax(0,1fr)_5.5rem_6.5rem] items-baseline gap-3 py-2.5 text-sm" data-progresso-linha={linha.origem}>
      <time dateTime={linha.criadoEm} className="tabular-nums text-text-muted">
        {quando}
      </time>
      <span className="min-w-0 truncate text-text-body">
        {titulo}
        {detalhe && <span className="text-text-muted"> · {detalhe}</span>}
      </span>
      <span className={cn("text-right tabular-nums", linha.xp < 0 ? "text-error" : "text-text-display")}>
        {linha.xp !== 0 && xpLabel(comSinal(linha.xp))}
      </span>
      <span className={cn("inline-flex items-center justify-end gap-1 tabular-nums", linha.shards < 0 ? "text-error" : "text-gold")}>
        {linha.shards !== 0 && (
          <>
            {comSinal(linha.shards)}
            <Gem size={12} className="text-info" aria-label={shardsLabel} />
          </>
        )}
      </span>
    </li>
  );
}
