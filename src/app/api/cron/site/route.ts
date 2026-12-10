// Cron do site (pg_cron a cada minuto, job "site-jobs"): tudo que não é partida.
// - Loja: concilia pedidos pendentes com o Mercado Pago (rede de segurança do webhook) e renova
//   a credencial da vitrine (no máximo a cada 6 h).
// - Meta de heróis: renova o /meta (cada faixa a cada 6 h, profissional a cada hora).
// - Ficha do herói: build, confrontos e partidas recentes da STRATZ para /meta/[herói] (até 6 buscas por rodada).
// - Novidades: espelha /novidades no canal do Discord.
// - Fila da party: encerra a live esquecida aberta há mais de 12 horas.
// - Battlepass: confere Pix pendente e cartão com o Mercado Pago (ativa e renova sem o webhook).
// - Bônus do Battlepass: credita os 1.500 Shards de cada período de 30 dias pago (até 20 pagamentos por rodada).
// - Sala de voz: fecha sessão sem sinal, encerra sala vencida e cuida do teto de tráfego.
// - Placar das partidas com a galera: guarda o JSON do OpenDota e pede a análise do replay (até 3 idas).
// - Reprodução das partidas com a galera: guarda a do STRATZ antes que ele apague (uma partida por rodada).
// - Minhas partidas (Battlepass): renova a lista de ranked dos assinantes, completa as partidas e limpa as sem dono.
// - Chat global: apaga as mensagens com mais de 30 dias e as que passam das 5.000 mais novas de cada ambiente.
// Separado do cron de partidas para que pausar aquele job (bots parados) não pause a loja.
// Alguma tarefa falhou → 500, e o aviso no Discord sai pelo estado em cron_task_status.

import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { isCronAuthorized } from "@/lib/cron/auth";
import { finishCronRun, runTask } from "@/lib/cron/tasks";
import { reconcilePendingStoreOrders } from "@/lib/loja/order-payments";
import { refreshOwnerProof } from "@/lib/loja/owner-proof";
import { refreshMeta } from "@/lib/dota/meta/store";
import { refreshHighMmr } from "@/lib/dota/meta/high-mmr-server";
import { refreshHighMmrBuilds } from "@/lib/dota/hero-meta/high-mmr-build-refresh";
import { heroMetaFailure, refreshHeroMeta } from "@/lib/dota/hero-meta/refresh";
import { syncChangelogToDiscord } from "@/lib/changelog/discord-sync";
import { closeStaleLives } from "@/lib/loja/fila/live-auto-server";
import { reconcileBattlepass } from "@/lib/battlepass/reconcile";
import { creditBattlepassBonus } from "@/lib/battlepass/bonus-server";
import { sweepVoiceRooms } from "@/lib/sala/cron";
import { refreshPartyMatchCache } from "@/lib/dota/party-match-cache-server";
import { refreshStratzReplays } from "@/lib/dota/stratz-replay-server";
import { roundFailure } from "@/lib/dota/stratz-replay-plan";
import { refreshMinhasPartidas, rodadaNeutra } from "@/lib/analise/rodada-server";
import { limparChatGlobal } from "@/lib/chat-global/dados";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const waitingForRetry = (value: string) => value === "aguardando";
  // Alguma parte do meta esperando a hora de tentar de novo: a rodada não diz nada sobre a saúde da tarefa.
  const metaWaiting = (parts: Record<string, string>) => Object.values(parts).some(waitingForRetry);
  const outcomes = await Promise.all([
    runTask("loja-conciliacao", () => reconcilePendingStoreOrders()),
    runTask("loja-credencial", () => refreshOwnerProof(), { isNeutral: waitingForRetry }),
    runTask("meta", () => refreshMeta(), { isNeutral: metaWaiting }),
    runTask("meta-7000", () => refreshHighMmr(), { isNeutral: (result) => result === "aguardando" }),
    runTask("meta-7000-build", () => refreshHighMmrBuilds(), { isNeutral: (result) => result === "aguardando" }),
    // Rodada sem chamada nem erro não diz nada; 403 de passagem fica no resultado e tenta de novo depois.
    runTask("meta-herois", () => refreshHeroMeta(), {
      isNeutral: (round) => round.chamadas === 0 && round.erros.length === 0,
      failureOf: heroMetaFailure,
    }),
    runTask("novidades-discord", () => syncChangelogToDiscord(createServiceClient())),
    runTask("fila-da-party", () => closeStaleLives()),
    runTask("battlepass", () => reconcileBattlepass()),
    // Rodada sem crédito vencido não diz nada sobre a saúde da tarefa.
    runTask("battlepass-bonus", () => creditBattlepassBonus(), { isNeutral: (round) => round.pagamentos === 0 }),
    runTask("sala-voz", () => sweepVoiceRooms()),
    // Rodada sem ida ao OpenDota não diz nada sobre a saúde da tarefa.
    runTask("placar-party", () => refreshPartyMatchCache(), { isNeutral: (round) => round.idas === 0 }),
    // Sem a chave ou com o STRATZ fora, a tarefa falha (e avisa); rodada sem ida não diz nada.
    runTask("reproducao-stratz", () => refreshStratzReplays(), {
      isNeutral: (round) => round.idas === 0,
      failureOf: roundFailure,
    }),
    // Com a chave desligada, ou sem nada a fazer, a rodada não diz nada sobre a saúde da tarefa.
    runTask("minhas-partidas", () => refreshMinhasPartidas(), { isNeutral: rodadaNeutra }),
    // Rodada sem nada a apagar não diz nada sobre a saúde da tarefa.
    runTask("chat-global", () => limparChatGlobal(createServiceClient()), {
      isNeutral: (r) => r.antigas + r.excesso + r.bloqueios === 0,
    }),
  ]);
  return finishCronRun(outcomes);
}
