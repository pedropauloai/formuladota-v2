# Funil da home

O que mede: das sessões do Brasil que entram pela home, quantas chegam à fila da party (`/party`, ou `/grupo` em espanhol), e quantas vagas são pagas pelo site.

## De onde vem o dado

- `site_visits`: uma linha por sessão (o id aleatório da aba), com a página de entrada, a origem (UTM e domínio) e o país (cabeçalho da Cloudflare).
- `site_pageviews` (migration 195, aprovada pelo PPA em 23/11/2026): a primeira passagem da sessão por cada caminho. O beacon (`src/components/analytics/visit-beacon.tsx`) manda cada caminho novo da aba uma vez; a rota `/api/visita` grava as duas tabelas.
- Nada identifica a pessoa: sem IP, sem usuário. Fora do domínio de produção (localhost, teste de ponta a ponta) tudo fica com `is_test = true`.
- `store_orders`: as vagas pagas (`status = 'pago'`, `is_test = false`, produto `vaga-na-party`).

## Como ler

```bash
node scripts/funil/ler.mjs                      # últimos 14 dias
node scripts/funil/ler.mjs --desde 2026-11-24   # a partir de uma data (Brasília)
```

Conta só sessões do Brasil; as de fora do Brasil (muito robô que passa no filtro) e as de teste aparecem à parte. As páginas por sessão só existem a partir do deploy da migration 195: antes disso, "chegou à fila" só vê quem já entrou pela `/party`.

## O teste da home nova

- Linha de base: do deploy da 195 até o deploy da home nova (alguns dias), com a home de antes.
- Teste: 14 dias a partir do deploy da home nova.
- Passa se pelo menos 20% das sessões do Brasil que entram pela home chegarem à fila e sair pelo menos uma vaga paga pelo site. Falha abaixo disso.
- O número de partida e a leitura ficam na nota compartilhada da sessão "home-e-design".

## Prova

- `pnpm test` (inclui `src/lib/funil/paginas.test.ts`: o caminho gravado, o que conta como fila e quando a aba manda de novo).
- `node scripts/funil/e2e-paginas.mjs`: entra pela home, vai à fila, volta, e confere as duas linhas gravadas como teste para a mesma sessão; apaga o que criou.

## Relatório de partida: comparação por sessão

O roteiro acima mede a **party**. Para o relatório e o Battle Pass, use `scripts/funil/relatorio-semanal.sql`
com uma conexão PostgreSQL de leitura já autorizada; nunca passe dados dos jogadores ou credenciais na saída.
A consulta não cria tabela, não grava evento e não muda o site.

- Passe em `inicio` o horário de publicação confirmado, com fuso. São exatamente 168 horas, fim exclusivo.
  Se a janela ainda não fechou, a consulta retorna `janela_completa = false` e deixa as contagens vazias.
- Rode uma vez para a publicação do atalho das fichas e outra para a publicação do atalho da home.
  Leia `ficha_meta` da primeira janela e `home` da segunda. Não some os dois grupos: a mesma aba pode visitar ambos.
- Em cada grupo, a demonstração, o Histórico da conta e o sinal de relatório aberto devem ter ocorrido **depois** do
  ponto de partida na mesma aba. Empates não provam ordem. `via_demonstracao` é o subconjunto que passou pela demonstração
  entre o ponto de partida e o relatório. Abrir um relatório não pressupõe que ele seja novo ou grátis.
- A primeira passagem por um caminho é a única registrada por aba. A sequência é um limite do que conseguimos observar,
  não uma contagem de cliques nem uma prova da origem de uma assinatura. Pagamento confirmado continua em leitura separada.

Exemplo de comando (substitua pelo instante confirmado):

```sh
psql -X -v ON_ERROR_STOP=1 -v inicio='2026-12-14T03:00:00-03:00' -f scripts/funil/relatorio-semanal.sql
bash scripts/funil/testar-relatorio-semanal.sh   # fixture PostgreSQL isolada e sem rede
```

## Piloto de tráfego do YouTube

Depois de publicar o link da descrição, passe a hora real com fuso em `inicio` para
`scripts/funil/piloto-youtube.sql`. A consulta é somente leitura e usa a primeira visita gravada por
aba em `site_visits`: rota `/minhas-partidas` e UTMs `youtube / organic / relatorio_gratis / corrida_patrimonio`.
Reutilizar uma aba já contada não cria outra entrada. A janela tem 168 horas, com fim exclusivo.
Abertura real de relatório e chegada a qualquer idioma de Planos contam separadamente, apenas depois
da entrada na mesma aba. Isso não identifica uma pessoa, não distingue relatório novo de existente
e não atribui receita. Não rode antes de confirmar a publicação; uma janela incompleta retorna
contagens vazias, não zeros. Use apenas acesso de leitura já autorizado.

`bash scripts/funil/testar-piloto-youtube.sh` verifica o recorte, a ordem, a deduplicação por aba,
o descarte de testes e as janelas vazia e incompleta, em PostgreSQL local sem rede.
