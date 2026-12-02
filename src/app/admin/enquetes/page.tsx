// /admin/enquetes: quem votou em cada enquete da liga (a de agora e a antiga, de 19/11/2026), com o nick, a
// resposta, a data e se está na lista pública, e quantos votaram sem conta. Só o admin: a página confere antes de
// ler, e poll_votes só abre pela chave de serviço (migrations 180 e 260).

import { ENQUETE_LIGA_ANTIGA } from "@/lib/enquete/chave";
import { chaveDaEnquete } from "@/lib/enquete/server";
import { montarRegistro, type LinhaDoRegistro, type Registro } from "@/lib/enquete/registro";
import { requireAdminPage } from "@/lib/auth/admin-page";
import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { getIdentityMap, type ResolvedIdentity } from "@/lib/queries/identities";
import { UserAvatar } from "@/components/ui/avatar";
import { UserHoverCard } from "@/components/profile/user-hover-card";

export const metadata = { title: "Enquetes | Admin FORMULADOTA" };
export const dynamic = "force-dynamic";

const DATA = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const RESPOSTA = { sim: "Sim", talvez: "Talvez", nao: "Não" } as const;

async function lerVotos(chave: string): Promise<Registro> {
  const db = createServiceClient();
  const { data, error } = await db
    .from("poll_votes")
    .select("voter_key, user_id, answer, created_at, updated_at, lista_publica_em")
    .eq("poll_key", chave)
    .order("updated_at", { ascending: false })
    .limit(5000)
    .returns<LinhaDoRegistro[]>();
  if (error) throw new Error(`ler os votos de ${chave} falhou: ${error.message}`);
  return montarRegistro(data ?? []);
}

function Numero({ titulo, valor, detalhe }: { titulo: string; valor: number; detalhe: string }) {
  return (
    <div className="rounded-md border border-border-strong bg-bg-base p-4">
      <p className="text-xs text-text-muted">{titulo}</p>
      <p className="mt-1 font-display text-2xl tabular-nums text-text-display">{valor}</p>
      <p className="mt-1 text-xs text-text-muted">{detalhe}</p>
    </div>
  );
}

function Enquete({ titulo, chave, registro, quem }: { titulo: string; chave: string; registro: Registro; quem: Map<string, ResolvedIdentity> }) {
  const { total, semConta, contas } = registro;
  return (
    <section className="space-y-4" data-admin-enquete={chave}>
      <header>
        <h2 className="font-display text-2xl uppercase tracking-wide text-text-display">{titulo}</h2>
        <p className="font-mono text-xs text-text-faded">{chave}</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <Numero titulo="Sim" valor={total.sim} detalhe={`${total.sim - semConta.sim} pela conta, ${semConta.sim} sem conta`} />
        <Numero titulo="Talvez" valor={total.talvez} detalhe={`${total.talvez - semConta.talvez} pela conta, ${semConta.talvez} sem conta`} />
        <Numero titulo="Não" valor={total.nao} detalhe={`${total.nao - semConta.nao} pela conta, ${semConta.nao} sem conta`} />
      </div>
      <p className="text-sm text-text-muted" data-admin-sem-conta={semConta.sim + semConta.talvez + semConta.nao}>
        Votos sem conta (pelo aparelho): {semConta.sim + semConta.talvez + semConta.nao}. Eles contam no número e não aparecem na lista.
      </p>
      {contas.length === 0 ? (
        <p className="text-sm text-text-muted">Ninguém votou pela conta.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border-subtle text-xs uppercase tracking-wide text-text-muted">
            <tr>
              <th className="py-2 pr-3 font-medium">Quem</th>
              <th className="py-2 pr-3 font-medium">Resposta</th>
              <th className="py-2 pr-3 font-medium">Data</th>
              <th className="py-2 font-medium">Na lista pública</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle/50">
            {contas.map((c, i) => {
              const id = quem.get(c.userId ?? "");
              const nome = c.userId ? (id?.name ?? "Jogador") : "Conta apagada";
              return (
                <tr key={`${c.userId ?? "apagada"}-${i}`} data-admin-voto={c.userId ?? "apagada"}>
                  <td className="py-2 pr-3">
                    {c.userId ? (
                      <UserHoverCard userId={c.userId} className="flex min-w-0 items-center gap-2 text-text-display">
                        <UserAvatar src={id?.avatarUrl ?? undefined} alt={nome} fallback={nome.slice(0, 2).toUpperCase()} size="xs" />
                        <span className="truncate">{nome}</span>
                      </UserHoverCard>
                    ) : (
                      <span className="text-text-faded">{nome}</span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-text-body">{RESPOSTA[c.resposta]}</td>
                  <td className="py-2 pr-3 tabular-nums text-text-muted">{DATA.format(new Date(c.em))}</td>
                  <td className="py-2 text-text-muted">{c.naLista ? "Sim" : "Não"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default async function AdminEnquetesPage() {
  await requireAdminPage();
  const atual = chaveDaEnquete();
  const [agora, antiga] = await Promise.all([lerVotos(atual), lerVotos(ENQUETE_LIGA_ANTIGA)]);
  const ids = [...agora.contas, ...antiga.contas].map((c) => c.userId).filter((id): id is string => id !== null);
  const quem = await getIdentityMap(await createClient(), ids);
  return (
    <div className="mx-auto max-w-5xl space-y-10 p-4 md:p-8" data-admin-enquetes>
      <h1 className="font-display text-3xl uppercase tracking-wide text-text-display">Enquetes da liga</h1>
      <Enquete titulo="Liga grátis e 24 horas (desde 02/12/2026)" chave={atual} registro={agora} quem={quem} />
      <Enquete titulo="Pergunta antiga (19/11/2026)" chave={ENQUETE_LIGA_ANTIGA} registro={antiga} quem={quem} />
    </div>
  );
}
