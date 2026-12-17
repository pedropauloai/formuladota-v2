# Loja de Shards (sprint 2a da progressão)

> Os comandos legados de checkout do Battle Pass citados abaixo são históricos. Use pnpm battlepass:checkout:local para o teste sem credenciais e consulte o [roteiro de homologação](../battlepass/homologacao-checkout.md).

Aberta em 02/12/2026. Plano da progressão: nota `gamificacao-moeda-e-analises.md` da central (seções 5, 6, 8b, 8c e 8d). Máquina de pagamento: [spec.md](spec.md). Saldo de partidas e fila: [fila-da-party.md](fila-da-party.md).

## O que faz

Quem entra na `/planos/shards` compra Shards em pacotes (Pix na própria página ou cartão no formulário do Mercado Pago, também na página), vê o saldo subir quando o pagamento confirma e troca os Shards por uma partida na party do PPA ou por um cosmético da coleção. A partida trocada entra no saldo de partidas da fila, como uma compra. Quem se arrepende em até 7 dias devolve o pacote que não usou: o dinheiro volta pelo Mercado Pago e os Shards saem do saldo na mesma operação. O Battlepass fica separado, na `/planos`, e sua venda continua sob a chave `battlepass_venda`.

A venda nasce desligada (chave `loja_shards`). Ligar é decisão do PPA.

## Regras de negócio (aprovadas pelo PPA, "Aprovo, pode seguir")

- Escala: R$ 1 = 100 Shards.
- Pacotes: R$ 10 = 1.000 Shards; R$ 25 = 2.750 (10% de bônus); R$ 50 = 6.000 (20% de bônus).
- Trocas: 1 partida na party = 1.500 Shards (vira saldo de partidas da fila); cosméticos da coleção de 1.000 a 5.000, pela raridade (tabela abaixo).
- Shards não vencem e não se transferem entre usuários.
- Lugar na frente da fila nunca se vende, nem por Shards: a vez continua a do revezamento (decisão 29 da fila).
- Arrependimento: em até 7 dias, devolve-se só o pacote comprado e não gasto (regra abaixo).

### Preço de cada troca

| Troca | Shards | Referência |
|---|---|---|
| 1 partida na party do PPA | 1.500 | R$ 15, o preço da partida avulsa |
| Cosmético comum | 1.000 | |
| Cosmético raro | 2.000 | |
| Cosmético épico | 3.000 | |
| Cosmético lendário | 4.000 | |
| Cosmético imortal | 5.000 | |

Os cosméticos à venda são os que hoje se ganham por mérito (nível ou faixa antiga), 27 dos 36 da coleção em 02/12/2026. Ficam fora os grátis (todo mundo já tem) e os exclusivos de plano (Relíquia Aegis e Panteão Godlike, de quem pagou os planos antigos). Quem já tem o item, pelo nível ou por troca, não troca de novo (a Aura Ferro, por exemplo, todo mundo tem desde o nível 1). O cosmético trocado é da pessoa para sempre, mesmo sem o nível que ele pedia.

| Item | Raridade | Shards |
|---|---|---|
| Aura Ferro, Aura Bronze | comum | 1.000 |
| Doutrinado, Moldura Fórmula, Crepúsculo Dire, Emboscada, Confronto, Aura Prata, Pulso Esmeralda, Brasa da Fórmula | raro | 2.000 |
| Moldura Dourada, Éter Imortal, Investida, Domínio, Aura Ouro, Brasa Dourada | épico | 3.000 |
| Lenda, Ascensão Mística, Aura Lendária, Arco Ciano, Aurora, Inferno da Fórmula, Arcano | lendário | 4.000 |
| Místico, Moldura Mística, Aura Mística, Névoa Mística | imortal | 5.000 |

O preço mora em dois lugares amarrados por teste: `PRECO_POR_RARIDADE` em `src/lib/loja/shards/trocas.ts` (a tela) e `shards_preco_do_cosmetico` no banco (a cobrança). Mudar um preço muda os dois e os testes `trocas.test.ts` e `scripts/seguranca/shards.sql`.

## A regra do "não gasto" (arrependimento)

**Um pacote se devolve inteiro, uma vez, em até 7 dias (168 horas) depois do pagamento, se o saldo de Shards da pessoa nunca ficou abaixo dos Shards daquele pacote desde que ele entrou.**

- Por que é simples: é uma conta só, o menor saldo desde o pagamento, comparada com o tamanho do pacote.
- Por que é auditável: o extrato de Shards (`progresso_extrato`) soma o saldo linha a linha; qualquer pessoa refaz a conta somando as linhas em ordem e olhando o menor valor depois da linha "Pacote de X Shards".
- O que ela quer dizer: o que a pessoa troca sai primeiro do que ela já tinha antes do pacote e do que ganhou jogando. O pacote só conta como gasto quando o saldo precisou dele.
- Exemplos:
  - Tinha 2.000 Shards ganhos, comprou 1.000 (saldo 3.000), trocou uma partida (1.500, saldo 1.500): o menor saldo desde a compra é 1.500, maior que 1.000. O pacote volta: R$ 10 devolvidos e 1.000 Shards a menos (saldo 500).
  - Comprou 1.000 com saldo zero e trocou um cosmético de 1.000 (saldo 0): o pacote foi gasto, não volta.
  - Comprou 1.000, trocou 1.000 (saldo 0) e depois ganhou 1.000 jogando: o menor saldo desde a compra foi 0, o pacote foi gasto. Ganhar depois não "desgasta" o pacote.
- Usou parte do pacote: não volta pelo site. O PPA decide à mão (o Mercado Pago aceita estorno parcial pelo painel dele).
- O dinheiro volta inteiro, no mesmo meio (cartão na fatura, Pix na conta de quem pagou), pela API de reembolsos do Mercado Pago.

## Decisões técnicas

Cada uma com o porquê em uma linha.

1. **O pacote é uma opção de um produto da loja (`shards`), com os Shards na coluna `store_product_variants.shards`, e o pedido guarda os Shards vendidos (`store_orders.shards`).** Reaproveita o pedido, o Pix, o cartão, o webhook, a conciliação e o aviso de venda da loja, e o pedido é o retrato do que foi vendido (mudar o pacote depois não reescreve a compra).
2. **O produto `shards` nasce inativo de propósito.** A vitrine `/loja` só mostra produto ativo, então o pacote nunca aparece lá nem na `/loja/shards`; a migration vai a produção antes do código, e o produto ativo apareceria na loja de hoje sem a tela dos Shards. Quem liga a venda é a chave `loja_shards`, e o servidor lê o catálogo dos Shards com a chave de serviço.
3. **O crédito sai de um gatilho no pedido pago (`progresso_do_pacote`), pela `conceder_progresso`, origem `pacote`, chave = id do pedido.** Qualquer caminho que confirma o pagamento (webhook, conciliação da página, cartão aprovado na hora, cron) credita igual, uma vez só. Se o crédito falhar, a confirmação do pedido volta junto e o Mercado Pago reenvia a notificação: dinheiro recebido nunca fica sem Shards.
4. **Pacote de Shards não dá XP** (exceção à regra de 1 XP por real da 220). XP mede o quanto a pessoa joga; comprar moeda não é jogar e abriria o laço "compra Shards, sobe de nível, ganha a recompensa do nível em Shards". A partida trocada dá o XP de partida quando é jogada. O gatilho `progresso_da_compra` e o `progresso_retroativo` passam a ignorar pedido com Shards.
5. **Débito pela porta única.** A `conceder_progresso` aceita Shards negativos só nas origens `troca` e `pacote_devolvido` e nunca deixa o saldo abaixo de zero (erro `shards_insuficientes`). As outras origens continuam recusando débito.
6. **Cada troca é uma função do banco que confere, debita e entrega na mesma transação** (`shards_trocar_por_partida`, `shards_trocar_por_cosmetico`), executável só pela chave de serviço. O servidor chama depois de conferir a sessão; sem saldo, a função devolve o motivo e nada é entregue.
7. **A partida trocada vira reserva da fila com origem `shards`, sem pedido**, como a cortesia: entra na fila pelo gatilho da reserva confirmada, conta no saldo de partidas e aparece no extrato da fila ("Troca de Shards"). Cada troca é uma reserva de 1 partida. Ela exige a Steam vinculada, como a compra da partida.
8. **O cosmético trocado entra em `user_cosmetics` com `acquired_via = 'shards'`**, e equipar passa a aceitar a posse também nos itens de mérito (`equip_cosmetic` no banco e `equipCosmetic` no servidor). A chave do débito é `cosmetico:<pessoa>:<item>`: o mesmo item nunca cobra duas vezes.
9. **Devolução segura os Shards antes do estorno.** `shards_devolver_pacote` confere a regra com a linha da pessoa travada e debita (origem `pacote_devolvido`, chave `<pedido>:<tentativa>`); o servidor pede o estorno ao Mercado Pago com a chave de idempotência `shards-devolucao-<pedido>-<tentativa>`. Estornou: o pedido vira `reembolsado`. O Mercado Pago recusou: `shards_desfazer_devolucao` devolve os Shards (origem `pacote_restituido`) e a pessoa pode tentar de novo. Sem resposta: os Shards ficam segurados e o próximo toque repete o estorno com a mesma chave, que nunca devolve duas vezes. Segurar antes impede trocar os mesmos Shards durante o estorno.
10. **Estorno feito fora do site** (painel do Mercado Pago, contestação no cartão): o webhook marca o pedido `reembolsado` e o gatilho tira os Shards daquele pacote que ainda estiverem no saldo, nunca abaixo de zero. Se a devolução pelo site já tirou, não tira de novo.
11. **Chave `loja_shards`, autoritativa.** Desligada, `/planos/shards` devolve 404 para todos, inclusive o admin; os atalhos da loja somem e as ações recusam. Para testar no servidor local com a chave de produção desligada, o servidor de desenvolvimento lê outra linha por `SHARDS_FLAG_KEY` (só nomes `loja_shards_*`; o e2e usa `loja_shards_e2e`), o precedente da sala de voz. Produção lê sempre a `loja_shards`.
12. **Cartão dentro da página, pelo formulário do Mercado Pago (Card Payment Brick) e a API de Payments**, a mesma máquina da `/fila` (`src/lib/loja/card-payment.ts`). A loja deixou o Checkout Pro em 11/2026; a aplicação FormulaDota do Mercado Pago tem permissão em Payments. Fatura com `FORMULADOTA` (`statement_descriptor`).
13. **O Pix dos Shards vence em 30 minutos.** Sem vaga a segurar, o prazo curto só evita um QR velho na página; Pix pago depois de vencer ainda credita (a loja aceita aprovado tarde).
14. **O pedido dos Shards exige login com o Discord, e não a Steam.** A Steam só é pedida na troca por partida, porque o convite da party vai por ela.

## Banco (migration 224)

- `store_product_variants.shards` e `store_orders.shards` (de 100 a 100.000, nulo fora dos Shards).
- Produto `shards` (inativo, `digital`, login obrigatório) com as opções `pacote-1000`, `pacote-2750` e `pacote-6000`.
- `store_bookings.source` aceita `shards` (sem pedido, com dono).
- `progresso_extrato.origem` aceita `pacote`, `pacote_devolvido`, `pacote_restituido` e `troca`.
- Funções (só a chave de serviço): `conceder_progresso` (débito nas origens novas), `shards_menor_saldo_desde`, `shards_compras_do_usuario`, `shards_devolver_pacote`, `shards_desfazer_devolucao`, `shards_estornar_pacote`, `shards_trocar_por_partida`, `shards_trocar_por_cosmetico`, `shards_preco_do_cosmetico`, `shards_cumpre_merito`; gatilho `progresso_do_pacote` em `store_orders`; `progresso_da_compra` e `progresso_retroativo` sem os pacotes; `equip_cosmetic` aceita a posse.
- Chave `loja_shards`, desligada.

## Rotas e ações

| Onde | O quê |
|---|---|
| `/planos/shards` | saldo, comparação local de pacotes do catálogo, compra, trocas e devolução. A comparação nunca altera o valor nem gera pedido. A rota só abre com a chave da loja de Shards ligada |
| `comprarShards` | cria o pedido do pacote (login) e devolve o Pix ou o pedido de cartão |
| `pagarComCartao` (`src/app/loja/cartao.ts`) | a mesma ação da loja cobra o pedido de cartão |
| `conferirCompraDeShards` | concilia o pedido pendente com o Mercado Pago (no máximo a cada 3 s) e devolve o saldo |
| `trocarShardsPorPartida`, `trocarShardsPorCosmetico` | as trocas, depois de conferir a sessão |
| `devolverPacoteDeShards` | o arrependimento |
| `/api/webhooks/mercadopago` | sem mudança: o pedido dos Shards é um pedido da loja (`loja-<id>`) |
| `/termos` | a seção "Shards" |

## Como ganhar Shards (02/12/2026)

Pedido do PPA, nas palavras dele: "mostrar quanto que ganha por nível, quanto que ganha por participar, em cada um dos sistemas do site". No fim da loja de Shards da `/planos/shards`, o bloco "Como ganhar Shards" mostra cada fonte e quanto dá, cada número lido de onde ele é creditado:

| Fonte | Quanto | De onde a tela lê |
|---|---|---|
| Partida no time do PPA | +200 Shards e 100 XP | `progresso_regras` (migration 250), o número que a `progresso_da_partida` (220) credita |
| 1ª e 10ª partida com o PPA | +200 e +500, uma vez cada | `progresso_regras`, os marcos da `progresso_marcos_da_party` (220) |
| Battlepass | +1.500 por mês ("quando o Battlepass voltar", enquanto estiver fora de venda) | `BATTLEPASS.bonusShards`, o mesmo valor que o cron passa para o crédito |
| Pacotes | a partir de 1.000 Shards por R$ 10 | o catálogo dos pacotes (`store_product_variants.shards`) |
| Subir de nível | 150 a 4.000 por nível, do 2 ao 30 | a `level_thresholds`, a mesma tabela que a `conceder_progresso` paga |
| XP que sobe o nível | partida (100 XP), compra na loja (1 XP por real) e o quiz (22 XP por pergunta nova certa) só com ele ligado | `progresso_regras` e `XP_POR_PERGUNTA_DO_QUIZ`, a constante que o quiz usa |

O que hoje não dá Shards (a liga, a sala de voz) não aparece. Provas: `src/lib/progresso/regras.test.ts` (a montagem da tela e o que fica de fora), os itens `L_` de `scripts/seguranca/battlepass-anual.sql` (rodam a partida, os marcos, os níveis e a compra no banco e comparam com `progresso_regras`) e o `pnpm battlepass:anual` (compara a tela com o banco e com o bônus creditado). Quem mudar um número de ganho na 220 ou na 224 muda também a `progresso_regras`, senão o teste de banco fica vermelho.

## Testes e provas

- Vitest de regra pura, escritos antes do código: `pacotes.test.ts` (pacote e bônus), `trocas.test.ts` (preço das trocas e o estado do botão), `devolucao.test.ts` (prazo, menor saldo e elegibilidade), `flag-chave.test.ts` (a linha de teste só no servidor local).
- `scripts/seguranca/shards.sql`: termina em `RESULTADO`, cada item `=ok`. Sem a 224, os itens ficam `FALHOU`.
- `scripts/loja/e2e-shards.mjs`: no servidor local com o sandbox, compra um pacote no Pix e outro no cartão, o webhook credita uma vez só, troca por partida e por cosmético, confere o extrato e devolve um pacote (estorno no sandbox e débito). Tira as capturas da `/planos/shards` em 1920x1080 e 3440x1440. Rodar com `node <scratchpad>/rodar-com-branch.mjs <clone> <cópia principal> scripts/loja/e2e-shards.mjs 3120 SHARDS_FLAG_KEY=loja_shards_e2e`.
- `scripts/seguranca/funcoes-abertas.sql` continua vazio, e os outros testes de `scripts/seguranca/` dão o mesmo resultado de antes da 224.

## Definição de pronto

Cada item se responde com sim ou não, sem ler o código. Denominador: os 14 itens abaixo.

1. `scripts/seguranca/shards.sql` roda em produção e todos os itens dizem `=ok`?
2. O mesmo arquivo, juntado antes da 224 numa consulta só, mostra itens `FALHOU`?
3. `pnpm test` passa, com os quatro arquivos de teste dos Shards entre os que rodam?
4. `pnpm typecheck`, `pnpm lint` (0 erros) e `pnpm build` passam?
5. O e2e compra um pacote no Pix e outro no cartão no sandbox e o saldo sobe exatamente o tamanho de cada pacote, mesmo com o webhook chegando duas vezes?
6. No e2e, a troca por partida tira 1.500 Shards e a pessoa aparece na fila de teste com 1 partida de saldo?
7. No e2e, a troca por cosmético tira o preço da raridade e o item aparece como dela na coleção?
8. No e2e, o extrato de Shards mostra uma linha por pacote, por troca e pela devolução, com o valor certo?
9. No e2e, a devolução de um pacote não usado estorna no sandbox, tira os Shards e marca o pedido como reembolsado, e a de um pacote usado é recusada?
10. Com a chave `loja_shards` desligada, a `/planos` mostra só o Battlepass, igual a antes, inclusive para o admin?
11. A chave `loja_shards` de produção continua desligada depois de todo o trabalho?
12. A página de termos tem a seção dos Shards (não vencem, não se transferem, arrependimento de 7 dias só do pacote não usado)?
13. Existem as capturas da `/planos/shards` com os Shards em 1920x1080 e 3440x1440?
14. O PR está aberto com o CI verde, conferido por `gh pr checks`?

O percentual de itens com "sim" não diz que a venda está ligada nem que um pagamento de verdade passou: a prova de dinheiro de verdade é a primeira compra depois que o PPA ligar a chave.

## Fora do escopo desta frente

- Trocar Shards por análise (Relatório FORMULADOTA, Lugar certo hora certa, Volta fantasma) e por Escolha meu herói: sprints 2b, 2c e 2d.
- Estorno parcial pelo site de pacote usado em parte: o PPA faz pelo painel do Mercado Pago, se quiser.
- Rodada automática que tenta de novo a devolução que ficou sem resposta do Mercado Pago: hoje a pessoa (ou o PPA) toca de novo.
- Novidade em `/novidades`: entra quando o PPA ligar a venda, para não anunciar o que ninguém vê.

## Limites conhecidos

- A devolução que o Mercado Pago não responde fica com os Shards segurados até alguém tocar de novo em "Devolver". A tela mostra "Devolução em andamento" com o botão de tentar de novo.
- O estorno exige saldo disponível na conta do Mercado Pago; sem saldo, ele recusa e os Shards voltam para a pessoa.
- Um pacote só se devolve inteiro. Quem usou parte fala com o PPA.
- Com a chave desligada, toda a loja em `/planos/shards` fica indisponível, inclusive o arrependimento: quem comprou enquanto ela estava ligada fala com o PPA, que devolve pelo painel do Mercado Pago (o gatilho tira os Shards, decisão 10).
- A venda de um pacote sai no aviso de venda do Discord como qualquer compra da loja ("nova venda: Shards (2.750 Shards)"), sem nada a entregar à mão.
