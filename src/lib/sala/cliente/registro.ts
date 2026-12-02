// A sala em que a pessoa está, fora das páginas: a conexão, a voz e o batimento continuam quando ela
// navega pelo site (navegação no cliente), e o painel de voz do invólucro lê daqui. A sala fica anotada
// no sessionStorage desta aba: recarregar a página volta para ela sozinho.

import type { RoomKind } from "../tipos";
import type { Fase } from "./retrato";

export interface SalaMeta {
  roomId: string;
  titulo: string;
  tipo: RoomKind;
  /** O nome do canal no endereço (/sala/party-1, migration 207); sem ele, o código, que leva ao nome. */
  endereco?: string;
  /** A sala em que a pessoa estava antes desta: no Ausente, o painel mostra "Voltar para" ela (R25). */
  veioDe?: Omit<SalaMeta, "veioDe">;
}

/** O endereço da página da sala, pelo nome do canal quando ele é conhecido. */
export function enderecoDaSala(meta: SalaMeta): string {
  return `/sala/${meta.endereco ?? meta.roomId}`;
}

/** A pessoa está na página desta sala, aberta pelo nome ou pelo código. */
export function naPaginaDaSala(pathname: string, meta: SalaMeta): boolean {
  return pathname === `/sala/${meta.roomId}` || (!!meta.endereco && pathname === `/sala/${meta.endereco}`);
}

export interface SessaoDoRegistro {
  entrar(): Promise<void>;
  /** Sai da sala; a promessa termina quando o servidor confirmou a saída. */
  sair(): Promise<void> | void;
  sairNoFechamento(): void;
  getSnapshot(): { fase: Fase; motivo: string | null };
  subscribe(listener: () => void): () => void;
}

export type Armazem = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface Ativa<S> {
  meta: SalaMeta;
  sessao: S;
}

export const CHAVE_SALA = "formuladota:sala";
const CHAVE = CHAVE_SALA;
// O aviso de saída da página anterior (sendBeacon) chega ao servidor antes de a sala reabrir.
const ESPERA_AO_RECARREGAR_MS = 1500;
// Na troca de sala, a entrada na nova espera a saída da anterior chegar ao servidor (senão a pessoa
// aparecia nas duas na árvore de todo mundo), até este tanto com a rede lenta.
const ESPERA_SAIDA_MS = 1500;

function metaValida(v: unknown): v is SalaMeta {
  if (!v || typeof v !== "object") return false;
  const m = v as Record<string, unknown>;
  const tipoOk = m.tipo === "palco" || m.tipo === "mentoria" || m.tipo === "party";
  return typeof m.roomId === "string" && typeof m.titulo === "string" && tipoOk && (m.endereco === undefined || typeof m.endereco === "string");
}

/** A sala sem a origem dela: a anotação de onde a pessoa veio não encadeia. */
function semOrigem(m: SalaMeta): Omit<SalaMeta, "veioDe"> {
  return { roomId: m.roomId, titulo: m.titulo, tipo: m.tipo, ...(m.endereco ? { endereco: m.endereco } : {}) };
}

export function criarRegistro<S extends SessaoDoRegistro>(deps: {
  armazem: () => Armazem | null;
  nova: (roomId: string) => S;
  esperar?: (ms: number) => Promise<void>;
}) {
  let ativa: Ativa<S> | null = null;
  let candidata: { roomId: string; sessao: S } | null = null;
  let soltarVigia: (() => void) | null = null;
  let retomou = false;
  const ouvintes = new Set<() => void>();
  const avisar = () => ouvintes.forEach((l) => l());
  const esperar = deps.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  function anotar(meta: SalaMeta | null): void {
    try {
      const a = deps.armazem();
      if (meta) a?.setItem(CHAVE, JSON.stringify(meta));
      else a?.removeItem(CHAVE);
    } catch {
      // Sem armazém (aba anônima ou bloqueada): a sala só não volta sozinha ao recarregar.
    }
  }

  function anotada(): SalaMeta | null {
    try {
      const raw = deps.armazem()?.getItem(CHAVE);
      const v: unknown = raw ? JSON.parse(raw) : null;
      if (!metaValida(v)) return null;
      // Origem estragada não impede a volta: a sala volta sem o "Voltar para".
      return metaValida(v.veioDe) ? { ...semOrigem(v), veioDe: semOrigem(v.veioDe) } : semOrigem(v);
    } catch {
      return null;
    }
  }

  /** Saiu pelo botão: some do painel. Tirado da sala (expulso, sala encerrada): fica com o motivo até dispensar. */
  function vigiar(sessao: S): void {
    soltarVigia?.();
    soltarVigia = sessao.subscribe(() => {
      const { fase, motivo } = sessao.getSnapshot();
      if (fase === "saiu" || fase === "erro") anotar(null);
      if (fase === "saiu" && motivo === "saiu" && ativa?.sessao === sessao) {
        soltarVigia?.();
        soltarVigia = null;
        ativa = null;
      }
      avisar();
    });
  }

  function daPagina(roomId: string): S {
    if (ativa?.meta.roomId === roomId) return ativa.sessao;
    if (candidata?.roomId === roomId) return candidata.sessao;
    candidata = { roomId, sessao: deps.nova(roomId) };
    return candidata.sessao;
  }

  async function entrar(sessao: S, nova: SalaMeta): Promise<void> {
    const anterior = ativa?.sessao !== sessao ? ativa : null;
    // De onde a pessoa veio: a sala anterior; entrar de novo na mesma (depois de uma queda) mantém a origem.
    const veioDe = anterior ? semOrigem(anterior.meta) : (nova.veioDe ?? ativa?.meta.veioDe);
    const meta: SalaMeta = veioDe ? { ...semOrigem(nova), veioDe } : semOrigem(nova);
    soltarVigia?.();
    soltarVigia = null;
    ativa = { meta, sessao };
    if (candidata?.sessao === sessao) candidata = null;
    anotar(meta);
    const saida = anterior?.sessao.sair();
    vigiar(sessao);
    avisar();
    if (saida) await Promise.race([saida, esperar(ESPERA_SAIDA_MS)]);
    await sessao.entrar();
  }

  async function retomar(): Promise<void> {
    if (retomou) return;
    retomou = true;
    const meta = anotada();
    if (!meta) return;
    const sessao = daPagina(meta.roomId);
    if (sessao.getSnapshot().fase !== "inicial") return;
    ativa = { meta, sessao };
    avisar();
    await esperar(ESPERA_AO_RECARREGAR_MS);
    if (ativa?.sessao === sessao && sessao.getSnapshot().fase === "inicial") await entrar(sessao, meta);
  }

  function dispensar(): void {
    if (!ativa) return;
    const { fase } = ativa.sessao.getSnapshot();
    if (fase === "na_sala" || fase === "entrando") return;
    soltarVigia?.();
    soltarVigia = null;
    ativa = null;
    avisar();
  }

  return {
    atual: (): Ativa<S> | null => ativa,
    assinar: (l: () => void): (() => void) => {
      ouvintes.add(l);
      return () => ouvintes.delete(l);
    },
    daPagina,
    entrar,
    retomar,
    dispensar,
    fecharAba: (): void => ativa?.sessao.sairNoFechamento(),
  };
}
