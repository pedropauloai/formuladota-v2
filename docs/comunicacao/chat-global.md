# Chat global: a conversa de todo o site no chat de baixo

Aberta em 02/12/2026, a pedido do PPA: "Eu gostaria que o chat fosse um pouco maior também, horizontalmente. O chat que fica na parte inferior, sobreposto. E aí, que tivesse uma conversa global ali, para que todo mundo pudesse falar entre si. É claro que tem que ter, né, as abas separadas para quando for uma conversa individual, a conversa do grupo e tudo mais."

Estado: pronto atrás da chave `chat_global`, desligada. O PPA liga depois de ver. DoD: seção "Chat global" de [docs/definicao-de-pronto.md](../definicao-de-pronto.md).

## O que muda

- **O chat de baixo fica mais largo.** Antes, 360 px fixos. Agora ocupa o meio da tela entre o mini perfil (esquerda) e o botão de jogar (direita), até 640 px; na tela de 1440 de altura, 860 px; no celular, a largura da tela (antes ele não aparecia no celular).
- **Abas.** Global (abre primeiro), Grupo (com grupo ou party), Sala (com sala aberta, como antes) e uma por conversa individual. As conversas individuais e de grupo continuam como estavam, só organizadas em abas. A aba com mensagem nova ganha a marca de não lida.
- **Conversa global.** Todo o site lê; só quem está logado escreve. Visitante, com a chave ligada, vê o chat só com a Global e o botão "Entrar com o Discord" no lugar do campo.
- **Moderação desde o primeiro dia.** Ritmo, repetição, lista de palavras, denúncia, apagar e silenciar, tudo registrado, e a página `/admin/chat`.

## Chave

`chat_global`, desligada. Desligada, nada da conversa global aparece para ninguém, inclusive o admin (a regra de chave autoritativa do projeto): sem a aba Global, o visitante não vê o chat, `/admin/chat` responde 404 e as ações recusam. A largura nova e as abas organizadas valem com a chave desligada (são o chat de sempre).

O teste usa a linha `chat_global_e2e`, lida só pelo servidor local de desenvolvimento quando `CHAT_GLOBAL_FLAG_KEY=chat_global_e2e` (o mesmo desenho da conduta, da loja de Shards e da sala de voz). Nesse modo o site só lê e grava mensagem de teste (`is_test`), no tópico `chat-global-teste`; o de produção só enxerga as reais, no `chat-global`.

## Regras, cada uma com o porquê

| Regra | Por quê |
|---|---|
| Só quem está logado escreve. O visitante lê e vê o botão de entrar com o Discord, que volta para a mesma página. | Anonimato é proibido no FORMULADOTA: toda mensagem sai com o nick e a foto de uma conta identificada, e a reputação fica no nick. |
| A mensagem tem de 1 a 300 letras, numa linha (quebras e espaços seguidos viram um espaço). | O mesmo limite do chat da sala; a conversa global é de frases curtas. |
| Ritmo: no máximo uma mensagem a cada 3 s por pessoa. O navegador avisa na hora ("Espere 2 s para mandar outra."); o banco confere de novo ao gravar, com trava por pessoa e no relógio dele. | O número é do pedido. O banco confere porque dois pedidos colados (duas abas) passariam juntos e o relógio do servidor do site pode diferir do banco em segundos (visto na sala, migration 201). |
| Repetição: a mesma mensagem da própria pessoa em menos de 5 minutos é recusada. Maiúscula, acento, pontuação e número no lugar de letra não disfarçam ("BOM DIA!!" repete "bom dia"); mensagem só de emoji compara pelo próprio texto. | "Mensagem repetida em sequência é recusada" mira o copiar e colar em série. Os 5 minutos deixam o "gg" da partida seguinte passar. |
| Lista de palavras: a mesma da conduta (`conduta_palavras`, editável em `/admin/conduta`), com a mesma comparação (`acharPalavras`: maiúscula, acento, letra repetida e número no lugar da letra). A mensagem é barrada antes de gravar, e quem escreveu lê em uma linha: "A mensagem tem uma palavra que o chat não aceita." | A lista é reaproveitada sem misturar com a punição da liga: no chat ela só barra, não gera evidência nem degrau. O aviso não diz qual palavra, para não ensinar a contornar. |
| A mensagem barrada fica no registro só com os termos achados (sem o texto), no máximo uma linha por pessoa a cada minuto. | Basta para o PPA ver quem insiste; o texto ofensivo não fica guardado, e quem martela o botão não enche o banco. |
| Denúncia: qualquer logado denuncia a mensagem de outra pessoa (nunca a própria), pelos motivos da sala de voz, com detalhe opcional; uma por pessoa e mensagem, até 5 por hora. A denúncia guarda a cópia do texto e avisa o PPA no canal privado do Discord (a de teste vai ao canal de teste). | O mesmo desenho da denúncia da sala (ECA Digital, arts. 28 e 29: canal de denúncia identificado). A cópia vale mesmo depois de a mensagem sair. |
| Só o admin apaga e silencia, pelo botão direito ou pelos botões do mouse na própria mensagem, e pelas denúncias em `/admin/chat`. | É o PPA quem modera; a conta comum não tem essas ações nem na tela nem no servidor. |
| Apagar tira a mensagem do chat de todo mundo na hora, guarda a cópia no registro e dá as denúncias dela por resolvidas. | Quem viu a mensagem para de ver; o registro guarda o que foi apagado para a auditoria. |
| Silenciar no global: 1 hora, 1 dia, 7 dias ou para sempre, contados no relógio do banco. Vindo de uma mensagem, a janela já marca apagá-la junto. O silêncio novo toma o lugar do vigente, as denúncias abertas contra a pessoa viram resolvidas e o admin não é silenciado. O silenciado continua lendo e vê "Você está silenciado no chat global até 02/12, 21:03." no lugar do campo. | Os quatro prazos são os do pedido. O silêncio vale só para o chat global: a liga, a sala e as conversas individuais seguem com as regras delas. |
| Tirar o silêncio antes do prazo marca a linha (quem tirou e quando); nada se apaga. | Auditoria: o histórico de silêncios da pessoa fica inteiro. |
| Conta banida, ou suspensa dentro do prazo, não escreve. | A mesma regra do middleware do site (`behavior_status`). |

## Tempo real

A mensagem nova e a apagada vão aos navegadores pelo **Broadcast do Realtime** do Supabase, o mesmo cliente e a mesma conexão do chat que já existia (que usa o `postgres_changes`), num **canal privado** publicado pelo próprio banco (`realtime.send`, dentro da função que grava).

- **Por que Broadcast e não `postgres_changes`.** O `postgres_changes` entrega a linha da tabela a cada assinante depois de conferir a RLS de cada um; num canal de todo o site, com visitante, isso é uma consulta por pessoa a cada mensagem, e a linha teria colunas que não são públicas (a chave da repetição, o `is_test`). O Broadcast leva só o que a função monta: id, autor, nick, foto, texto e hora (`_chat_global_linha`).
- **Por que privado.** Num canal público qualquer navegador publica para os outros com a chave anon: um "nick" falso escreveria no chat de todo mundo sem passar pela moderação. No privado, a política de `realtime.messages` (`chat_global_ouvir`) deixa visitante e logado só ouvirem os dois tópicos, e não existe política de escrita. Medido em 02/12/2026 (`sonda-canal`, e o e2e repete): o que o banco publica chega ao visitante; o que um navegador forja, no canal privado ou no público de mesmo nome, não chega a ninguém do chat.
- **Só com o chat aberto.** A ChatBar assina o canal quando o chat abre e solta quando fecha. O plano grátis do Supabase tem 200 conexões simultâneas de Realtime e 2 milhões de mensagens por mês, e cada mensagem conta uma vez por pessoa ouvindo: com o chat fechado, a página não gasta nada disso. Por isso a marca de não lida da Global só existe com o chat aberto em outra aba, e o número do botão recolhido soma só as conversas da pessoa (grupo, sala e individuais).
- **A cada conexão, lê as 50 últimas** (a primeira e a que volta depois de cair). A leitura manda no que ela cobre: a mensagem apagada enquanto a conexão estava fora some, e a que chegou pelo canal depois da leitura fica.
- **Uma assinatura por página.** O tópico é fixo e o cliente do Supabase reaproveita o canal pelo nome; só a ChatBar assina (`use-chat-global.ts`), para não repetir a armadilha registrada na memória do sistema social.

## Guarda

**30 dias, e no máximo as 5.000 mensagens mais novas de cada ambiente** (produção e teste), apagadas pelo cron do site (tarefa `chat-global`, a cada minuto; rodada sem nada a apagar fica neutra).

- 30 dias é o prazo do chat da sala de voz, que tem a mesma função de moderação; a denúncia chega em horas ou dias.
- O teto de 5.000 segura o banco do plano grátis (500 MB) num pico: 5.000 mensagens de até 300 letras dão cerca de 2,5 MB. O chat mostra as 50 últimas ao abrir e guarda até 200 na tela.
- O que a moderação precisa não depende da mensagem: a denúncia e o registro guardam a cópia do texto. Denúncias, silêncios e as ações do admin não se apagam sozinhos nesta versão, como na sala; o registro das mensagens barradas pela lista sai com 30 dias.

## Largura

| Tela | Largura do painel | Por quê |
|---|---|---|
| Celular (até 639 px) | a tela menos 16 px; o botão, só o ícone, no canto esquerdo | o canto direito é do botão de jogar; o painel sobe acima dele (o botão tem 52 px e fica a 20 px do fim) |
| 640 a 1023 px | até 440 px | sem a coluna da direita, no meio |
| 1024 a 1535 px | `100vw - 728 px`, entre 360 e 640 px | o mini perfil ocupa até 348 px à esquerda e o botão de jogar até 348 px à direita |
| 1536 px em diante | `100vw - 768 px`, entre 360 e 640 px (640 em 1920) | os dois cantos ocupam 368 px cada |
| 1440 de altura (3440x1440, 2560x1440) | 860 px, com o texto maior | o mesmo gatilho do `v2Page`, que cresce a página 1,33x (variante `tela1440` em `globals.css`) |

A lista tem 300 px de altura (440 px na tela de 1440 de altura; 45% da altura no celular), igual em todas as abas. O painel aberto cobre o meio da página, por escolha de quem abre; a barra de cima, o mini perfil com o grupo, a coluna da direita e o botão de jogar continuam livres (o e2e mede em 1920, 3440, 1366 e 390).

## Dados e segurança

Migration `300_chat_global.sql`, aplicada pela API de gestão e registrada como `20261202222825`.

| Tabela | O que guarda | Quem lê | Quem escreve |
|---|---|---|---|
| `chat_global_mensagens` | autor, texto, a chave da repetição, `is_test`, hora | admin (RLS); o resto pelo servidor | só `chat_global_enviar` |
| `chat_global_silencios` | quem, prazo (`1h`, `1d`, `7d`, `sempre`), motivo, a mensagem de onde veio, quem silenciou, quem tirou | admin | `chat_global_silenciar`, `chat_global_remover_silencio` |
| `chat_global_denuncias` | mensagem, autor, quem denunciou, cópia do texto, motivo, detalhe, situação | admin | `chat_global_denunciar`; o admin resolve e descarta |
| `chat_global_moderacao` | cada ação do admin (com a cópia do texto apagado) e cada mensagem barrada pela lista (só os termos) | admin | as funções acima |

- RLS nas quatro; visitante sem privilégio nenhum; logado sem `insert`, `update` nem `delete` em nenhuma.
- Toda função é só da chave de serviço (nenhuma abre para `anon` ou `authenticated`). O servidor confere a sessão (e o admin, nas de moderação) antes de chamar, e as de moderação conferem o admin de novo no banco.
- O que sai do banco para o navegador, pela leitura e pelo Broadcast, é a linha pública e nada mais; a identidade é a do site (o nick do perfil, a persona da Steam se faltar; a foto da Steam primeiro), a mesma da lista pública da `/liga`. Nunca o e-mail, o id do Discord ou a chave da repetição.

| Função | O que faz |
|---|---|
| `chat_global_enviar(autor, texto, chave, is_test)` | confere conta, silêncio, ritmo e repetição na trava da pessoa; grava e publica a linha |
| `chat_global_recentes(is_test, limite)` | as últimas (até 100), só a linha pública |
| `chat_global_apagar(admin, mensagem, motivo)` | apaga, registra a cópia, resolve as denúncias e publica "apagada" (só o id) |
| `chat_global_silenciar(admin, user, duracao, motivo, mensagem, apagar, is_test)` | silencia, registra e, se pedido, apaga a mensagem junto |
| `chat_global_remover_silencio(admin, silencio)` | tira o silêncio e registra |
| `chat_global_denunciar(denunciante, mensagem, motivo, detalhes)` | denuncia, com os limites |
| `chat_global_descartar_denuncia(admin, denuncia)` | descarta e registra |
| `chat_global_registrar_bloqueio(autor, termos, is_test)` | o registro da mensagem barrada pela lista |
| `chat_global_limpar()` | a guarda (30 dias e 5.000) |

## Telas

- **Chat de baixo** (`src/components/chat/`): `chat-bar.tsx` (lugar, abas, marca de não lida), `chat-global.tsx` (a aba Global: lista, botões do mouse, botão direito, pé com o campo, o silêncio ou o Discord), `silenciar-dialogo.tsx`, `chat-bar-pecas.tsx` (aba e escolha de conversa), `chat-lista.tsx` (a lista e o campo de escrever, iguais em todas as abas), `use-conversa-global.ts` (o estado e o envio). A denúncia usa a janela da sala (`components/sala/denuncia.tsx`). Regras puras em `src/lib/chat-global/`.
- **`/admin/chat`**: denúncias abertas (apagar a mensagem, silenciar quem escreveu, descartar), quem está silenciado agora (tirar o silêncio) e o registro das últimas 50 ações. O link "Chat global" aparece no menu do admin com a chave ligada.
- Textos em `messages/{pt,en,es}.json`, grupo `chat`.

## Provas

- **Regras** (`pnpm test`, `src/lib/chat-global/`): ritmo, repetição, lista de palavras, silêncio e tamanho em `regras.test.ts` (vistos falhando antes: 14 de 20 contra um esboço que aceitava tudo), a linha pública em `linha.test.ts`, as abas em `abas.test.ts`, as ações de cada um em `acoes.test.ts` e a chave em `flag-chave.test.ts`.
- **Banco**: `node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/chat-global.sql 4 10`, que termina sempre no erro proposital `RESULTADO: ...` (nada fica gravado nem vai ao Realtime) e passa com todos os itens `=ok` (55 em 02/12/2026). Fica vermelho quando a proteção é desfeita: escrita direta liberada, silêncio ignorado, canal público e ritmo de 0 s foram testados assim. `scripts/seguranca/funcoes-abertas.sql` continua vazio.
- **Ponta a ponta**: `pnpm chat:e2e` (servidor local com `CHAT_GLOBAL_FLAG_KEY=chat_global_e2e`): dois jogadores de teste amigos e no mesmo grupo, um admin e um visitante; a mensagem chega aos outros três em tempo real (cerca de 0,9 s), o Broadcast leva só o público, o forjado não chega, o ritmo e a repetição recusam no navegador e no servidor, a palavra da lista bloqueia e fica no registro, a denúncia chega ao `/admin/chat`, o admin apaga (some na hora) e silencia pelo chat, o silenciado não escreve, tirar o silêncio libera, as abas individual e de grupo seguem com a marca de não lida, e a largura em 1920, 3440, 1366 e 390. Capturas em 1920x1080, 3440x1440 e 390x844. Cria e apaga os próprios usuários; a chave de produção nunca é tocada.

## Para ligar

1. O PPA vê o chat no ar com a chave desligada (a largura e as abas) e liga a `chat_global` em `/admin/dashboard`.
2. Publicar a novidade no `/novidades` quando ligar (hoje nada da conversa global é visível, então não há novidade).
3. Se o chat encher, olhar as conexões de Realtime no painel do Supabase antes de subir de plano (US$ 25 por mês, decisão do PPA).

## Decisões abertas para o PPA

- Os números desta versão são propostas: 5 minutos da repetição, 5 denúncias por hora, a guarda de 30 dias e 5.000 mensagens. Mudam numa migration.
- A lista de palavras é a da conduta e é dele (`/admin/conduta`).

NÃO CONFIRMADO:

- O aviso da denúncia no Discord: o servidor local não tem o canal configurado, então o e2e não viu a mensagem chegar; o código é o mesmo da denúncia da sala.
- O comportamento com centenas de pessoas com o chat aberto ao mesmo tempo (o teto de 200 conexões do plano grátis): não foi medido sob carga.
- A tarefa `chat-global` do cron rodando no ar: a função foi provada no teste de banco, e a primeira rodada depois do deploy diz se o cron a chama.
