# Revenue Model — FormulaDota

> **Data:** 2026-12-06 (reescrita V2)
> **Status:** V2 vigente — Pedro confirmou em 06/12/2026
> **Autor:** Pedro Paulo
> **Relação com outros docs:** PHILOSOPHY.md pilares 10 e 13. `docs/loja/catalogo.md` (preços da loja). `docs/battlepass/spec.md` (Battle Pass). `docs/limpeza-ofertas-antigas.md` (inventário do V1 desligado).

---

> **Status atual (06/12/2026):** este documento descreve o modelo V2, vigente. **Não há mais PROs no Fórmula Dota — é somente o Pedro.** A receita é **vagas para jogar com o Pedro (PT) + serviços da loja + Battle Pass**. O viewer 3D é **gratuito e aberto para todo mundo** (gancho de aquisição, decisão comercial 05/12/2026) e a Liga é **grátis**. Colaboradores com revenue share são uma possibilidade futura ("talvez um dia, quem sabe", Pedro, 06/12/2026) — não é o modelo atual. O modelo V1 (fichas de R$ 10, split 95%/85% + sponsor fee, PROs G1+) está **desligado/em retirada** e fica no apêndice como **referência histórica**, não como tabela vigente. Mudança de preço = aprovação do Pedro.

## Princípios Inegociáveis

Antes do modelo em si, os princípios filosóficos que o constrangem. Qualquer variação futura do modelo precisa respeitar estes princípios ou requer revisão explícita dos pilares filosóficos.

**Princípio R-1:** Pedro sustentável (PHILOSOPHY Pilar 10 — não cassino competitivo)
O founder não pode ser recompensado de forma que crie incentivo para comprometer a qualidade cultural da plataforma. Pedro ganha por fazer sua função — jogar com alunos e ensinar a doutrina — não por volume de transações.

**Princípio R-2:** Colaboradores recompensados com generosidade (PHILOSOPHY Pilar 13 — multiplicação) — **futuro, não vigente**
Hoje não há colaboradores nem PROs no Fórmula Dota: é somente o Pedro. Este princípio fica guardado para o dia em que houver colaboradores com revenue share: quem carrega a doutrina deve ser recompensado com generosidade, porque se quem carrega a doutrina fica com uma fatia pequena, o incentivo para manter a qualidade de conduta cai. Qualquer modelo futuro de share precisa respeitar isto.

**Princípio R-3:** Plataforma operacionalmente viável
Infraestrutura tem custo real. A receita precisa cobrir Supabase, gateway de pagamento, domínio, bot Steam, emails transacionais. A plataforma não pode ser subsidiada indefinidamente.

**Princípio R-4:** Anti-MLM estrutural (PHILOSOPHY Pilar 13 — anti-padrões proibidos)
Nenhum participante extrai percentual perpétuo de transações que não gerou. Não existe cadeia de comissões por geração que incentive recrutamento acima de qualidade. Este princípio vale também para qualquer modelo futuro de revenue share com colaboradores: o share de um colaborador é pelo trabalho dele, não é perpétuo e não gera cadeia.

**Princípio R-5:** Transparência
Todo dinheiro que entra gera um registro auditável. A plataforma não obscurece como o dinheiro flui. Pedro vê toda a receita (loja e Battle Pass) no painel do admin. O aluno vê apenas as próprias compras — não vê a receita dos outros.

**Princípio R-6:** Público-alvo é a grande massa, TAM finito (atualizado 06/12/2026)
O público do Fórmula Dota **não** são os jogadores acima de 8.500 MMR — muito pelo contrário. Existem mais de 8 milhões de contas calibradas e a gigantesca maioria está abaixo do Divine; o público-alvo é majoritariamente a grande massa, as medalhas mais baixas. Não se perde tempo com feature para medalha alta (esmagadora minoria; no Brasil, acima de 8.500 MMR não deve ter nem 200 players). Estimativa do Pedro: no máximo ~20 mil jogadores de Dota ativos mensais no Brasil — e dentro desses, considerar também quem joga Turbo, eventos e modos alternativos, não necessariamente ranked. Implicações:

- Preço baixo é estratégia, não falta de ambição
- Não construir features esperando viralização de massa nem para a minoria de medalha alta
- A receita por usuário deve ser planejada considerando que o universo total é finito
- O moat é cultural (doutrina + filtro) e não geográfico ou técnico

**Princípio R-7:** Side project saudável — sem pressão de monetização
O FormulaDota v2 é declarado pelo Pedro como **"side project saudável sem pressão de monetização — limite 1-2h/dia"** no contexto MAI/2026. A fonte de renda principal de Pedro está em outra operação (ver memória `reference_mentos_semaforo`). Implicação para o modelo de receita: o produto pode ser paciente, cerimonial, sem urgência financeira. Decisões de roadmap NÃO podem assumir que Pedro precisa que a plataforma gere receita imediata para sobreviver. Isso libera espaço para qualidade sobre velocidade.

---

## Modelo vigente V2

### Participantes

| Participante | Descrição | Papel na receita |
|---|---|---|
| Pedro | Criador, único vendedor e dono da plataforma | Recebe a receita das vendas, menos taxas do gateway e custos de infra |
| Plataforma | Infraestrutura FormulaDota | Custo, não participante de split — não há split: o Pedro é a plataforma |

Não há PROs, não há split, não há sponsor fee. A receita bruta de cada venda vai para o Pedro, descontadas apenas a taxa do gateway de pagamento (tipicamente 1,5–3% no Pix, conforme o provedor) e os custos de infraestrutura (Supabase, domínio, bot Steam, emails). O viewer 3D e a Liga são gratuitos e não geram receita direta — são aquisição e comunidade.

### Fontes de receita

#### Loja — serviços do Pedro (no ar desde 07/11/2026, migration 160)

| Produto | Preço | Onde acontece | Limite |
|---|---|---|---|
| Acompanhamento 30 dias (4 mentorias, até 8 partidas analisadas, WhatsApp direto) | R$ 897 | hora marcada | 3 vagas por mês |
| Mentoria 1:1 (90 min ao vivo, 2 replays revisados antes) | R$ 247 | hora marcada | 8 vagas por mês |
| Partidas na party da live (saldo que não expira) | R$ 15 por partida; a partir de 10, R$ 12 cada (10 por R$ 120) | na live | até 20 por pedido |
| Seu replay ao vivo (hora marcada, na frente da fila de membros) | R$ 39 | na live | — |
| Jogar junto (duo fora da live, voz no Discord) | R$ 49 por partida | fora da live | até 5 por pedido |
| Análise gravada completa (30 min de vídeo) | R$ 97 | gravada | — |
| Boost de MMR | R$ 99 a cada 100 MMR até 5.000; R$ 149 de 5.000 a 6.500 | fora da live | mínimo 100 MMR, teto 6.500 |

Fonte: `docs/loja/catalogo.md`. Preços e vagas moram no banco (migration 160) e em `src/lib/loja/`. O Curso de Tinker (R$ 197) está em backlog — só entra quando o Pedro avisar que está produzido.

#### Battle Pass FORMULADOTA — assinatura do site

| Plano | Preço | Período |
|---|---|---|
| Mensal | R$ 89,90 | 30 dias (cartão que renova ou Pix) |
| Anual | R$ 899 | 365 dias (10 vezes o mensal — 2 meses grátis) |

Bônus: 1.500 Shards por mês pago. Garantia: 7 dias (desistiu em até 7 dias do pagamento que começou a assinatura, o dinheiro volta). Folga do cartão: 3 dias. Pix vence em 24 h. À venda desde 19/11/2026. Preços e bônus moram só em `src/lib/battlepass/config.ts` (spec em `docs/battlepass/spec.md`). Decisão de preço do PPA em 02/12/2026. A análise ao vivo por mês (benefício do Battle Pass) fica fora de venda até ficar pronta, pela flag `battlepass_venda`.

#### Gratuito (aquisição e comunidade — sem receita direta)

| O quê | Preço | Papel |
|---|---|---|
| Viewer 3D (replay 3D) | Grátis, aberto para todo mundo | Gancho de aquisição; monetização pelo Battle Pass ao redor, com CTAs dentro do viewer levando para o pago (decisão comercial 05/12/2026) |
| Liga | Grátis | Comunidade; porta na conduta |

### Exemplo numérico

Não há split — o fluxo de uma venda é: preço cheio → taxa do gateway → Pedro.

**Exemplo: Battle Pass mensal de R$ 89,90**

| Destino | Valor |
|---|---|
| Preço pago pelo assinante | R$ 89,90 |
| Taxa do gateway (Pix, tipicamente 1,5–3%) | ~R$ 1,35–2,70 |
| Líquido para o Pedro (antes dos custos fixos de infra) | ~R$ 87,20–88,55 |

Os custos fixos (Supabase, domínio, bot Steam, emails) saem da receita total do mês, não de cada venda. Não há percentual da plataforma sobre a venda.

---

## Implementação técnica

### Onde mora cada receita

| Receita | Tabelas | Código |
|---|---|---|
| Loja (pedidos) | `store_products`, `store_product_variants`, `store_orders` (migration 158); preços em `160:181-186` | `src/lib/loja/` |
| Fila da party (vagas) | `store_bookings`, `store_live_sessions` (migrations 174–179 e 192) | `src/lib/loja/` |
| Battle Pass (assinaturas) | `subscriptions` (tier `battlepass`, provedor `pix`), `subscription_payments`, `party_participacoes` (migration 190) | `src/lib/battlepass/` |
| Pagamento | Webhook do Mercado Pago (`src/app/api/webhooks/mercadopago/route.ts`) | — |

### Visibilidade na interface

**Pedro — `/admin/battlepass` e `/admin/loja`:**
Receita das assinaturas e da loja, por período. O painel principal do admin (`/admin/dashboard`) ainda mede a receita com o preço antigo (R$ 27,90) e não soma a loja — ver `docs/limpeza-ofertas-antigas.md` §2.3; o número certo está em `/admin/battlepass` e `/admin/loja`.

**Aluno — compras dele:**
O aluno vê apenas as próprias compras e assinaturas. Não vê a receita da plataforma nem as compras de outros.

### O que saiu com o V1

O modelo V1 tinha `revenue_splits` e `pro_sponsor_fee_status` (migration 031) com trigger de cálculo automático por ficha. Com o V1 desligado, essas tabelas e o trigger são legado — não há split para calcular. Aposentar o código e as rotas do Ranked com PRO e das fichas fica para depois do teste da fila (`docs/loja/plano-v3.md:34`; plano em `docs/limpeza-ofertas-antigas.md` Etapa 5). No banco, só desativar, sem apagar.

---

## Política de privacidade financeira

- Pedro vê toda a receita (founder authority + admin role).
- Alunos (usuários comuns) veem apenas as próprias compras e assinaturas.
- Não há split nem participante terceiro — não há o que esconder de ninguém.
- Disputas de cobrança são resolvidas via Discord com o Pedro, com log público da resolução.

---

## Perguntas frequentes antecipadas

**"Por que não há mais PROs?"**
Porque o Pedro decidiu que o Fórmula Dota agora é somente ele. O modelo de PROs com split (V1) foi desligado. Colaboradores com revenue share são uma possibilidade futura ("talvez um dia, quem sabe") — não é o modelo atual.

**"O viewer 3D é grátis mesmo?"**
Sim. Gratuito e aberto para todo mundo, sem login. É o gancho de aquisição: quem assiste ao replay em 3D vê os CTAs para o Battle Pass, a Liga, o Relatório e o Study. A defesa é jurídica (arte da Valve, projeto de fã não comercial) e de mercado (o D2Edge oferece o mesmo viewer de graça) — o fosso é a metodologia, não o renderizador.

**"E se um colaborador entrar um dia?"**
O modelo de share seria desenhado na hora, respeitando R-2 (recompensar com generosidade quem carrega a doutrina) e R-4 (nada perpétuo, nada de cadeia de comissões). Decisão do Pedro, com os termos escritos antes de começar.

**"O preço pode mudar?"**
Sim, mas mudança de preço é decisão do Pedro. Os preços moram no banco (loja) e em `src/lib/battlepass/config.ts` (Battle Pass) — nunca em texto solto no site.

---

## Versionamento do modelo

**V1 (2026-05-23 a 2026-12-05):** Pedro Founder + PROs G1. Fichas de R$ 10, split 95%/85% + sponsor fee one-time. **DESLIGADO.** Ver o apêndice (referência histórica).

**V2 (2026-12-06, vigente):** Somente o Pedro. Receita: loja + Battle Pass. Viewer 3D gratuito (aquisição), Liga grátis. Sem split, sem PROs, sem sponsor fee. Confirmado pelo Pedro em 06/12/2026.

**V3 (futuro, não vigente):** Colaboradores com revenue share — "talvez um dia, quem sabe" (Pedro, 06/12/2026). Quando e se acontecer, respeita R-2 e R-4, com os termos escritos antes de começar. Não é o modelo atual e não há prazo.

---

## Apêndice — V1 como referência histórica

*Esta seção é história, não a tabela vigente. Os percentuais, exemplos e o SQL abaixo descreviam o modelo V1, desligado em 05–06/12/2026. Mantidos para não perder o registro.*

### V1 — estrutura de participantes

| Participante | Descrição | Split padrão |
|---|---|---|
| Plataforma | Infraestrutura FormulaDota | 5% universal |
| Pedro (Founder G0) | Criador e primeiro PRO | 95% das próprias fichas + sponsor fee one-time |
| PRO G1+ | Promovido por Pedro ou Conselho | 85% das próprias fichas (95% após a 1ª) |

### V1 — exemplo numérico

Ficha = R$ 10,00. Pedro vendendo a própria ficha: plataforma R$ 0,50 (5%), Pedro R$ 9,50 (95%). PRO G1 vendendo a primeira ficha: plataforma R$ 0,50, Pedro R$ 1,00 (sponsor fee one-time, 10%), PRO R$ 8,50 (85%). Da segunda ficha em diante: plataforma R$ 0,50, PRO R$ 9,50 (95%).

### V1 — implementação (migration 031)

Tabelas `revenue_splits` (registro por transação de ficha, imutável) e `pro_sponsor_fee_status` (controle do sponsor fee da primeira ficha), com trigger PostgreSQL em cada INSERT em `ficha_ledger` calculando o split automaticamente. Visibilidade: Pedro via `/admin/users/[id]` → aba Revenue; PRO via `/pro` → seção Revenue. Detalhes e SQL completo: ver o histórico do arquivo (git log) e `docs/foundations/PRO_PROMOTION.md` / `MULTIPLICATION_MODEL.md`.

---

*Este documento é o compromisso operacional de Pedro com os participantes do ecossistema. A estrutura filosófica (Princípios R-1 a R-7) é intocável sem revisão dos pilares de PHILOSOPHY.md. Os preços específicos mudam só com decisão do Pedro. Versão 2.0 — 2026-12-06.*
