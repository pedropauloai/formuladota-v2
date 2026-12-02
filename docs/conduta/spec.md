# Conduta da liga, balanceamento e aviso da fila

Escrito em 02/12/2026, a partir das decisões do PPA do mesmo dia: a liga volta grátis e 24 horas, e o que separa quem joga é a conduta, não o pagamento. Auditoria de partida: `prontidao-lobbies.md` (sessão da loja). Fila e aceite: memória `reference_match_ready_check_flow`.

## O que faz

- Depois de uma partida da liga, cada um dos 10 jogadores denuncia outro por um de seis motivos, com texto opcional.
- O cron das partidas lê o que o site já guarda da partida (OpenDota) e registra evidência: saída marcada pela Valve, desconexão, chat com palavras da lista e venda alta de itens.
- Abandono e AFK confirmados pela Valve punem sozinhos, pelos degraus, e o abandono de propósito (clicar em abandonar) e o AFK já começam na baixa prioridade. Denúncia, chat e venda de itens viram evidência numa fila do admin (`/admin/conduta`), e só o PPA pune por elas.
- O jogador vê a situação dele e o porquê de cada punição na aba Conduta do próprio perfil (`/me?tab=conduta`).
- A fila da liga obedece: suspenso e banido não entram; baixa prioridade só forma partida com outros de baixa prioridade.
- A partida formada é a melhor das 126 divisões de 10 jogadores em 5 contra 5, com os dois mais fortes em times opostos. A tela da partida mostra a chance de vitória de cada time.
- Quando a fila chega a 6 de 10, sai um aviso no Discord (canal escolhido no admin) e no site, no máximo um a cada 30 minutos por região.

## Chave

`conduta_liga`, desligada. Desligada, nada disto aparece para ninguém, inclusive o admin (a regra de chave autoritativa do projeto): sem denúncia, sem aba da liga no perfil, sem `/admin/conduta`, sem chance de vitória, sem aviso, e o cron não avalia partida.

O teste usa a linha `conduta_liga_e2e`, lida só pelo servidor local de desenvolvimento quando `CONDUTA_FLAG_KEY=conduta_liga_e2e` (o mesmo desenho da loja de Shards e da sala de voz). Nesse modo o site só enxerga dado de teste (partidas e avisos em que todos os jogadores são de teste) e o de produção só enxerga o real.

O que vale mesmo com a chave desligada, porque só age sobre punição que existe: a trava de suspenso e banido na fila, o pool de baixa prioridade e o balanceamento novo. A fila inteira continua parada pela `fila_competitiva` até o bot da Steam voltar.

## Regras, cada uma com o porquê

### Denúncia

| Regra | Por quê |
|---|---|
| Seis motivos: abandono, AFK, destruir item, entregar a partida de propósito, comunicação tóxica (chat ou voz) e atrapalhar o time. | São os comportamentos que o PPA citou; voz e "atrapalhar" só existem por denúncia, porque nada grava a voz. |
| Só quem jogou a partida denuncia, e só quem jogou é denunciado. | Quem não estava lá não viu o que aconteceu. |
| Uma denúncia por par (quem denuncia, quem é denunciado) por partida. | Dez pessoas não viram uma enxurrada de cliques contra uma só. |
| Até 72 horas depois do fim da partida. | Denúncia de semana passada não tem como ser conferida contra a memória de quem jogou. |
| Texto opcional de até 500 caracteres. | Dá contexto ao PPA sem virar redação. |
| Anônima para o denunciado: ele nunca lê a denúncia, nem quem denunciou, nem o texto. | Sem isso, quem denuncia vira alvo na partida seguinte. |
| Denúncia nunca pune sozinha. | Dez pessoas podem combinar contra uma; quem decide é o PPA, com o dado da partida ao lado. |

### Evidência automática

Fonte: `match_players` (o objeto do OpenDota de cada jogador, `raw_opendota`, e a coluna `leaver_status`) e `match_details.chat`, gravados pelo cron das partidas. A avaliação roda depois que o MMR da partida é aplicado, porque é aí que o replay analisado (chat, registro de conexão, ouro de venda) já está gravado.

| Evidência | De onde | Vira | Por quê |
|---|---|---|---|
| Saída 2 (desconectou por mais de 5 minutos) e 3 (clicou em abandonar) | `leaver_status` da Valve | abandono, pune sozinho | A Valve marca abandono nesses dois casos ([documentação da Valve](https://wiki.teamfortress.com/wiki/WebAPI/GetMatchDetails)). |
| Saída 4 (AFK) | `leaver_status` | AFK, pune sozinho | A Valve marca abandono por AFK. |
| Saída 1 (desconectado no fim, sem abandono) | `leaver_status` | desconexão, só aviso | A Valve não conta como abandono; o caso banido em julho (vendeu os itens e saiu) era um 1, então fica registrado. |
| Saída 5 e 6 (não entrou na partida) | `leaver_status` | abandono, para o PPA decidir | A Valve não conta como abandono, mas na liga quem não entra deixa o time com quatro. |
| Desconexão com volta, somando 2 minutos ou mais fora | `connection_log` do replay | desconexão, só aviso | Queda de segundos é comum: 27 de 330 jogadores reais tiveram desconexão registrada, várias de 1 a 6 segundos. |
| Mensagem de chat com palavra da lista | `match_details.chat` (tipo `chat`, não a roda de frases) | comunicação tóxica, para o PPA decidir | Palavra fora de contexto engana ("lixo" pode ser do item); a lista acha, o PPA julga. |
| Ouro de venda de itens de 3.000 ou mais | `gold_reasons["6"]` do replay | destruir item, para o PPA decidir | Nas 330 linhas reais só 5 passaram de 3.000 (1,5%); o banido de julho vendeu 6.482. |

A lista de palavras fica na tabela `conduta_palavras`, editável no admin. A comparação ignora maiúscula, acento, letra repetida ("lixoooo") e troca de letra por número ("l1x0").

NÃO CONFIRMADO:

- Destruir item pela linha do tempo do inventário. O OpenDota guardado não tem essa linha do tempo (só as compras, o inventário final e o total de ouro de venda), e a reprodução do STRATZ guardada também não. A evidência possível é o ouro de venda, que nunca pune sozinho.
- Entregar a partida de propósito pelo dado. O STRATZ marca morte de "feed" (`isFeed`), mas a reprodução só é guardada para as partidas com a galera, não para as da liga. Fica para a versão 2; hoje entra só por denúncia.
- Comunicação por voz: nada grava a voz. Só por denúncia.

### Degraus (tabela `conduta_degraus`, editável no admin)

| Degrau | Punição | Por quê |
|---|---|---|
| 1 | Aviso | Avisa e registra, sem tirar ninguém da fila: é onde começam a queda repetida e o que o PPA decide pela denúncia. |
| 2 | Baixa prioridade por 3 partidas | O jogador só joga com outros de baixa prioridade (a regra da Valve, abaixo); é onde começam o abandono de propósito e o AFK. |
| 3 | Suspensão de 7 dias | Fora da fila da liga; o resto do site continua aberto. |
| 4 | Banimento da liga | Fora da fila da liga até o PPA revogar. |

- A pessoa está no degrau mais alto que recebeu nos últimos 180 dias, e nunca abaixo do número de punições que contam (não toleradas e não revogadas) nesse período; a próxima punição é o degrau seguinte, até o último. Por quê: 180 dias é o prazo de esquecimento que o sistema de advertências do site já usa, e quem começou no degrau 2 segue para o 3 em vez de repetir o 2.
- O abandono de propósito (saída 3, clicou em abandonar) e o AFK (saída 4) começam no degrau 2; quem já está no 2 ou acima segue a escada de onde está. O degrau inicial de cada saída que pune sozinha fica na configuração, ajustável no admin (`degrau_inicial_abandono_clicado` e `degrau_inicial_afk`, padrão 2; `degrau_inicial_abandono_queda`, padrão 1), e o banco recusa a punição automática abaixo dele. Por quê: decisão do PPA em 02/12/2026, que pediu punição severa para as duas saídas que são escolha e punem sozinhas, enquanto a queda continua com a tolerância.
- Punição da liga não usa o `behavior_status` do perfil. Por quê: aquele status manda o jogador para `/suspended` no site inteiro, inclusive na loja e na fila da party do PPA; a liga pune só a liga. O banimento do site inteiro continua sendo a ferramenta à mão do PPA em `/admin/users`.
- A punição segue também a Steam: suspensão e banimento valem para qualquer conta com a mesma Steam. Por quê: 1 Steam = 1 identidade; apagar a conta e voltar não limpa a ficha.
- Quem é suspenso ou banido sai da fila na hora.

### Tolerância

| Regra | Por quê |
|---|---|
| Desconexão com volta (ou desconectado no fim, sem abandono) vira só aviso, e não sobe degrau. | Queda de luz e de internet fogem do controle do jogador. |
| Abandono por desconexão (saída 2) sem outro abandono ou AFK nos últimos 30 dias vira só aviso, e não sobe degrau; o segundo em 30 dias sobe a escada a partir do degrau 1. | A Valve não separa a queda de luz de quem fechou o jogo; um caso isolado ganha o benefício da dúvida, o segundo em 30 dias não. |
| Abandono clicado (saída 3) e AFK não têm tolerância e começam na baixa prioridade (degrau 2). | Clicar em abandonar e ficar parado conectado são escolhas, não queda. Ligar a tolerância também para o clique é uma coluna da configuração (`tolerancia_abandono_clicado`). |
| A tolerância só vale na punição automática. Na fila do admin, o PPA escolhe o degrau (o sugerido é o seguinte ao degrau em que a pessoa está). | Quem olha a partida decide melhor que a regra. |

### Fila da liga

| Regra | Por quê |
|---|---|
| Suspenso e banido não entram na fila (a trava está no banco, na entrada solo e na do grupo) e não são escolhidos para partida. | A trava só no site deixaria a API aberta. |
| Baixa prioridade só forma partida com outros de baixa prioridade. | É o que a Valve faz: o pool de baixa prioridade é separado ([Steam](https://help.steampowered.com/en/faqs/view/0438-BAAC-F9CE-BA22), [guia](https://hawk.live/posts/low-priority-in-dota-2-guide)). Misturar poria o tóxico de volta na partida de quem se comporta. |
| Grupo com alguém de baixa prioridade vai inteiro para o pool de baixa prioridade. | Também é a regra da Valve, e a party continua indivisível. |
| A baixa prioridade acaba depois de N partidas completas (sem abandono). | A Valve exige vitórias; aqui são partidas completas, porque num pool de 10 metade perde e, com base pequena, exigir vitória dobraria o tempo. |
| E acaba também 7 dias depois de aplicada, mesmo sem as N partidas (`baixa_prioridade_teto_dias`). | Não é da Valve: com a base de hoje (20 contas elegíveis em 30 dias) o pool de baixa prioridade quase nunca junta 10, e sem teto o degrau 2 ficaria pior que a suspensão do degrau 3. Vazio, o teto some e a regra vira a da Valve. |
| A Valve também prende a baixa prioridade ao Single Draft; aqui não. | A fila da liga mal junta 10 num modo só. |

### Balanceamento

| Regra | Por quê |
|---|---|
| Os 10 da partida são os que esperam há mais tempo (por grupo), no mesmo modo e região. | Quem chegou primeiro joga primeiro. |
| Força de cada jogador = a medalha real da Valve convertida em MMR (meio da estrela; Imortal = 5.620), a mesma conversão da semente de MMR do site. Sem medalha legível, vale o MMR de fila. | Decisão do PPA: a medalha da Valve é a prova do nível. |
| Avaliam-se as 126 divisões de 10 em 5 contra 5 (o primeiro da fila fixo num lado, para não contar a mesma divisão duas vezes). | É o número de formas diferentes de montar dois times. |
| A party nunca se divide, e cada time precisa cobrir as 5 funções escolhidas pelos jogadores (a atribuição estrita de antes). | Regras que já valiam. |
| Os dois mais fortes ficam em times opostos sempre que der; só quando nenhuma divisão válida separa os dois (por exemplo, os dois no mesmo grupo) a regra cede. | Decisão do PPA: "A pessoa só melhora se estiver jogando contra alguém que é melhor." |
| Entre as divisões válidas, ganha a de menor diferença de força somada; empate fica com a primeira na ordem da fila. | Times parelhos; o desempate fixo deixa o resultado reproduzível. |
| Chance de vitória = 1 / (1 + 10^((média do adversário − média do time) / 400)), a fórmula do Elo sobre a média de força de cada time. | É a fórmula clássica de expectativa entre ratings; a diferença pequena que o balanceamento produz dá números perto de 50%. |

A divisão roda no banco (`liga_melhor_divisao`, chamada pela `try_form_match`). A mesma regra existe em TypeScript (`src/lib/conduta/divisao.ts`), que calcula a chance da tela e é a que os testes de unidade cobrem; o teste de banco e o e2e conferem que as duas escolhem a mesma divisão.

### Aviso de fila quase cheia

| Regra | Por quê |
|---|---|
| Quando uma entrada nova deixa a fila da região com 6 ou mais jogadores (fora os de baixa prioridade, que não completam partida com os outros), nasce um aviso. | É o ponto em que faltam 4 e um chamado ainda dá tempo de fechar a partida. |
| No máximo um aviso a cada 30 minutos por região (`aviso_fila_intervalo_minutos`). | O aviso não se repete a cada entrada. |
| O aviso vai ao canal do Discord escolhido no admin (pelo bot do Discord, a API REST com o token dele) e aparece na barra de cima do site por 15 minutos, enquanto a fila continuar com 6 ou mais. Os dois levam à `/liga`. | Liquidez: quem está online vê que falta pouco; a `/liga` explica a liga e entra pelo Discord, e quem chega do aviso sem login não cai na página inicial. |
| Aviso de teste (todos os jogadores da fila são de teste) só vai ao canal de teste e só aparece no servidor de teste. | O teste nunca chega ao canal real. |

## Telas

- Placar da partida (`/partida/historico/[id]`): para quem jogou, dentro das 72 horas, o bloco "Conduta da partida" com os outros 9 e o botão Denunciar.
- Perfil próprio, aba Conduta: a situação na liga em uma linha (sem punição, aviso, baixa prioridade com as partidas que faltam e o prazo, suspenso até tal dia, banido) e o extrato dos últimos 180 dias, uma linha por punição com o motivo, a partida e o prazo.
- `/admin/conduta`: pendências por partida (denúncias com quem denunciou e o texto, evidências com o trecho do chat, a saída da Valve, a venda e a desconexão), com Aplicar (motivo, degrau sugerido, nota que o jogador vê) ou Descartar; o extrato recente com Revogar; as regras (degraus, o degrau em que começa cada saída que pune sozinha, prazos, aviso, canal do Discord) e a lista de palavras.
- Partida ao vivo (`/partida/[id]`): a chance de vitória ao lado do nome de cada time.
- Barra de cima: "Fila da liga: 6 de 10", com o link para entrar, enquanto o aviso estiver valendo.

## Dados e segurança

Migrations 240 (conduta), 241 (fila e balanceamento), 242 (aviso da fila) e 243 (degrau inicial de cada saída), aplicadas pela API de gestão com versão por data.

| Tabela | Quem lê | Quem escreve |
|---|---|---|
| `conduta_config`, `conduta_degraus`, `conduta_palavras` | admin | funções do servidor (chave de serviço) |
| `conduta_denuncias` | quem denunciou (as próprias) e admin | `conduta_denunciar`, que valida quem jogou, a janela e o par |
| `conduta_evidencias`, `conduta_partidas` | admin | o cron, pela chave de serviço |
| `conduta_extrato` | o próprio jogador e admin | só funções do servidor; nada se apaga, a revogação fica marcada na linha |
| `liga_avisos_fila` | ninguém pela API | gatilho da fila e o cron |

- Toda decisão do admin passa pela ação do servidor, que confere o admin e grava com a chave de serviço; as funções que punem, revogam e descartam só a chave de serviço executa.
- A punição automática e a do admin conferem, dentro de uma trava por jogador, se o histórico mudou entre a leitura e a gravação; mudou, a gravação é recusada e o cron tenta de novo na rodada seguinte. A automática confere também o degrau inicial da saída.
- A avaliação de uma partida é registrada uma vez só (`conduta_partidas`): rodar o cron de novo não pune de novo.
- Partidas que terminaram antes de a conduta existir (`conduta_config.avaliar_desde`) nunca são avaliadas.

## Provas

- Regras puras, com testes vistos falhando antes: `pnpm test` (degraus e tolerância em `src/lib/conduta/degraus.test.ts`, evidência em `evidencia.test.ts`, palavras em `palavras.test.ts`, as 126 divisões e a chance em `divisao.test.ts`, a situação do jogador em `situacao.test.ts`).
- Banco: `node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/conduta.sql 4 10`, que termina sempre no erro proposital `RESULTADO: ...` (nada fica gravado) e passa quando todos os itens dizem `=ok`.
- A divisão do banco é a do TypeScript: `pnpm conduta:paridade` (200 cenários sorteados com semente fixa e a força das medalhas 0 a 85; só lê).
- Ponta a ponta com partida simulada: `pnpm conduta:e2e` (servidor local com `CONDUTA_FLAG_KEY=conduta_liga_e2e`): denúncia pela tela, evidência pelo cron, punição aplicada pelo admin pela tela, fila recusando o suspenso, aviso dos 6 de 10 no canal de teste do Discord e na barra, paridade da divisão entre o banco e o TypeScript, e capturas em 1920x1080 e 3440x1440. Cria e apaga os próprios usuários e a partida falsa.

## O que depende do bot da Steam

Nada disto roda com partida de verdade enquanto o bot estiver desligado: sem sala no Dota não há `dota_match_id`, nem OpenDota, nem evidência. Quando o bot voltar:

1. Ligar `fila_competitiva` e `conduta_liga` juntas (a conduta sem a fila não tem o que avaliar; a fila sem a conduta volta sem trava).
2. Escolher o canal do aviso em `/admin/conduta` e conferir que o Worker tem o segredo `DISCORD_BOT_TOKEN` (`wrangler secret list`).
3. Publicar a novidade da conduta no `/novidades` (hoje nada disto é visível, então não há novidade).
4. Atualizar a seção de moderação do `/codigo-de-conduta`, que ainda descreve os 3 strikes antigos.

## Decisões abertas para o PPA

- Os números dos degraus (3 partidas, 7 dias, 4 degraus em 180 dias), o teto de 7 dias da baixa prioridade e a tolerância só para a saída 2 são propostas desta versão; todos mudam no admin. O começo do abandono de propósito e do AFK no degrau 2 já é decisão dele (02/12/2026).
- A lista de palavras começa curta e é dele.
