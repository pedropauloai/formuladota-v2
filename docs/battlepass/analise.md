# Minhas partidas e o Relatório do PPA (análise do Battlepass)

Frente aberta em 02/12/2026. O coração do novo Battlepass: as partidas de cada assinante (as ranked dele e as partidas dos lobbies do site), a tendência delas e um relatório por partida na metodologia do PPA. A página e o preço do Battlepass na `/planos` são de outra frente e não mudam aqui.

## O que o PPA decidiu (02/12/2026)

- Battlepass a R$ 49,90 por mês, com a análise. Nas palavras dele: "vai ter essa análise das rankeds e tudo mais, e também dos próprios jogos dos lobbies". Antes: "fazer com que o jogador possa ver as estatísticas das partidas ranked dele, da mesma forma como a gente tem as nossas estatísticas... e até mesmo fazer a análise por IA com base na... minha metodologia".
- A liga (os lobbies do site) é grátis; a análise é do assinante.
- Um primeiro relatório grátis para cada pessoa, para ela ver o valor antes de assinar (plano aprovado da progressão).
- Mudança de escopo no mesmo dia: o "Relatório do PPA" é determinístico, sem nenhuma chamada de IA. As constatações saem por regra, dos números que o site já tem, com a metodologia do PPA como limiar e texto fixo. A estrutura fica pronta para, no futuro, uma IA só reescrever o texto a partir das constatações; essa parte não se constrói agora.

## O que entra

1. **Importação das ranked do assinante.** Para quem tem o Battlepass ativo e a Steam vinculada (`steam_links`), a lista das ranked recentes vem da OpenDota (`/players/{conta}/matches?lobby_type=7`) e cada partida inteira (`/matches/{id}`) fica guardada em gzip no bucket privado `ranked-partidas`. A análise do replay é pedida como no placar da galera (até 3 pedidos, com a mesma espera). Duas portas: a página busca na hora quando a lista do assinante passou de 10 minutos, e o cron do site (tarefa `minhas-partidas`) renova a lista de cada assinante a cada 3 horas e completa as partidas pendentes.
2. **O placar completo.** `/partida/historico/<id>` abre a ranked importada com as mesmas abas do placar da galera (o JSON da OpenDota montado pelo mesmo código), sem MMR e sem linha em `matches`. A ordem de resolução: partida do site, partida com a galera, ranked importada.
3. **Minhas partidas** (`/minhas-partidas`): as ranked importadas e as partidas dos lobbies do site, com a tendência (vitória por herói e por função, ouro e experiência por minuto, a nota de desempenho do motor de MMR por herói) e o link do placar e do relatório de cada uma.
4. **Relatório do PPA** (`/minhas-partidas/<id>`): 2 ou 3 acertos, os 3 erros que mais custaram (ordenados pelo custo, com o minuto) e uma tarefa para a próxima partida, escolhida pela regra que mais pesou. Guardado por partida.
5. **Acesso.** Quem não assina vê o que é e como assinar, sem o conteúdo, e pode pedir o relatório grátis da última ranked. Tudo atrás da chave `minhas_partidas`.

## Decisões técnicas (agente, 02/12/2026)

| Decisão | Por quê |
|---|---|
| O JSON das ranked vai para o Storage (bucket privado `ranked-partidas`, gzip), e o banco guarda só o estado e o resumo | O banco grátis tem 500 MB e já usa 183 MB; uma partida analisada ocupa 141 KB comprimida no banco (média medida em `party_match_raw`), e 100 assinantes com 30 partidas passariam do limite. O precedente é a reprodução do STRATZ (migration 217) |
| O placar da ranked importada é público | É a mesma resposta pública da OpenDota (qualquer um abre `opendota.com/matches/<id>`), a OpenDota só devolve as partidas de quem expõe os dados públicos no Dota, e o placar do site já é público (cultura anti-anonimato). O que é do assinante é a análise: a lista, a tendência e o relatório só abrem para o dono |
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
- `pnpm analise:e2e` (servidor local com o banco real, chave `minhas_partidas_e2e`): jogador de teste com Battlepass de teste, ranked importadas de uma conta pública real, placar, Minhas partidas, relatório, bloqueio de quem não assina, relatório grátis e capturas em 1920x1080 e 3440x1440. Apaga o jogador e o que foi importado no fim. Rodar com `node <scratchpad>/rodar-com-branch.mjs <clone> <cópia principal> scripts/analise/e2e.mjs 3130 MINHAS_PARTIDAS_FLAG_KEY=minhas_partidas_e2e`.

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
| A7 | Minhas partidas mostra as ranked importadas, a tendência e os links; a partida do lobby entra pelo mesmo resumo e pelo mesmo relatório | `pnpm analise:e2e` para as ranked; `pnpm test` (`src/lib/analise/liga.test.ts`) para o lobby | sim, 02/12/2026 (20 linhas e a tendência no localhost; o lobby pelo teste) |
| A8 | O relatório mostra até 3 acertos, os 3 erros com minuto e custo e a tarefa, e abre igual na segunda visita (guardado) | `pnpm analise:e2e` | sim no localhost, 02/12/2026 (partida 9112644603: 2 erros, 3 acertos e a tarefa; a segunda visita não montou de novo) |
| A9 | Quem não assina vê o que é e como assinar, sem o conteúdo, e o relatório grátis sai uma vez só | `pnpm analise:e2e` | sim no localhost, 02/12/2026 (grátis da partida 9112676726; depois dele, só o link para ele; sem ranked pública, o recado e nada gravado; relatório de outra pessoa bloqueado; visitante vê o Entrar) |
| A10 | Com a chave desligada, a página e o placar das ranked importadas somem para todos, inclusive o admin | `pnpm analise:e2e` | sim no localhost, 02/12/2026 (página 404 e placar não encontrado, com o jogador de teste como admin) |
| A11 | Capturas em 1920x1080 e 3440x1440 da página, do relatório e do placar | arquivos do `pnpm analise:e2e` | sim, 02/12/2026 (página, relatório do assinante, relatório grátis, explicação e placar da ranked, nas duas telas) |
| A12 | Em produção, com a chave ligada, o cron importa as ranked de um assinante real | a tarefa `minhas-partidas` no `cron_task_status` e as linhas do assinante | não: depende do PPA ligar a chave |

### O que o percentual não significa

- 11 de 12 (o que falta é ligar a chave em produção) não quer dizer que alguém assinou: prova que a análise funciona, não que vende.
- O relatório não substitui a leitura do replay: ele aponta onde o ouro e o tempo foram embora, pelos números da OpenDota.
- A mediana do herói é de todas as medalhas; só os tempos de item são da faixa da pessoa.

## Fora de agora

- A IA que reescreve o texto a partir das constatações (a estrutura já guarda os números de cada uma).
- A novidade em `changelog_entries`: entra no dia em que o PPA ligar a chave.
- A imagem do link (og:image) do placar da ranked importada: o link abre, mas a imagem de compartilhamento continua a das partidas do site.
- Limpeza por idade dos arquivos no bucket: o gatilho é o Storage passar de 70% do plano.
- A reprodução do STRATZ (heróis no minimapa) para a ranked importada: gastaria a cota da STRATZ que o meta usa.
