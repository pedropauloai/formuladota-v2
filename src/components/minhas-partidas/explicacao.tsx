// Para quem não assina: o que é Minhas partidas e como assinar, sem o conteúdo. O visitante entra com o Discord; quem
// está logado pode pedir o relatório grátis da última ranked (uma vez) ou abrir o que já pediu; o assinante sem a Steam
// vai vincular.

import { getFormatter, getTranslations } from "next-intl/server";
import { BarChart3, Clock3, FileText, Play, Radio, Swords } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Panel, plate, textLink } from "@/components/v2";
import { signInWithDiscordReturning } from "@/app/login/actions";
import type { EstadoAcesso } from "@/lib/analise/acesso";
import { EXEMPLO_PUBLICO_RELATORIO } from "@/lib/analise/relatorio/exemplo-publico";
import { momentoAlvo, replayUrl } from "@/lib/dota/timeline/replay-links";
import { RelatorioGratis } from "./relatorio-gratis";
import { PAGINA_RELATORIO, VINCULAR_STEAM_PARA_RELATORIO } from "@/lib/analise/retorno-relatorio";

type T = Awaited<ReturnType<typeof getTranslations>>;

function Itens({ t }: { t: T }) {
  const itens = [
    { icone: Swords, texto: t("item1") },
    { icone: BarChart3, texto: t("item2") },
    { icone: FileText, texto: t("item3") },
    { icone: Radio, texto: t("item4") },
  ];
  return (
    <ul className="space-y-2.5">
      {itens.map(({ icone: Icone, texto }) => (
        <li key={texto} className="flex items-start gap-3 font-body text-base text-text-body" data-beneficio="">
          <Icone size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-gold" />
          {texto}
        </li>
      ))}
    </ul>
  );
}

function Gratis({ estado, gratisId, t }: { estado: EstadoAcesso; gratisId: string | null; t: T }) {
  if (estado.tipo !== "sem_assinatura") return null;
  if (estado.gratis === "disponivel") {
    return <RelatorioGratis rotulo={t("gratisBotao")} nota={t("gratisNota")} semRanked={t("gratisSemRanked")} falhou={t("gratisFalhou")} />;
  }
  return gratisId ? (
    <Link href={`/minhas-partidas/${gratisId}`} className={plate({ kind: "ghost" })} data-gratis-link={gratisId}>
      {t("gratisVer")}
    </Link>
  ) : null;
}

async function AmostraRelatorio({ t }: { t: T }) {
  const e = EXEMPLO_PUBLICO_RELATORIO;
  const fmt = await getFormatter();
  return (
    <section aria-labelledby="relatorio-amostra" className="max-w-xl space-y-2.5 border-l-2 border-gold/70 bg-black/20 px-3.5 py-3.5 sm:px-4" data-relatorio-amostra="">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="relatorio-amostra" className="font-display-condensed text-xl uppercase leading-tight text-text-display">
          {t("amostraTitulo")}
        </h2>
        <span className="font-body text-sm text-text-muted">{t("amostraPartida", { heroi: e.heroi })}</span>
      </div>
      <p className="flex items-start gap-2 font-body text-sm leading-relaxed text-text-body">
        <Clock3 size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
        {t("amostraFarm", { ouro: fmt.number(e.ouro), meta: fmt.number(e.meta) })}
      </p>
      <Link href={replayUrl(e.id, { t: momentoAlvo(e.seg), heroi: e.indiceReplay, origem: "amostra" })} prefetch={false} className={textLink + " inline-flex min-h-11 items-center gap-2"} data-amostra-replay="">
        <Play size={14} aria-hidden="true" />
        {t("amostraReplay")}
      </Link>
    </section>
  );
}

export async function ExplicacaoMinhasPartidas({ estado, gratisId }: { estado: EstadoAcesso; gratisId: string | null }) {
  const t = await getTranslations("minhasPartidas");
  if (estado.tipo === "indisponivel") {
    return (
      <Panel className="px-6 py-7 md:px-8" role="status" data-explicacao={estado.tipo}>
        <p className="font-body text-base text-text-body">{t("acessoIndisponivel")}</p>
      </Panel>
    );
  }
  const visitante = estado.tipo === "visitante";
  if (visitante || (estado.tipo === "sem_assinatura" && estado.gratis === "sem_steam")) {
    return (
      <Panel className="space-y-5 px-4 py-6 sm:px-6 md:px-8" data-explicacao={estado.tipo} data-gratis={visitante ? "" : estado.gratis}>
        <div className="max-w-xl space-y-2">
          <h1 className="font-display-condensed text-4xl uppercase leading-none text-text-display md:text-5xl">{t("entradaGratisTitulo")}</h1>
          <p className="font-body text-base text-text-body">{t("entradaGratisResumo")}</p>
        </div>
        <div className="flex flex-col items-start gap-2.5">
          {visitante ? (
            <form action={signInWithDiscordReturning} className="max-sm:w-full">
              <input type="hidden" name="next" value={PAGINA_RELATORIO} />
              <button type="submit" className={plate({ kind: "cta", block: true }) + " min-h-11"} aria-describedby="relatorio-requisitos">
                {t("entrar")}
              </button>
            </form>
          ) : (
            <Link href={VINCULAR_STEAM_PARA_RELATORIO} className={plate({ kind: "cta" }) + " min-h-11"} aria-describedby="relatorio-requisitos">
              {t("vincularSteam")}
            </Link>
          )}
          <p id="relatorio-requisitos" className="max-w-xl font-body text-sm leading-relaxed text-text-body">
            {visitante ? t("entradaGratisRequisitos") : t("entradaGratisDepoisDiscord")}
          </p>
        </div>
        {visitante && <AmostraRelatorio t={t} />}
        <div className="border-t border-white/10 pt-4">
          <Link href="/planos" className={textLink} data-assinar="">{t("entradaGratisPlanos")}</Link>
        </div>
      </Panel>
    );
  }
  return (
    <Panel className="space-y-6 px-6 py-7 md:px-8" data-explicacao={estado.tipo} data-gratis={estado.tipo === "sem_assinatura" ? estado.gratis : ""}>
      <div className="space-y-2">
        <h1 className="font-display-condensed text-[2.6rem] uppercase leading-none text-text-display">{t("titulo")}</h1>
        <p className="max-w-2xl font-body text-base text-text-body">{estado.tipo === "sem_steam" ? t("semSteam") : t("explicacao")}</p>
      </div>
      {estado.tipo !== "sem_steam" && <Itens t={t} />}
      <div className="flex flex-wrap items-start gap-3">
        {estado.tipo === "sem_steam" ? (
          <Link href={VINCULAR_STEAM_PARA_RELATORIO} className={plate({ kind: "cta" })}>
            {t("vincularSteam")}
          </Link>
        ) : (
          <Link href="/planos" className={plate({ kind: "cta" })} data-assinar="">
            {t("assinar")}
          </Link>
        )}
        <Gratis estado={estado} gratisId={gratisId} t={t} />
      </div>
    </Panel>
  );
}
