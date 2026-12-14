# Minhas partidas e o Relatório FORMULADOTA (análise do Battlepass)

**Nome do relatório (decisão do PPA em 02/12/2026):** "Relatório FORMULADOTA" ("FORMULADOTA Report" e "Informe FORMULADOTA"), no lugar de "Relatório do PPA". Embaixo do título da página do relatório, a linha "As regras do método do PPA aplicadas à sua partida." O PPA continua onde ele está de verdade: na análise ao vivo e na partida com ele. As seções abaixo que falam em "Relatório do PPA" descrevem o mesmo relatório, com o nome antigo.

Frente aberta em 02/12/2026. O coração do novo Battlepass: as partidas de cada assinante (as ranked dele), a tendência delas e um relatório por partida na metodologia do PPA. A página e o preço do Battlepass na `/planos` são de outra frente e não mudam aqui.

**Separação dos dois históricos (decisão de 06/12/2026, Opção B):** a aba **Conta** do perfil (`/me?tab=conta`) mostra SÓ as ranked da conta da pessoa — as partidas dos lobbies do site ficam na aba **FORMULADOTA** (`/me?tab=formuladota`) e em `/partidas` (o histórico do FORMULADOTA) e nunca aparecem aqui. A rota `/minhas-partidas` não tem mais lista própria: redireciona para `/me?tab=conta` (com a chave desligada, continua 404 em vez de redirecionar). A lista simples é aberta: quem está logado com a Steam vinculada vê as ranked mesmo sem assinar (a lista é o gancho de aquisição; o dado bruto já é público na OpenDota). Só o Relatório, a tendência e a análise ao vivo continuam exclusivos do assinante. O relatório de uma partida da liga continua existindo (o motor monta pelo mesmo resumo e o mesmo relatório, `liga.test.ts`), e abre pela URL `/minhas-partidas/<id>` — a lista é que não mostra mais a liga. A mistura anterior ("as ranked dele e as partidas dos lobbies do site" numa lista só) foi decisão de produto em 02/12 e está revogada por esta.

## O que o PPA decidiu (02/12/2026)

- Battlepass a R$ 49,90 por mês, com a análise. Nas palavras dele: "vai ter essa análise das rankeds e tudo mais, e também dos próprios jogos dos lobbies". Antes: "fazer com que o jogador possa ver as estatísticas das partidas ranked dele, da mesma forma como a gente tem as nossas estatísticas... e até mesmo fazer a análise por IA com base na... minha metodologia".
- A liga (os lobbies do site) é grátis; a análise é do assinante.
- Um primeiro relatório grátis para cada pessoa, para ela ver o valor antes de assinar (plano aprovado da progressão).
- Mudança de escopo no mesmo dia: o "Relatório do PPA" é determinístico, sem nenhuma chamada de IA. As constatações saem por regra, dos números que o site já tem, com a metodologia do PPA como limiar e texto fixo. A estrutura fica pronta para, no futuro, uma IA só reescrever o texto a partir das constatações; essa parte não se constrói agora.

## O que entra

1. **Importação das ranked do assinante.** Para quem tem o Battlepass ativo e a Steam vinculada (`steam_links`), a lista das ranked recentes vem da OpenDota (`/players/{conta}/matches?lobby_type=7`) e cada partida inteira (`/matches/{id}`) fica guardada em gzip no bucket privado `ranked-partidas`. A análise do replay é pedida como no placar da galera (até 3 pedidos, com a mesma espera). Duas portas: a aba Histórico da conta busca na hora quando a lista do assinante passou de 10 minutos, e o cron do site (tarefa `minhas-partidas`) renova a lista de cada assinante a cada 3 horas e completa as partidas pendentes.
2. **O placar completo.** `/partida/historico/<id>` abre a ranked importada com as mesmas abas do placar da galera (o JSON da OpenDota montado pelo mesmo código), sem MMR e sem linha em `matches`. A ordem de resolução: partida do site, partida com a galera, ranked importada.
3. **Aba Histórico da conta do perfil** (`/me?tab=conta`): SÓ as ranked importadas da conta, com a tendência (vitória por herói e por função, ouro e experiência por minuto, a nota de desempenho do motor de MMR por herói) e o link do placar e do relatório de cada uma. A lista simples abre para qualquer logado com a Steam vinculada; tendência, relatório e análise na live são do assinante. As partidas dos lobbies do site ficam na aba Histórico e em `/partidas`, e não entram aqui.
4. **Relatório FORMULADOTA** (`/minhas-partidas/<id>`, antes "Relatório do PPA"): 2 ou 3 acertos, os 3 erros que mais custaram (ordenados pelo custo, com o minuto) e uma tarefa para a próxima partida, escolhida pela regra que mais pesou. Guardado por partida.
5. **Acesso.** Quem não assina e não tem a Steam vinculada vê o que é e como assinar, sem o conteúdo, e pode pedir o relatório grátis da última ranked. Quem está logado com a Steam vinculada vê a lista simples mesmo sem assinar; o Relatório, a tendência e a análise ao vivo são do assinante. Tudo atrás da chave `minhas_partidas`.

## Decisões técnicas (agente, 02/12/2026)

| Decisão | Por quê |
|---|---|
| O JSON das ranked vai para o Storage (bucket privado `ranked-partidas`, gzip), e o banco guarda só o estado e o resumo | O banco grátis tem 500 MB e já usa 183 MB; uma partida analisada ocupa 141 KB comprimida no banco (média medida em `party_match_raw`), e 100 assinantes com 30 partidas passariam do limite. O precedente é a reprodução do STRATZ (migration 217) |
| O placar da ranked importada é público | É a mesma resposta pública da OpenDota (qualquer um abre `opendota.com/matches/<id>`), a OpenDota só devolve as partidas de quem expõe os dados públicos no Dota, e o placar do site já é público (cultura anti-anonimato). O que é do assinante é a análise: a tendência e o relatório só abrem para o dono. A lista simples abre para qualquer logado com a Steam vinculada (06/12/2026, Opção B) |
| Ranked é `lobby_type = 7` | É a fila ranqueada do Dota na OpenDota; normal, turbo e lobby de terceiros ficam de fora |
| Primeira importação: as 20 ranked mais recentes dos últimos 60 dias | Dá tendência no primeiro dia sem varrer o histórico inteiro |
| A página busca na hora (lista com mais de 10 minutos) e o cron renova a cada 3 horas | Quem abre a página vê a partida que acabou de jogar; quem não abre não gasta chamada à toa |
| A lista curta do relatório grátis não marca a lista da pessoa | Quem assina logo depois do grátis tem a importação completa na hora, sem esperar as 3 horas do cron |
| Relatório determinístico, ilimitado para o assinante | Não custa nada: é conta em milissegundos sobre o JSON que já está guardado, sem API paga. O custo externo é a importação (OpenDota), e ela tem cadência própria, não depende de quantos relatórios a pessoa abre |
| Relatório guardado por partida, com a versão das regras | Abre igual na segunda visita; muda a regra, sobe `RELATORIO_VERSAO` e o relatório antigo se refaz sozinho na próxima visita. Chegou a análise do replay depois, ele também se refaz (`completo` era falso) |
| O relatório grátis é da última ranked, uma vez por pessoa que nunca teve relatório | É a demonstração mais forte (a partida que ela acabou de jogar). Quem já teve relatório como assinante já viu o valor |
| A posição vem do `position_est` da OpenDota; na partida do site, da posição atribuída no matchmaking | É a mesma fonte que o motor de MMR usa; sem as duas, a função cai no patrimônio (os 2 menores de cada time são suporte) |
| A faixa vem do `rank_tier` do jogador na partida | É a medalha da Valve naquela partida, a mesma régua das 5 faixas do `/meta` |
| A mediana do herói vem de `/benchmarks` da OpenDota, guardada 7 dias em `dota_meta_cache` | O percentil já vem na partida, mas o custo em ouro pede o valor da mediana. É de todas as medalhas (a OpenDota não separa por faixa) e o texto diz isso |
| Os tempos de item vêm das builds do `/meta` (`dota_hero_week`), que a tarefa `meta-herois` já busca | Nenhuma chamada nova à STRATZ: combinação sem dado faz a regra do item ficar de fora, sem pedir à fila |
| Chave `minhas_partidas` autoritativa; o servidor local do teste lê a linha `minhas_partidas_e2e` por `MINHAS_PARTIDAS_FLAG_KEY` | Mesmo precedente da loja de Shards e da sala de voz: o teste nunca liga a chave de produção |

## As regras do relatório

Cada regra lê a partida inteira da OpenDota (e a linha do tempo que o placar já monta) e devolve constatações. Cada constatação tem a regra, o tipo (acerto ou erro), o minuto, o custo, os números que a justificam (`medida`) e o texto fixo na voz do PPA. O custo é em ouro; quando a regra mede tempo (item atrasado), o tempo vale o ouro que a pessoa faz por minuto, só para ordenar. Texto e limiares em `src/lib/analise/relatorio/`.

| Regra | Precisa da análise do replay | Erro quando | Acerto quando | Custo do erro |
|---|---|---|---|---|
| Metas da Fórmula aos 10 e aos 20 min | sim | ouro (total ganho) abaixo de 5.000 aos 10 e 10.000 aos 20 (core); metade para suporte | bateu a meta | o que faltou aos 10; aos 20, só o que a distância cresceu depois dos 10 |
| Ouro por minuto (sem a análise do replay) | não | GPM abaixo de 500 (core) ou 250 (suporte) | GPM na meta | a falta por minuto vezes a duração |
| Mortes sem luta por perto | sim | cada janela de 10 minutos com morte fora de luta (agrupada: "morreu 3 vezes entre 10 e 20 min") | nenhuma morte nos 10 primeiros minutos | ouro perdido + ouro entregue ao inimigo + farm parado enquanto morto |
| Lutas | sim | luta grande (3 mortes ou mais) que o time perdeu sem você, estando vivo | presença em 70% das lutas ou mais | o ouro que o time perdeu nessas lutas |
| Rota aos 10 min (core) | sim | patrimônio 600 ou mais atrás do adversário da rota | 600 ou mais à frente | a diferença |
| Last hits aos 10 min (core) | sim | 10 criaturas ou mais atrás do adversário da rota | 10 ou mais à frente | criaturas a menos vezes 40 de ouro |
| Visão (suporte) | sim | menos de 0,3 Ward e Sentry por minuto | 0,5 por minuto ou mais | sem custo em ouro |
| Recompra | sim | morreu de novo até 60 s depois de recomprar | o time fez objetivo até 120 s depois | preço da recompra (200 + patrimônio / 13) + a morte |
| Item atrasado (meta da faixa) | sim | item núcleo da faixa 4 min ou mais depois da mediana | 3 min ou mais antes | o atraso (em minutos) |
| Mediana do herói (benchmark) | não | percentil 25 ou menos (o pior de ouro, XP, last hits, dano, torre ou cura, conforme a função) | percentil 75 ou mais | no ouro por minuto, a falta para a mediana vezes a duração |
| Nota de desempenho (motor de MMR v5) | não | nota 0,35 ou menos | nota 0,65 ou mais | sem custo em ouro |

O resumo pega até 3 acertos e os 3 erros que mais custaram, no máximo um de cada grupo (farm, rota, mortes, lutas, visão, recompra, item, mediana, nota), para não repetir a mesma história. A tarefa é a da regra cujos erros somam o maior custo; sem erro, a tarefa é manter o que funcionou.

## Banco (migration 227)

- `ranked_partidas`: o estado de cada ranked importada (uma linha por partida, dividida entre os donos): início, duração, arquivo no Storage, análise do replay e os pedidos dela. Só o servidor lê e grava.
- `minhas_partidas`: o vínculo da pessoa com a ranked e o resumo da linha dela (herói, resultado, abates, mortes, assistências, ouro e experiência por minuto, posição, função e nota). Cada um lê só as suas; só o servidor grava.
- `minhas_partidas_conta`: quando a lista de cada pessoa foi pedida à OpenDota e o último erro. Cada um lê a sua; só o servidor grava.
- `relatorios_partida`: o relatório guardado (JSON validado), a versão das regras, se veio com a análise do replay e se é o grátis (um por pessoa, índice único). Cada um lê os seus; só o servidor grava.
- Bucket privado `ranked-partidas` (só `application/gzip`, até 5 MB), sem política: só a service role lê e grava.
- Chave `minhas_partidas`, desligada.

Aplicada pela Management API com `montar-migration.mjs` e versão por data; nunca `supabase db push`.

## Chamadas externas e custo

- OpenDota (sempre por `openDotaFetch`, com a chave): por assinante, 1 lista a cada 3 horas (8 por dia) mais umas 4 chamadas por ranked nova (a partida, o pedido da análise e as voltas até ela chegar). Quem joga 5 ranked por dia gasta perto de 28 chamadas por dia; 100 assinantes, perto de 2.800. O preço por chamada da chave da OpenDota não foi conferido nesta frente (a página de preços não abre sem navegador): NÃO CONFIRMADO.
- `/benchmarks` da OpenDota: 1 chamada por herói a cada 7 dias, na hora do relatório.
- STRATZ: nenhuma chamada nova (as builds do meta já estão no banco).
- Storage: uns 60 a 80 KB por ranked em gzip. 1 GB guarda perto de 13 mil partidas.
- Relatório: zero (conta local).

## Como se prova

- `pnpm test`: as regras puras (lista da OpenDota, plano de importação, resumo e nota, tendência, acesso, chave de teste e cada regra do relatório com as partidas reais 9112676726 e 9112644603).
- `scripts/seguranca/minhas-partidas.sql`: as quatro tabelas e o bucket (RLS, quem lê, quem grava, dado torto recusado). Termina num erro proposital com `RESULTADO`; cada item `=ok`.
- O lobby do site se prova pelo teste puro (`liga.test.ts`: as linhas de `match_players` dão o mesmo resumo e o mesmo relatório da resposta inteira da OpenDota). Uma partida falsa em `matches` no banco de produção entraria nos feeds e no aviso de resultado do Discord.
- `pnpm analise:e2e` (servidor local com o banco real, chave `minhas_partidas_e2e`): jogador de teste com Battlepass de teste, ranked importadas de uma conta pública real, placar, a aba Histórico da conta (e o redirect de `/minhas-partidas` para ela), relatório, bloqueio de quem não assina, relatório grátis e capturas em 1920x1080 e 3440x1440. Apaga o jogador e o que foi importado no fim. Rodar com `node <scratchpad>/rodar-com-branch.mjs <clone> <cópia principal> scripts/analise/e2e.mjs 3130 MINHAS_PARTIDAS_FLAG_KEY=minhas_partidas_e2e`.

## Definição de pronto

Denominador fechado: **12 critérios**. Cada um se responde com sim ou não sem ler o código.

| # | Critério | Como se prova | Estado |
|---|---|---|---|
| A1 | As decisões do PPA estão escritas com as frases dele (preço, liga grátis, relatório grátis, relatório sem IA) | esta página, seção "O que o PPA decidiu" | sim, 02/12/2026 |
| A2 | Tipos, lint, testes e build fecham | `pnpm typecheck`, `pnpm lint`, `pnpm test` e `pnpm build` saem com 0 (job `verificar` do CI) | sim no localhost, 02/12/2026 (1.421 testes, 90 da análise; lint sem erro); o CI confere no PR |
| A3 | As tabelas novas e o bucket seguram: visitante e logado não gravam nada, cada um lê só as suas linhas, o bucket é privado e o banco recusa dado torto | `scripts/seguranca/minhas-partidas.sql` com todos os itens "=ok" (e vermelho antes da migration) | sim, 02/12/2026 (banco de produção, nada gravado: 17 itens vermelhos antes da migration, 44 de 44 depois; `funcoes-abertas.sql` vazio) |
| A4 | Cada regra do relatório tem teste com partida real que confere o erro, o acerto, o minuto e o custo | `pnpm test` (arquivos `src/lib/analise/relatorio/*.test.ts`) | sim, 02/12/2026 (as 14 regras, com as partidas 9112676726 e 9112644603; vistos falhando antes do código) |
| A5 | A importação traz ranked de uma conta pública real: a lista, o JSON no bucket, o resumo de cada uma e o pedido da análise do replay | `pnpm analise:e2e`; o pedido da análise, `pnpm test` (`plano.test.ts`) | sim no localhost, 02/12/2026 (20 ranked da conta 1667196039, 5 inteiras no bucket na primeira visita, todas com posição, função e nota). O pedido da análise só pela regra: as ranked da conta já vinham analisadas |
| A6 | O placar da ranked importada abre com as abas, sem MMR | `pnpm analise:e2e` | sim no localhost, 02/12/2026 (partida 9105820359, só da importação) |
| A7 | A aba Histórico da conta mostra só as ranked importadas, a tendência e os links; a partida do lobby continua entrando no relatório pelo mesmo resumo e pelo mesmo relatório, mas não aparece na lista (fica na aba Histórico e em `/partidas`) | `pnpm analise:e2e` para as ranked; `pnpm test` (`src/lib/analise/liga.test.ts`) para o relatório do lobby | sim, 02/12/2026 (20 linhas e a tendência no localhost; o lobby pelo teste); a separação da lista é de 06/12/2026 |
| A8 | O relatório mostra até 3 acertos, os 3 erros com minuto e custo e a tarefa, e abre igual na segunda visita (guardado) | `pnpm analise:e2e` | sim no localhost, 02/12/2026 (partida 9112644603: 2 erros, 3 acertos e a tarefa; a segunda visita não montou de novo) |
| A9 | Quem não assina e não tem a Steam vê o que é e como assinar, sem o conteúdo, e o relatório grátis sai uma vez só; quem tem a Steam vê a lista simples na aba Histórico da conta e o convite do Battlepass | `pnpm analise:e2e` | sim no localhost, 02/12/2026 (grátis da partida 9112676726; depois dele, só o link para ele; sem ranked pública, o recado e nada gravado; relatório de outra pessoa bloqueado; visitante vê o Entrar); a lista simples é de 06/12/2026 |
| A10 | Com a chave desligada, a lista (`/minhas-partidas` vira 404 em vez de redirecionar) e o placar das ranked importadas somem para todos, inclusive o admin | `pnpm analise:e2e` | sim no localhost, 02/12/2026 (página 404 e placar não encontrado, com o jogador de teste como admin) |
| A11 | Capturas em 1920x1080 e 3440x1440 da aba Histórico da conta, do relatório e do placar | arquivos do `pnpm analise:e2e` | sim, 02/12/2026 (página, relatório do assinante, relatório grátis, explicação e placar da ranked, nas duas telas) |
| A12 | Em produção, com a chave ligada, o cron importa as ranked de um assinante real | a tarefa `minhas-partidas` no `cron_task_status` e as linhas do assinante | não: depende do PPA ligar a chave |

### O que o percentual não significa

- 11 de 12 (o que falta é ligar a chave em produção) não quer dizer que alguém assinou: prova que a análise funciona, não que vende.
- O relatório não substitui a leitura do replay: ele aponta onde o ouro e o tempo foram embora, pelos números da OpenDota.
- A mediana do herói é de todas as medalhas; só os tempos de item são da faixa da pessoa.

## Análise na live (benefício do Battlepass)

Pedido do PPA em 02/12/2026: "Se a pessoa for assinante, ela tem o direito de requisitar uma análise na live. Se eu estiver na live, só ela chegar lá e falar, PPA, toma esse ID aqui e analisa para mim. Se ela for assinante, ela tem o direito de ganhar uma análise por mês na live." Não é sorteio: todo assinante tem direito a uma por mês.

### Como funciona

1. Quem assina escolhe uma partida na aba Histórico da conta do perfil (o ícone de transmissão na linha da partida, ou o botão "Pedir análise na live" no relatório) e, se quiser, escreve uma linha (até 140 letras) do que o PPA deve olhar. A confirmação diz que o pedido usa a análise do mês.
2. O pedido entra na fila do PPA em `/admin/loja/analises`, ligada à mesa da live (`/admin/loja/fila`) pelo link "Análises na live" com quantos esperam, e avisa o PPA no canal de vendas do Discord, como o aviso de venda. A fila mostra o nick, a medalha, o herói, o resultado, o link do placar e a linha da pessoa, do pedido mais antigo para o mais novo.
3. O PPA marca "analisada", podendo colar o link do momento no VOD da live (o link pode entrar depois, quando o VOD existir), ou "recusada", com o motivo em uma linha.
4. Quem pediu vê o estado na faixa "Análise na live" da aba Histórico da conta do perfil e do relatório: na fila da live, analisada em dd/mm com o link do VOD, ou recusada com o motivo; e até quando vale o pedido do mês, ou a partir de quando vem o próximo. A partida pedida leva a marca na lista.
5. Quem não assina não vê o botão: na explicação de Minhas partidas, a análise na live entra como um dos itens do Battlepass.

### As regras e onde cada uma fica garantida

| Regra | Garantida por |
|---|---|
| Uma análise por janela de 30 dias do período pago: o mensal tem uma janela (o período inteiro); o anual, 12, contadas do começo do período, e a 12ª leva o resto do ano. A mesma conta do bônus de Shards do anual | índice único `analise_live_um_por_periodo` (pessoa e começo da janela, nos pedidos na fila ou analisados) e a função `analise_live_pedir` |
| Com um pedido na fila, nenhum outro, nem em janela nova, até ele ser feito ou recusado | índice único `analise_live_um_aberto` e `analise_live_pedir` |
| A recusa devolve o direito da janela | os dois índices só contam pedidos na fila ou analisados |
| Só quem tem o Battlepass ativo pede | `battlepass_ativo` dentro de `analise_live_pedir`; a tela só mostra o botão a quem assina |
| O pedido abre no 8º dia de cada assinatura nova, quando acaba a garantia de 7 dias (a carência); antes, o botão aparece e a confirmação diz em uma linha quando abre. A renovação do cartão e o Pix pago com o Battlepass valendo não reabrem a carência | `analise_live_pedir` (resultado `carencia`, com a data em `libera_em`; migration 310) e, na tela, `benefitsStartAt` (`src/lib/battlepass/contract.ts`); spec em `docs/battlepass/spec.md`, "Garantia a cada assinatura nova" |
| Só para a própria partida: a ranked importada (`minhas_partidas`) ou o lobby do site em que a pessoa jogou (`match_players`) | `analise_live_pedir`, com a pessoa da sessão |
| Recusada e analisada não voltam atrás; a analisada só troca o link do VOD | `analise_live_decidir` |
| Ninguém cria, muda ou apaga pedido pelo navegador | RLS (cada um lê só os seus) e as funções só para a chave de serviço |

### Decisões técnicas (agente, 02/12/2026)

| Decisão | Por quê |
|---|---|
| A janela vem do pagamento pago que vale agora (`period_start` e `period_end`); sem pagamento, da própria assinatura (do começo até `next_payment_date`) | É o período que a pessoa pagou: o Pix pago adiantado só vale quando o período dele chega, e as janelas casam com o bônus de Shards do anual (migration 250) |
| Janelas do período = o maior entre 1 e os dias do período divididos por 30, arredondado para baixo, e não a coluna `plano` | O mensal no cartão tem de 28 a 31 dias (a data é do Mercado Pago) e continua com uma janela; o anual tem 12. Não depende da coluna da frente do anual |
| Na folga de 3 dias do cartão (o período acabou e a renovação não chegou), vale a última janela | A folga não dá direito novo |
| O pedido grava o herói, o resultado e a medalha da partida | A fila do PPA abre sem ir à OpenDota. A medalha é a da Valve naquela partida (`rank_tier`); sem ela, a do cache de carreira, a mesma do mini-perfil |
| Só o servidor grava (chave de serviço), com a pessoa da sessão, e o banco confere tudo de novo | O padrão do site: o navegador nunca grava, e o limite fica no banco, não só na tela |
| Na lista, o botão é o ícone (o nome vai no rótulo e na dica do mouse); no relatório, o botão inteiro | A coluna de ações da lista já leva Placar e Relatório: o texto inteiro empurraria o nome do herói |
| A fila numa página própria, ligada à mesa da live, e não dentro da mesa | A mesa cabe inteira na tela durante a live; cada decisão pede um campo de texto |
| Pedido de teste (`is_test`) não aparece na fila de produção e avisa só o canal de teste do Discord | O mesmo cuidado da loja |
| A chave é a mesma `minhas_partidas` | O pedido vive na aba Histórico da conta do perfil; desligada, a fila do admin e o link da mesa somem para todos, inclusive o admin |

### Banco (migration 280)

- `analise_live_pedidos`: o pedido (pessoa, partida, de onde ela veio, herói, resultado, medalha, a linha), o estado (na fila, analisada ou recusada), a janela em que nasceu, o link do VOD, o motivo, quando e quem decidiu, e a marca de teste. Cada um lê os seus; só o servidor grava.
- `analise_live_janela_de` (a janela de um período, pura), `analise_live_janela` (a janela da pessoa agora), `analise_live_pedir` e `analise_live_decidir`: só a chave de serviço chama.
- Aplicada pela Management API com `montar-migration.mjs`, versão `20261202160813`; nunca `supabase db push`.
- Migration 310 (`garantia_por_assinatura`, versão `20261202233930`): `analise_live_pedir` confere a carência da assinatura nova logo depois do Battlepass ativo, pela `battlepass_contratacao`.

### Como se prova

- `pnpm test`: `src/lib/analise/live.test.ts` (a janela do mensal, do cartão e do anual, a folga do cartão, o período pago e a situação do pedido: a carência da assinatura nova, pedido na fila, janela usada, recusa e a janela 2 do anual) e `live-aviso-texto.test.ts` (o aviso do Discord sem formatação nem menção injetada). Vistos falhando antes do código.
- `scripts/seguranca/analise-na-live.sql`: a janela do banco igual à do teste puro, o dono, a própria partida (ranked e lobby do site), o Battlepass, a carência da assinatura nova (recusa com a data antes do 8º dia, abre no 8º e a renovação não reabre), um por janela, um na fila, a recusa que devolve, as mudanças que não valem, o dado torto e o navegador. Termina num erro proposital com `RESULTADO`; cada item `=ok`.
- `pnpm analise:live-e2e` (servidor local com o banco real, chave `minhas_partidas_e2e`): assinante de teste com Battlepass de teste e as ranked de uma conta pública, o pedido pela lista com a linha, a fila do admin, o aviso no canal de teste do Discord, a recusa que devolve o direito, o pedido pelo relatório, a analisada com o VOD, o estado para quem pediu, o segundo pedido recusado pelo banco, quem não assina sem o botão e o navegador sem poder mudar nada. Tira as capturas em 1920x1080 e 3440x1440 e apaga tudo que é de teste. Rodar com `node <scratchpad>/rodar-com-branch.mjs <clone> <cópia principal> scripts/analise/live-e2e.mjs 3141 MINHAS_PARTIDAS_FLAG_KEY=minhas_partidas_e2e`.

### Definição de pronto da análise na live

Denominador fechado: **8 critérios**.

| # | Critério | Como se prova | Estado |
|---|---|---|---|
| L1 | A decisão do PPA está escrita com a frase dele | esta seção | sim, 02/12/2026 |
| L2 | Tipos, lint, testes e build fecham | `pnpm typecheck`, `pnpm lint`, `pnpm test` e `pnpm build` saem com 0 | sim no localhost, 02/12/2026 (1.463 testes, 23 da análise na live; lint sem erro); o CI confere no PR |
| L3 | A regra da janela (mensal e anual) e o bloqueio pelo pedido na fila têm teste puro visto falhando antes | `pnpm test` (`live.test.ts`) | sim, 02/12/2026 (20 testes, os 20 vermelhos contra o esboço) |
| L4 | O banco garante o dono, a própria partida, o Battlepass, um por janela, um na fila, a recusa que devolve e que o navegador não muda nada | `scripts/seguranca/analise-na-live.sql` | sim, 02/12/2026 (banco de produção, nada gravado: 25 itens vermelhos antes da migration, 52 de 52 depois) |
| L5 | De ponta a ponta: pede, aparece na fila do admin com os dados, a recusa devolve o direito, a analisada com o VOD aparece para quem pediu, o segundo pedido no período é recusado e quem não assina não vê o botão | `pnpm analise:live-e2e` | sim no localhost, 02/12/2026 (19 de 19, duas rodadas, banco real; nada de teste sobrou) |
| L6 | Cada pedido avisa o PPA no Discord | `pnpm analise:live-e2e` (canal de teste) | sim no localhost, 02/12/2026 (a mensagem [TESTE] chegou ao canal de teste com a partida, a linha e o link da fila); o canal de vendas de verdade só com a chave ligada |
| L7 | Capturas em 1920x1080 e 3440x1440 da página, da confirmação, do relatório e da fila do admin | arquivos do `pnpm analise:live-e2e` | sim, 02/12/2026 (disponível, confirmação, na fila, relatório com o botão, analisada, fila do admin antes e depois, mesa com o link e a explicação para quem não assina) |
| L8 | Em produção, com a chave ligada, um assinante real pede e o PPA decide | a linha em `analise_live_pedidos` e a decisão | não: depende do PPA ligar a chave |

7 de 8 (o que falta é ligar a chave em produção) não quer dizer que alguém pediu: prova que o pedido, o limite e a fila funcionam, não que o benefício vende.

## Fora de agora

- A IA que reescreve o texto a partir das constatações (a estrutura já guarda os números de cada uma).
- A novidade em `changelog_entries`: entra no dia em que o PPA ligar a chave.
- A imagem do link (og:image) do placar da ranked importada: o link abre, mas a imagem de compartilhamento continua a das partidas do site.
- Limpeza por idade dos arquivos no bucket: o gatilho é o Storage passar de 70% do plano.
- A reprodução do STRATZ (heróis no minimapa) para a ranked importada: gastaria a cota da STRATZ que o meta usa.
- Análise na live: avisar a pessoa (Discord ou e-mail) quando o PPA decidir; hoje ela vê o estado na página.
- Análise na live: a pessoa cancelar o próprio pedido; hoje o PPA recusa, e a recusa devolve o direito.

## Ensaio do banco sem produção ou Discord

`bash scripts/battlepass/ensaio-bootstrap-supabase.sh --com-analise` monta a base descartável,
com rede desativada, sem portas publicadas e sem tarefas agendadas. Um assinante e um admin
fictícios percorrem pedido, recusa, novo pedido, entrega, inclusão posterior do VOD e
bloqueio de outro pedido na mesma janela. O rollback é conferido no fim.

Esse ensaio roda as funções reais do banco sobre um conjunto fixo de migrations. Não
valida interface no navegador, acesso autenticado em produção, entrega de avisos ou compra
no provedor. Não substitui um pedido real.
