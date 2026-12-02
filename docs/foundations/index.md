# docs/foundations — Índice (LLM Wiki)

> **Como usar (agentes e humanos):** leia ESTE arquivo primeiro (~1 página), depois abra
> SÓ os docs relevantes pra tarefa. Não varrer a pasta inteira. Toda página nova/renomeada
> entra aqui com 1 linha — página fora do índice é página invisível.
> Última revisão: 2026-11-23.

## Produto e posicionamento

- [PHILOSOPHY.md](PHILOSOPHY.md) — Os 14 pilares filosóficos e a razão de existência do FORMULADOTA.
- [INTERNATIONAL.md](INTERNATIONAL.md): 3 regiões de jogo (BR/LATAM/EU, filas nunca se misturam) e 3 idiomas (pt/en/es). A parte de planos (Plus/Premium, Stripe) foi SUPERADA pelo Battlepass de R$ 120 (`docs/battlepass/spec.md`).
- [POSITIONING.md](POSITIONING.md) — FormulaDota é cultura que usa Dota como terreno; público = jogadores que ainda se importam.
- [PRODUCT_CORE.md](PRODUCT_CORE.md) — Identidade de marca (Mestre + Guardião), voz, hierarquia de feedback de eventos (HONOR e SKILL).

## Comunicação (voz e tela)

- [../comunicacao/spec.md](../comunicacao/spec.md): fase 1 da comunicação dentro do FORMULADOTA (23/11/2026). Sala de voz com tela pelo Cloudflare Realtime, para a mentoria e a party da live, atrás da flag `sala_voz`; controles do ECA Digital, teto de custo e fases 2 e 3 só no papel.

## Sistemas de jogo e progressão

- [HONOR_SYSTEM.md](HONOR_SYSTEM.md) — Ladder 0–30 fundido com XP; 5 medalhas (Aprendiz→Místico) + estado Novato.
- [CALIBRATION.md](CALIBRATION.md) — 3 estágios (Visitante 0–5 / Aprendiz 6+ / Ranqueado); conhecimento sobe 0→6, conduta 6→30.
- [PROGRESSION_PUBLIC.md](PROGRESSION_PUBLIC.md) — Versão pública do ladder 0–30; lida no onboarding como guia do usuário.
- [../conduta/spec.md](../conduta/spec.md): conduta da liga grátis (02/12/2026): denúncia, evidência automática, punição em degraus com tolerância, baixa prioridade, balanceamento pelas 126 divisões e aviso de fila quase cheia, atrás da chave `conduta_liga`.
- [MATCH_CREATION.md](MATCH_CREATION.md) — Lobbies in-house automatizados via bot Steam (futuro); faixas Livre (nível 6+) e Elite (Imortal Valve).
- [LIGA_IMORTAL.md](LIGA_IMORTAL.md) — Ligas paralelas pra doutrinados Místicos; gate Místico nv30 sustentado; não implementar antes de 10+ Místicos.
- [MULTIPLICATION_MODEL.md](MULTIPLICATION_MODEL.md) — Árvore geracional G0 (Pedro) → G1 → G2+ com critérios rigorosos de promoção.
- [PRO_PROMOTION.md](PRO_PROMOTION.md) — Promoção a PRO: critérios quantitativos (Místico + Imortal Valve) + entrevista cultural.

## Receita

- [REVENUE_MODEL.md](REVENUE_MODEL.md): **SUPERADO**. Split 85/10/5 das fichas de PRO, com o Ranked com PRO desligado. Receita de hoje: loja (`docs/loja/plano-v3.md`) e Battlepass (`docs/battlepass/spec.md`).
- [PRICING_MODEL.md](PRICING_MODEL.md) — **DEPRECADO** — pricing descentralizado abandonado; ficha = R$ 10 fixo desde 2026-06-02 (migration 041).
- [COMPENDIUM.md](COMPENDIUM.md): **SUPERADO**. Os planos Aegis/Godlike deram lugar ao Battlepass de R$ 120, e o `/compendium` leva para a `/planos`. O destino da trilha e dos cosméticos está em `docs/limpeza-ofertas-antigas.md`.
- [RANKING_SYSTEM.md](RANKING_SYSTEM.md) — Fundação de nivelamento (2026-07-01): 4 eixos (Valve legado · rank FormulaDota sazonal reusando as 8 medalhas · Nível 1→30 lealdade · Honra conduta+Mural). Reset+calibração por temporada (2 meses, S1 = 01/ago), Místico = Imortal (in-house OU Valve).

## Metodologia (conteúdo da doutrina)

- [METHODOLOGY.md](METHODOLOGY.md) — Teoria da Fórmula do Dota de Corrida: Dota é jogo de corrida patrimonial, não de kills.
- [METODOLOGIA_FUNDAMENTOS.md](METODOLOGIA_FUNDAMENTOS.md) — Fundamentos táticos operacionais (L1–L4+): meta obrigatório, especialista = 1000 partidas.

## Design e UX (ordem de leitura pra trabalho visual)

- [DOTA2_CLIENT_REFERENCE.md](DOTA2_CLIENT_REFERENCE.md) — Catálogo das 9 imagens do cliente Dota 2 real; LEI sobre estrutura/layout/densidade. *Rev. 2026-06-11.*
- [DESIGN_LANGUAGE.md](DESIGN_LANGUAGE.md) — Regras de uso de cor/tipo/radius/espacamento; valores canônicos em `src/styles/tokens/`. *Rev. 2026-06-11.*
- [VISUAL_PHILOSOPHY.md](VISUAL_PHILOSOPHY.md) — Princípios AAA (atmosfericidade, layering, 60-30-10); régua "Isso existe no cliente Dota 2?". *Rev. 2026-06-11.*
- [UX_PRINCIPLES.md](UX_PRINCIPLES.md) — Os mandamentos de UX AAA (onboarding cinematográfico, feedback imediato, som acoplado).
- [MOTION_SYSTEM.md](MOTION_SYSTEM.md) — Hierarquia de durações e easings; coreografia; respeita reduced-motion.
- [SOUND_SYSTEM.md](SOUND_SYSTEM.md) — 8 categorias de SFX, volumes por camada, acoplamento visual+som obrigatório.
