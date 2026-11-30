// /sala/[id]: um canal do servidor FORMULADOTA (spec: docs/comunicacao/spec.md): canal de voz com tela,
// canal de texto ou sala privada. O endereço é o nome do canal (/sala/party-1, R23); o código antigo
// (UUID) continua valendo e leva ao nome. Flag sala_voz desligada dá 404 para todos, inclusive o admin. A
// página decide o portão (login, convite, maioridade, banido...) pela mesma regra das rotas da API;
// dentro, a tela do cliente fala com /api/sala/[código]. A coluna de canais e o invólucro vêm do layout.

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { AceitarConvite } from "@/components/sala/aceitar-convite";
import { CanalTexto } from "@/components/sala/canal-texto";
import { Maioridade } from "@/components/sala/maioridade";
import { Portao, type PortaoTipo } from "@/components/sala/portao";
import { SalaView } from "@/components/sala/sala-view";
import { salaVozOn } from "@/lib/sala/flag";
import { loadCallContext } from "@/lib/sala/contexto";
import { salaDoEndereco } from "@/lib/sala/endereco";
import { canShareScreen } from "@/lib/sala/papeis";
import type { DenyCode } from "@/lib/sala/tipos";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sala");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

const PORTAO: Partial<Record<DenyCode, PortaoTipo>> = {
  sem_login: "login",
  fora_da_sala: "fora",
  expulso: "expulso",
  banido: "banido",
  so_beneficio: "beneficio",
  sala_encerrada: "encerrada",
  conta_sem_identidade: "identidade",
  conta_bloqueada: "bloqueada",
  sala_lotada: "lotada",
};

const Convite = z.string().regex(/^[A-Za-z0-9_-]{20,128}$/);

async function Conteudo({ id, endereco, convite }: { id: string; endereco: string; convite: string | null }) {
  const ctx = await loadCallContext(id);
  const next = convite ? `/sala/${endereco}?convite=${convite}` : `/sala/${endereco}`;
  if (ctx.decision.ok && ctx.room && ctx.settings) {
    if (ctx.room.kind === "texto") return <CanalTexto key={id} roomId={id} titulo={ctx.room.title} />;
    const share = canShareScreen(ctx.decision.role, ctx.room.kind, ctx.room.voiceMode, ctx.room.screenPolicy, ctx.settings.partyScreenEnabled);
    return <SalaView key={id} roomId={id} titulo={ctx.room.title} tipo={ctx.room.kind} modo={ctx.room.voiceMode} mostrarTela={share} />;
  }
  if (ctx.decision.ok) notFound();
  const code = ctx.decision.code;
  if (code === "flag_desligada" || code === "sala_inexistente") notFound();
  if (code === "sem_maioridade") return <Maioridade roomId={id} next={next} />;
  return (
    <Portao tipo={PORTAO[code] ?? "fora"} next={next}>
      {code === "fora_da_sala" && convite && <AceitarConvite roomId={id} token={convite} />}
    </Portao>
  );
}

/** O resto do link (convite, entrar...) segue junto quando o código leva ao nome. */
function restoDoLink(busca: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams();
  for (const [chave, valor] of Object.entries(busca)) {
    for (const v of Array.isArray(valor) ? valor : valor === undefined ? [] : [valor]) q.append(chave, v);
  }
  const texto = q.toString();
  return texto ? `?${texto}` : "";
}

export default async function SalaPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { id: endereco } = await params;
  if (!(await salaVozOn())) notFound();
  const sala = await salaDoEndereco(createServiceClient(), endereco);
  if (!sala) notFound();
  const busca = await searchParams;
  if (endereco !== sala.slug) redirect(`/sala/${sala.slug}${restoDoLink(busca)}`);
  const raw = busca.convite;
  const convite = typeof raw === "string" && Convite.safeParse(raw).success ? raw : null;
  return <Conteudo id={sala.id} endereco={sala.slug} convite={convite} />;
}
