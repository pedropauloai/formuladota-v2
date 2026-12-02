// Canal Ausente (R25, pedido do PPA em 02/12/2026), o canal AFK do Discord: quem fica 30 minutos sem a própria voz
// captada pelo microfone vai sozinho para o Ausente. Regra pura: a sessão da sala lê aqui a cada medida de quem fala
// (o mesmo nível de voz do anel verde, a cada 300 ms), e o movimento passa pelo servidor (voice_room_go_afk).

import { canaisDeTeste } from "./flag-chave";
import { canPublishVoice, effectiveRole } from "./papeis";
import type { MemberRole, RoomKind, VoiceMode } from "./tipos";

/** 30 minutos sem a voz da pessoa captada. */
export const AUSENTE_MS = 30 * 60_000;
/** O aviso aparece um minuto antes. */
export const AVISO_AUSENTE_MS = 60_000;
/** Menor tempo curto aceito no e2e: abaixo disso o aviso some antes de a tela mostrar. */
const TESTE_MIN_MS = 6_000;

export interface SalaDaAusencia {
  tipo: RoomKind;
  modo: VoiceMode;
  /** Canal da árvore (tem lugar na lista); a mentoria e a party não têm. */
  canal: boolean;
  /** O próprio Ausente. */
  ausente: boolean;
}

/** Vale nos canais de voz da árvore para quem tem voz ali: todos na voz livre; no palco, o dono e quem ele chamou.
 *  A plateia do palco não tem microfone e assiste à live calada. Mentoria e party ficam de fora: são sessões
 *  combinadas (o horário pago e a party da live), e tirar alguém delas cortaria o que a pessoa pagou. */
export function contaAusencia(sala: SalaDaAusencia | null, papel: MemberRole | null): boolean {
  if (!sala || !papel || sala.tipo !== "palco" || !sala.canal || sala.ausente) return false;
  return canPublishVoice(effectiveRole(papel, sala.tipo, sala.modo));
}

export type Ausencia = { fase: "fora" } | { fase: "contando" } | { fase: "aviso"; restaMs: number } | { fase: "mover" };

export interface Leitura {
  agora: number;
  /** A regra vale para esta pessoa nesta sala (contaAusencia). */
  conta: boolean;
  /** A voz da própria pessoa está sendo captada agora (o anel verde dela aceso). */
  falando: boolean;
  /** Mudo não capta: conta como calado, como no Discord. */
  mutado: boolean;
  /** Quem compartilha a tela não sai: a tela no ar segura a contagem. */
  compartilhando: boolean;
}

export class RelogioDeAusencia {
  private desde: number;

  constructor(
    agora: number,
    private readonly limiteMs = AUSENTE_MS,
    private readonly avisoMs = AVISO_AUSENTE_MS
  ) {
    this.desde = agora;
  }

  /** Recomeça a contagem (o pedido de ir ao Ausente falhou ou não levou a pessoa). */
  zerar(agora: number): void {
    this.desde = agora;
  }

  ler(l: Leitura): Ausencia {
    if (!l.conta || (l.falando && !l.mutado) || l.compartilhando) {
      this.desde = l.agora;
      return l.conta ? { fase: "contando" } : { fase: "fora" };
    }
    const calado = l.agora - this.desde;
    if (calado >= this.limiteMs) return { fase: "mover" };
    if (calado >= this.limiteMs - this.avisoMs) return { fase: "aviso", restaMs: this.limiteMs - calado };
    return { fase: "contando" };
  }
}

/** 30 minutos em produção; só o servidor local do e2e (o que lê a linha de teste da flag) aceita um tempo curto por
 *  SALA_AUSENTE_MS. O aviso vem um minuto antes, ou no último terço do tempo curto. */
export function tempoDeAusencia(env: { NODE_ENV?: string; SALA_FLAG_KEY?: string; SALA_AUSENTE_MS?: string }): { ausenteMs: number; avisoMs: number } {
  const curto = Number(env.SALA_AUSENTE_MS);
  const ausenteMs = canaisDeTeste(env) && Number.isInteger(curto) && curto >= TESTE_MIN_MS && curto <= AUSENTE_MS ? curto : AUSENTE_MS;
  return { ausenteMs, avisoMs: Math.min(AVISO_AUSENTE_MS, Math.floor(ausenteMs / 3)) };
}
