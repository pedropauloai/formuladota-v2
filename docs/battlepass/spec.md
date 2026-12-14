# Battlepass FORMULADOTA

> Os comandos legados de checkout do Battle Pass citados abaixo são históricos. Use pnpm battlepass:checkout:local para o teste sem credenciais e consulte o [roteiro de homologação](homologacao-checkout.md).

**Decisões do PPA em 02/12/2026, à tarde (a oferta de hoje):**

- **Preço:** R$ 89,90 por mês ou R$ 899 por ano ("pode ser 89.90"). O anual custa 10 vezes o mensal, o formato "2 meses grátis". Os dois preços moram só em `src/lib/battlepass/config.ts` (`priceCents` e `annualCents`): a tela, a cobrança e os avisos leem de lá, e `plano.test.ts` falha se o anual deixar de ser 10 vezes o mensal (os "2 meses grátis" da tela deixariam de ser verdade).
- **Plano anual:** Pix de 1 ano à vista, ou cartão que renova sozinho a cada 12 meses. Seção "Plano anual".
- **Bônus de 1.500 Shards por mês** para quem assina, o valor de uma partida na party do PPA ou de um cosmético da coleção. Seção "Bônus de Shards".
- **Uma análise de partida por mês, ao vivo na live do PPA, a pedido do assinante.** Não é sorteio: todo assinante tem direito a uma por mês. Seção "Análise ao vivo".
- **Nome do relatório:** "Relatório FORMULADOTA" (antes "Relatório do PPA"), com a linha "As regras do método do PPA aplicadas à sua partida." embaixo do título. O PPA aparece onde ele está de verdade: na análise ao vivo e na partida com ele. Detalhe em `docs/battlepass/analise.md`.
- A venda continua desligada pela chave `battlepass_venda` até a análise das partidas ficar pronta.

**Decisão do PPA em 02/12/2026, de manhã:** o Battlepass passa a custar R$ 49,90 por mês e a vender a análise das partidas: as ranked do assinante e as partidas da liga, com o placar completo e o relatório do PPA. A primeira versão do relatório sai por regras com a metodologia dele, sem chamada de IA (recomendação do agente em 02/12, depois de o PPA perguntar se dava para fazer sem IA). Também vêm o selo, a garantia de 7 dias e, quando chegarem, as salas próprias e a liga só de assinantes. A liga em si é grátis, com a porta na conduta. Nas palavras dele: "Vamos fazer a liga grátis com a porta na conduta... E vamos fazer essa assinatura... Só que eu não quero que seja R$29,90. R$29,90 é muito barato. Pode ser R$49,90, tá? E aí vai ter essa análise das rankeds e tudo mais, e também dos próprios jogos dos lobbies, e futuramente uma modalidade para uma liga premium, só de assinantes." A venda tem chave própria, `battlepass_venda` (migration 226), que liga quando a análise estiver pronta; a `salas_manuais` cuida só das salas. As seções abaixo descrevem as ofertas de 19/11 e 30/11 e ficam como histórico.

**Decisão do PPA em 30/11/2026:** o Battlepass fica só com as salas do site e só se vende com elas no ar; a party com o PPA passa a se vender por partida na `/party`, com saldo (R$ 15, ou 10 por R$ 120). Nas palavras dele: "O Battle Pass, né, eu acho que pode ser somente para os lobbies quando ele existir agora. Então, R$120 por mês de mensalidade é o mesmo que 10 partidas, né? Então não faz muito sentido realmente a mensalidade para poder jogar comigo na PT." As seções "Revezamento da fila da party", "A conta da meta" e "Teste de 30 dias" descrevem a oferta de 19/11 e ficam como histórico.

Mensalidade de R$ 120 do site. Frente aberta em 19/11/2026. Manda sobre `src/lib/plans.ts`, `src/lib/subscriptions/tiers.ts` e `docs/foundations/COMPENDIUM.md` quando divergir.

## Plano anual (02/12/2026)

| Forma | Como funciona |
|---|---|
| Pix à vista | um Pix do preço do ano (API de Payments) libera 365 dias e soma ao fim do período que ainda vale, como o Pix mensal; não renova sozinho |
| Cartão | assinatura do Mercado Pago (`preapproval`) com `auto_recurring.frequency = 12` e `frequency_type = "months"`: cobra o ano e renova sozinha a cada 12 meses |

- **A API aceita a cobrança anual** (confirmado em 02/12/2026): a página oficial de Assinaturas lista a frequência "de semanal a anual" e "semestral ou anual", a documentação da API mostra `frequency` com `frequency_type` em meses, e o sandbox criou a assinatura de R$ 899 com `frequency: 12, frequency_type: "months"`, devolveu o link do checkout e leu de volta os mesmos valores (o `pnpm battlepass:anual` repete essa prova a cada execução). A primeira cobrança anual de verdade só se prova com a primeira assinatura real, como a mensal.
- **Na tela:** quem compra escolhe entre "Mensal" e "Anual" no painel da `/planos`. O anual mostra o preço do ano, o valor por mês (arredondado para cima, nunca menos do que se paga) e os meses grátis, calculados da configuração; no cartão anual, a linha "Renova sozinho a cada 12 meses. Você cancela quando quiser." Visitante que escolhe o anual volta do login com `?plano=anual` e encontra o anual escolhido.
- **Garantia de 7 dias igual:** nos 7 dias depois do pagamento que começou a assinatura (cada assinatura nova tem a sua; seção "Garantia a cada assinatura nova"), o pedido devolve o valor inteiro pago (R$ 899 no anual), encerra o acesso e para a renovação.
- **Avisos no Discord:** a venda diz "Battlepass anual no cartão (R$ 899,00 por ano)" ou "1 ano de Battlepass no Pix", e o reembolso diz "(plano anual)" ou "(plano mensal)".
- **Quem já assina no cartão mensal e quer o anual** cancela a renovação e assina o anual quando o mês pago acabar (não há troca de plano no meio do período).
- **O que se adapta:** o estado do assinante (`plano` na view, data com o ano no anual), o Pix pendente (mostra o preço e o período do plano dele), a espera do cartão (o Pix de quem desiste é do mesmo plano), o histórico de pagamentos ("Pix · Anual"), o painel `/admin/battlepass` (plano de cada um, quantos no anual, próximo bônus) e a conciliação (o período de sobra do cartão é o do plano).

## Bônus de Shards (02/12/2026)

Quem tem o Battlepass recebe **1.500 Shards a cada período de 30 dias coberto por pagamento**: o mensal dá 1 crédito; o anual, 12, um a cada 30 dias (nunca os 18.000 de uma vez).

- **O primeiro período de cada assinatura nova só credita quando a garantia de 7 dias dela acaba, no 8º dia.** Assim ninguém assina, troca os Shards por partida e pede o dinheiro de volta. A regra exata: o pagamento coberto pela garantia da assinatura dele (pago até 7 dias depois do pagamento que a começou) não credita antes de ela acabar. Renovação e períodos seguintes creditam no começo do período.
- **Pagamento que não está pago não credita:** devolução pedida na garantia, devolvido no Mercado Pago ou em revisão. Os créditos que ainda não caíram param; os que já caíram ficam (o 1º crédito só cai depois da garantia, então a devolução pela garantia nunca encontra Shards dados).
- **Calendário:** o crédito k (1 a 12) vence em `começo do período + (k − 1) × 30 dias`, ou no fim da garantia, se for depois. Regra pura em `src/lib/battlepass/bonus.ts`, a mesma do banco (`battlepass_bonus_vencimento`).
- **Quem credita é o cron do site** (tarefa `battlepass-bonus`, a cada minuto): `battlepass_bonus_rodada` acha os pagamentos pagos com crédito vencido e ainda fora do extrato, até 20 por rodada, e credita cada um pela `conceder_progresso`, origem `battlepass`, chave `<pagamento>:<parcela>`. Rodar de novo nunca dá o mesmo crédito duas vezes.
- **O valor mora na configuração** (`BATTLEPASS.bonusShards`): o cron passa o número para o banco, e a tela mostra o mesmo número. `plano.test.ts` falha se o bônus ficar abaixo do preço de uma partida, que é o que a tela promete ("Troque por uma partida no time do PPA").
- **No extrato** (`/progresso`), a linha aparece como "Bônus do Battlepass · Plano anual, 3 de 12".

## Análise ao vivo (02/12/2026)

Todo assinante tem direito a **uma análise de partida por mês, ao vivo na live do PPA, a pedido dele**. Não é sorteio. Na `/planos` entra como item da lista "O que vem no Battlepass". O pedido nasce em Minhas partidas e vai para a fila do PPA (PR 287, migration 280; regras em `docs/battlepass/analise.md`, seção "Análise na live"): uma por janela de 30 dias do período pago (12 no anual, a mesma conta do bônus de Shards), nenhum pedido novo com um na fila, e a recusa devolve o direito. O pedido abre no 8º dia de cada assinatura nova, como o bônus (seção "Garantia a cada assinatura nova"). Os termos da compra (`src/lib/legal/termos.ts`, seção "Battlepass") dizem o mesmo.

## Garantia a cada assinatura nova (02/12/2026)

**Pedido do PPA em 02/12/2026:** a garantia fica no mínimo da lei do consumidor (o direito de arrependimento do art. 49 do Código de Defesa do Consumidor: 7 dias a cada contratação), sem abrir brecha de abuso. Até então ela valia uma vez por pessoa.

- **Assinatura nova (a contratação)** é o pagamento feito quando a pessoa não tinha o Battlepass pago valendo: a primeira vez, ou a volta depois de vencer, de cancelar (com o período pago já acabado) ou do reembolso pela garantia.
- **Não abrem garantia nova:** a renovação do cartão (a cobrança seguinte da mesma assinatura, mesmo quando o Mercado Pago cobra de novo depois do fim do período) e o Pix pago com o Battlepass valendo (o que soma 30 dias ao fim). O cartão assinado com um Pix ainda valendo também continua a mesma assinatura.
- **A garantia:** até 7 dias depois do pagamento que começou a assinatura atual, o pedido devolve tudo o que foi pago nesse prazo, encerra o acesso na hora e para a renovação.
- **Contra o abuso:** o bônus de Shards e a análise na live começam no 8º dia de cada assinatura nova, quando a garantia acaba. Antes disso, o botão da análise aparece e diz em uma linha quando o pedido abre, e o banco recusa do mesmo jeito (resultado `carencia`, com a data em `libera_em`).
- **O fim do Battlepass pago** é o fim do período do pagamento, ou a hora do pedido de reembolso pela garantia. O reembolso feito direto no Mercado Pago, sem o pedido pela página, não encerra o acesso nem conta como fim. A folga de 3 dias do cartão também não conta: o pagamento feito nela, fora da mesma assinatura do cartão, já é assinatura nova (a leitura mais favorável a quem compra). Battlepass sem pagamento (criado à mão, como cortesia) não tem garantia nem carência.
- **Onde mora a regra:** `src/lib/battlepass/contract.ts` (regra pura, com `contract.test.ts`) e a função do banco `battlepass_contratacao` (migration 310), as duas iguais. A garantia (`refundablePayments` e `battlepass_pedir_reembolso`), o vencimento do bônus (`bonusSchedule` e `battlepass_bonus_vencimento`) e a carência da análise (`benefitsStartAt` e `analise_live_pedir`) partem dela.
- **Termos da compra** (`src/lib/legal/termos.ts`, seção "Battlepass"): a garantia vale a cada nova assinatura, e não nas renovações; o bônus e a análise ao vivo começam no 8º dia de cada assinatura nova.

## Decisões técnicas do plano anual e do bônus (02/12/2026)

Cada uma com o porquê em uma linha.

1. **`plano` na assinatura e no pagamento** (`mensal` ou `anual`, padrão `mensal`): a assinatura guarda a frequência do cartão (ou o plano do último Pix), e o pagamento guarda o período que cobre, que é o que o bônus e a garantia leem.
2. **O Pix anual é o mesmo Pix de hoje com outro período**: a `battlepass_pix_confirmar` soma 365 dias quando o pagamento é anual; nenhum caminho novo de cobrança.
3. **O cartão anual é a mesma assinatura com `frequency: 12`**: o webhook, a volta do checkout e o cron seguem iguais; sem a data do Mercado Pago, o período é o do plano, e com a data atrasada nunca fica abaixo de 28 dias (mensal) ou 365 (anual), para uma data ainda não atualizada não encurtar o acesso pago.
4. **Pix pendente de outro plano não é cancelado**: se a pessoa pede o Pix anual com um mensal pendente, o novo vira o da página e o antigo continua valendo se for pago (o webhook e o cron aplicam); fora de venda, só o pendente do mesmo plano é devolvido.
5. **O bônus credita um minuto depois do vencimento**: o pedido de reembolso que começou antes do fim da garantia nunca cruza com o crédito (os dois travam o mesmo pagamento).
6. **O bônus vive no banco, não no código que chama**: a rodada inteira é uma função do banco, idempotente pela chave do extrato, então o cron, o e2e e qualquer nova tentativa dão o mesmo resultado.
7. **O bônus não dá XP** (o mesmo motivo do pacote de Shards, decisão 4 de `docs/loja/shards.md`): XP mede o quanto a pessoa joga; pagar a assinatura não é jogar, e o XP do bônus abriria o laço "assina, sobe de nível, ganha a recompensa do nível em Shards".
8. **A origem nova do extrato é acrescentada à lista que está no banco**: a migration lê a regra de origens de produção e só acrescenta `battlepass`, para não apagar origem que outra frente tenha criado. Quem refizer essa regra depois precisa manter `battlepass`.
9. **Chave de teste para o e2e** (`BATTLEPASS_FLAG_KEY`, só no servidor local, só nomes `battlepass_venda_*`): o teste liga a venda numa linha própria, e a `battlepass_venda` de produção nunca é tocada; o mesmo precedente da loja de Shards.

## Quando o PPA mudar o preço

- Trocar `priceCents` e `annualCents` em `src/lib/battlepass/config.ts`. A tela, o Pix, a assinatura nova no cartão e a descrição da página leem de lá; `pnpm test` confere que o anual continua 10 vezes o mensal.
- Assinatura de cartão que já existe continua com o valor de quando foi criada: o Mercado Pago guarda o valor em cada assinatura. Para cobrar o preço novo de quem já assina, cada assinatura precisa de um `PUT /preapproval/{id}` com o valor novo (e o aviso ao assinante antes); isso não é feito sozinho.
- O Pix sempre cobra o preço do momento em que é gerado. Os avisos de venda e renovação mostram o valor da cobrança aprovada, não o preço atual do catálogo.

## A oferta (decidida pelo Pedro em 19/11/2026)

Pedido dele, com as palavras dele: "quero muito trabalhar um sistema de mensalidade na plataforma no valor de 120 reais. essa mensalidade da beneficios para jogar em pt comigo e tambem participar dos lobbys".

Respostas dele às opções que o agente levou (uma pergunta só, com recomendação):

| Ponto | Decisão do Pedro | Frase dele |
|---|---|---|
| Party | o assinante joga sempre que quiser, respeitando a fila; com mais gente querendo jogar, a ordem é o revezamento pela hora da última participação | "o assinante vai poder jogar sempre que quiser. é uma vantagem mt forte pra garantir a mensalidade e recorrencia. porém ele precisa respeitar a fila e se tiver mais jogadores querendo jogar precisa ir revesando pela hora da ultima participação" |
| Registro da partida | o Pedro registra o ID da partida (OpenDota) no site, e o site grava a data e a hora de quem jogou, pela Steam vinculada | "precisamos de um sistema aonde eu registre o ID da partida pelo opendota no site e registra a data e hora dos jogadores" |
| Lobbies | as salas do site, no sistema de buscar partida; voltam quando a enquete de 50 interessados for respondida (o bot da Steam volta no Railway por US$ 5 por mês) | "é as salas do site no sistema de buscar partida. vou pagar os 5 dolares em breve, mas essas salas só irão voltar quando o questionario/enquete de 50 interessados for respondido" |
| Planos de hoje | plano único: a `/planos` fica com o Gratuito e o Battlepass; Godlike (R$ 27,90) e Beyond Godlike (R$ 97,90) saem | escolheu "Plano único (Recomendado)" |
| Nome | Battlepass FORMULADOTA | "Battlepass FORMULADOTA" |
| Idiomas | só o público em português por agora | "nao me importo com os outros idiomas agora. estou trabalhando somente para o publico em portugues" |
| Preço | R$ 120 por mês | decisão dele, anterior à pergunta |

Conflito registrado, sem reabrir: a memória do projeto (`project_freemium_lowticket`) punha o topo em R$ 97,90 e a cultura (sala, grupo, doutrina) de graça. O preço de R$ 120 é decisão nova do Pedro. Entrar em sala grátis continua grátis: o Battlepass não fecha nada que hoje é livre.

## O que o assinante leva

Desde 30/11/2026, sem a party: ela se vende por partida na `/party` (migration 203), e o banco não deixa o assinante entrar na fila pelo Battlepass.

1. **Salas do site**: criar sala, com a senha que a pessoa escolher, e o lobby elite (que continua pedindo Imortal da Valve e Místico nível 30 e ainda não tem tela). Hoje as salas estão pausadas pela flag `fila_competitiva`; voltam quando a enquete chegar a 50 interessados. Com elas pausadas, o Battlepass não se vende: a `/planos` mostra a quem não assina o estado fora de venda, com a chamada para jogar com o PPA na `/party`, e quem assina continua com o painel (até quando vale, cancelar, garantia).
2. **Selo Battlepass** ao lado do nome no perfil. A moldura na coleção fica para a próxima entrega.
3. **Garantia de 7 dias**: desistiu em até 7 dias do pagamento que começou a assinatura, o dinheiro volta inteiro. Vale a cada assinatura nova, e não nas renovações.

Sem promessa de resultado (MMR, vitória): o que se vende é a sala no site, não o resultado da partida.

## Revezamento da fila da party

Regra única para todos, quem pagou a vaga avulsa (R$ 25) e quem tem o Battlepass:

- A ordem da fila é a hora da **última vez na party do PPA**: quem jogou há mais tempo joga primeiro, e quem nunca jogou vai na frente de todos. Empate: quem entrou antes na fila.
- "Não apareceu" conta como vez gasta: a pessoa vai para o fim do revezamento, como se tivesse jogado naquela hora.
- A party continua com até 4 lugares por partida, e o painel do Pedro continua chamando o próximo da fila.
- O assinante não ocupa lugar na lotação que limita a venda da vaga avulsa: a lotação existe para ninguém pagar por partida que não cabe na live, e o assinante não paga por partida.

A última vez na party vem de duas fontes, e vale a mais recente:

1. **Partida registrada pelo Pedro.** No painel da fila, "Partida terminou" pede o ID da partida (o painel sugere a última partida do PPA na OpenDota). O site busca a partida na OpenDota, confere quem do time do PPA tem a Steam vinculada e grava a participação de cada um com a data e a hora em que a partida terminou (`party_participacoes`). Quem estava na party e não aparece na partida (perfil do Dota privado, por exemplo) também fica registrado, com a marca "não conferido".
2. **"Não apareceu"** no painel, que grava a hora da chamada perdida.

Decisões técnicas do agente (19/11/2026), cada uma com o porquê:

- **A regra vale para todos**, e não só entre assinantes: o Pedro descreveu o revezamento pela última participação de quem quer jogar; para quem nunca jogou, a ordem é a mesma de hoje (hora do pagamento), e nenhuma venda real existia antes da mudança.
- **Participação de quem joga com o PPA fora da fila também conta**: se a Steam vinculada aparece no time do PPA numa partida registrada, a pessoa jogou com ele, e o revezamento é sobre isso.
- **A OpenDota confirma, mas não decide sozinha**: perfil privado do Dota esconde o jogador na partida, então quem o Pedro chamou para a party fica registrado mesmo sem a confirmação.

A integração com a fila (entrada sem pedido, ordem e registro da partida) mexe nos arquivos da sessão "Fila da party ao vivo" e foi combinada com ela antes de entrar.

## Cobrança

| Forma | Como funciona | Por quê (decisão técnica do agente) |
|---|---|---|
| Cartão, renovação automática | assinatura do Mercado Pago (API de assinaturas, `preapproval`), R$ 120 por mês, autorizada pelo comprador no checkout do Mercado Pago | é a mensalidade de verdade; a aplicação FormulaDota tem permissão nessa API (leitura 200 em produção em 19/11/2026, e uma assinatura de teste já foi criada por ela em 04/07) |
| Pix, 30 dias | um Pix de R$ 120 (API de Payments, a mesma da loja) libera 30 dias, sem renovação automática; pagar de novo soma 30 dias a partir do fim do período | o Pix Automático não aparece na documentação da API de assinaturas, e muita gente do público não tem cartão de crédito |

- **Taxa** (página oficial de assinaturas do Mercado Pago, lida em 19/11/2026): 4,49% no crédito com o dinheiro na hora, 3,99% para receber em 30 dias. Com 4,49%, sobram R$ 114,61 por mês por assinante.
- **Ativação**: o webhook do Mercado Pago ativa; a volta do checkout para a `/planos` e o cron do site conferem o estado direto no Mercado Pago, para a assinatura não depender só do webhook.
- **Cancelamento no cartão**: para a renovação; o acesso fica até o fim do período pago.
- **Garantia de 7 dias**: nos 7 dias depois do pagamento que começou a assinatura atual (a primeira, ou a volta depois de vencer, de cancelar ou do reembolso), a página troca "Cancelar" por "Cancelar e pedir o dinheiro de volta". O acesso termina na hora, a renovação para, e o canal de vendas do Discord avisa o Pedro de quanto devolver e a quem, como na saída da fila da party. O reembolso é feito no Mercado Pago, e o webhook marca o pagamento como devolvido.
- **Fora de venda** (30/11/2026): com as salas pausadas, `assinarNoCartao` e `pagarNoPix` recusam cobrança nova (assinatura e mais 30 dias) com o erro `fora_de_venda`, que o painel mostra numa linha. O Pix que já estava pendente, as cobranças do cartão já autorizado e o webhook seguem iguais (regra em `chargeAllowed`, `src/lib/battlepass/state.ts`).
- **Planos antigos**: Godlike e Beyond Godlike saem da página e da compra. Os tiers `plus` e `premium` continuam valendo no banco para quem tiver linha antiga (nenhum assinante pago em 19/11/2026), e o lobby elite aceita `premium` e `battlepass`.

## A conta da meta (19/11/2026)

- Meta do Pedro: R$ 5.000 por mês de receita recorrente, somando todas as frentes (`formuladota-lives/PLANO.md`).
- Com R$ 114,61 líquidos por assinante: a meta inteira pede 44 assinantes; a metade, 22. Com 10 assinantes, entram R$ 1.146 por mês (23% da meta).
- Para comparar: a live tem média de 23 pessoas assistindo ao mesmo tempo (pico de 45, out/2026).
- Capacidade da party: com 20 lives por mês e 4 partidas de party por live, são 320 lugares por mês. Com o revezamento, o assinante não tem cota: com muita gente, cada um joga menos vezes, e a fila mostra a posição de cada um.

## Teste de 30 dias

Critério proposto pelo agente em 19/11/2026 (o Pedro não escolheu o número e pode mudar):

- **Começa** no dia em que o Battlepass entra à venda em produção e **termina 30 dias depois**.
- **Passa** com 5 assinantes pagos ou mais. **Falha** com menos de 2. Entre 2 e 4, ajustar a chamada na live e a página antes de decidir.
- **Assinante pago** é quem teve pelo menos um pagamento confirmado no período, sem teste e sem reembolso:

```sql
select count(distinct p.user_id) as assinantes
  from public.subscription_payments p
 where p.status = 'pago' and not p.is_test
   and p.paid_at >= :inicio and p.paid_at < :inicio + interval '30 days';
```

## Banco

Migrations a partir da 190 (fila: 174 a 179; senha da sala: 173; notas de patch: 180 em diante). Nunca `supabase db push`: SQL pela Management API e registro em `supabase_migrations.schema_migrations` com versão por data.

- `subscriptions`: tier `battlepass` e provedor `pix`.
- `subscription_payments`: cada pagamento do Battlepass (cobrança do cartão e Pix), com valor, estado, período que o pagamento cobre e o ID do pagamento no Mercado Pago. Só o dono lê os seus; ninguém escreve pelo navegador.
- `party_participacoes`: uma linha por pessoa por partida com o PPA (ID da partida, data e hora, se a OpenDota confirmou).
- Funções de escrita só para o service role, com trava e idempotência: confirmar Pix, registrar cobrança do cartão, pedir reembolso, registrar partida.
- Migration 250 (`battlepass_anual_e_bonus`, versão `20261202123913`): coluna `plano` em `subscriptions` e `subscription_payments`; `battlepass_pix_confirmar` com o período do plano; `battlepass_cartao_cobranca` com o plano e o período mínimo; `battlepass_bonus_vencimento`, `battlepass_bonus_creditar` e `battlepass_bonus_rodada`; a origem `battlepass` no extrato; e `progresso_regras`, as regras de ganho que a tela "Como ganhar Shards" mostra. Todas só para o service role. Teste: `scripts/seguranca/battlepass-anual.sql`.
- Migration 310 (`garantia_por_assinatura`, versão `20261202233930`): `battlepass_contratacao` (o pagamento que começou a assinatura que vale numa data) e, contados de cada assinatura nova, a garantia (`battlepass_pedir_reembolso`), o vencimento do bônus (`battlepass_bonus_vencimento`) e a carência do pedido da análise na live (`analise_live_pedir`). Só funções; todas só para o service role. Testes: `scripts/seguranca/battlepass.sql`, `battlepass-anual.sql` e `analise-na-live.sql`.

## Telas

- `/planos`: o Battlepass no kit 2.0 (`src/components/v2`), com o preço, o que leva, a garantia e as duas formas de pagar, só com as salas no ar; com elas pausadas, quem não assina vê o estado fora de venda (o nome, a volta junto com as salas, "Jogar com o PPA" com o preço de uma partida e a enquete das salas). O assinante vê o estado (até quando vale, próxima cobrança, cancelar). `/battlepass` leva para lá (link curto para a live).
- `/party`: desde 30/11/2026 o Battlepass não dá entrada na fila; a party se vende por partida.
- Painel da fila: "Partida terminou" com o ID da partida.
- `/admin/battlepass`: assinantes, estado, forma de pagamento e pagamentos.

## Como se prova

Critérios em `docs/definicao-de-pronto.md`, seção "Battlepass FORMULADOTA" (B10 a B15 cobrem o plano anual, o bônus e "Como ganhar Shards"; B16, a garantia a cada assinatura nova).

- Regras puras: `pnpm test` (`plano.test.ts`, `contract.test.ts`, `bonus.test.ts`, `state.test.ts`, `notify-text.test.ts`, `admin-view.test.ts`, `flag-chave.test.ts` e `src/lib/progresso/regras.test.ts`).
- Banco: `node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/battlepass-anual.sql 4 10`, todos os itens `=ok` (sem a 250, o primeiro item diz `FALHOU`). A garantia a cada assinatura nova também em `scripts/seguranca/battlepass.sql` (itens H e S) e `analise-na-live.sql` (a carência); sem a 310, os itens S1, S2 e S5, o G2 do anual e os dois da carência dizem `FALHOU`.
- Ponta a ponta: `pnpm battlepass:anual` (ou o `rodar-com-branch.mjs` com `BATTLEPASS_FLAG_KEY=battlepass_venda_e2e SHARDS_FLAG_KEY=loja_shards_bp_e2e`), com as capturas da escolha do plano e de "Como ganhar Shards" em 1920x1080 e 3440x1440.
- O `pnpm battlepass:e2e` antigo é anterior às decisões de 02/12 (lê a flag das salas e espera R$ 120) e fica desatualizado; o `battlepass:anual` cobre o Pix, o cartão, a garantia e o bônus no preço de hoje.

## Fora de agora

- Inglês e espanhol: as chaves existem nos três arquivos de texto (a paridade é regra do projeto), com tradução simples; o público do Battlepass é o brasileiro.
- Stripe (LATAM e Europa) para o Battlepass.
- Selo no perfil (widget próprio) e moldura cosmética do Battlepass na coleção: o selo da fila vem antes.
- Webhook das assinaturas no painel do Mercado Pago: a tela pede o código no celular do Pedro, então a configuração não foi conferida. O Battlepass não depende dela: a volta do checkout e o cron do site conferem direto no Mercado Pago (no máximo a cada 10 minutos por cartão).
