# formuladota v2 — Claude Code Instructions

## Project

**formuladota v2** é o **app da comunidade FORMULADOTA** — uma cultura competitiva de Dota 2 liderada por Pedro Paulo (Immortal/Top 0.5%). A plataforma é uma máquina de doutrinação e conversão de mentalidade: quiz de doutrina em 4 Pilares, sistema de progressão por níveis, lobbies (livre + elite Imortal), partidas "ranked com PRO" via fichas PIX, e identidade pública anti-anonimato. **A cultura é o produto; o Dota é o terreno.**

📋 **Fontes da verdade, em ordem:** ler **`docs/foundations/index.md`** primeiro (índice de 1 linha por doc — padrão LLM Wiki: seguir só os links relevantes pra tarefa, não varrer a pasta) → `.planning/ROADMAP.md` + `STATE.md` → migrations em `supabase/migrations/`. O `docs/arquivo/PRD.md` é o documento ORIGINAL (loja de mentoria 1-1) — antes na raiz, arquivado no PR #304 — e foi **sobrescrito em escopo** pelos pivôs de maio/2026 — usar só como contexto histórico.

🗺️ **Mapa do código (graphify):** pra trabalho de arquitetura ou busca ampla, ler o grafo em vez de varrer o repo (economiza tokens): `graphify-out/GRAPH_REPORT.md` (resumo: hubs, comunidades) — versionado. O grafo completo (`graphify-out/graph.json`) NÃO é versionado (6,2 MB): gere localmente com `graphify update .` quando precisar consultar. Atualizar após mudanças estruturais: `graphify update .` (AST local, sem chamada de API). A viz interativa `graph.html` e o `cache/` são gitignored (regeneráveis).

### Constraints
- **Marca (LEI de copy)**: o nome é **FORMULADOTA** — sempre em CAIXA ALTA, **sem acento**, sem espaço (nunca "Fórmula Dota", "Formula Dota" nem "formuladota"). É **MASCULINO**: "**o/do/no** FORMULADOTA", NUNCA "a/da/na FORMULADOTA". ("da comunidade FORMULADOTA" é válido — quem é feminino ali é *comunidade*.) Fonte: `docs/foundations/PRODUCT_CORE.md` (regras B1/B2 + glossário de marca).
- **Banco no plano grátis (24/11/2026)**: o Supabase do site está no plano grátis da organização "Orbel - NFC", sem cópia de segurança diária, e já guarda pedidos pagos. O PPA dispensou a cópia grátis e assina o plano pago (US$ 25 por mês) quando entrarem os primeiros pagantes. Quando aparecer pedido pago de verdade, lembre-o disso uma vez. Até lá, nada de operação destrutiva no banco de produção sem um dump antes.
- **Idiomas hoje (24/11/2026)**: o PPA não tem público de outras línguas ("não me importo com outros idiomas agora"). O português é o único que se revisa e se mostra a ele. EN e ES continuam só para manter a paridade de chaves que o teste exige: a sessão preenche sozinha, sem revisão de dialeto e sem perguntar nada a ele. A lei abaixo volta a valer inteira quando houver público de fora.
- **i18n (LEI de dialeto, Pedro 2026-07-07)**: app trilíngue PT/EN/ES via `next-intl` (`messages/{pt,en,es}.json`, paridade de chaves obrigatória). Todo termo de Dota 2 usa o **dialeto OFICIAL do cliente da Valve naquele idioma** (fonte: dotawiki de cada idioma) — NUNCA tradução literal nem Spanglish. Ex.: Radiant/Dire → EN "Radiant/Dire", PT "Iluminados/Temidos", ES "Radiant/Dire" (o cliente ES não traduz nomes próprios, mas traduz Queue→Cola, ranks→Heraldo/…/Inmortal, Support→Soporte). Vale pra qualquer idioma futuro (russo). Confirmar o termo na dotawiki antes de gravar. Detalhes: memória `reference_i18n_dialeto_oficial_valve`. Exceção do PPA (02/12/2026): em português, "Ward" e "Sentry" no lugar de Sentinela Observadora e Reveladora, como o doteiro fala; o cartão oficial do item (dica do mouse) continua com o nome da Valve.
- **Tech Stack**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4 + Supabase + Discord OAuth + Mercado Pago (PIX) + bot Discord (Discord.js) + bot Steam/Dota GC (node-steam-user)
- **Deploy**: web em **www.formuladota.com.br** (o formuladota.com foi perdido em 10/2026), na **Cloudflare Workers pelo OpenNext** (`wrangler.jsonc`, `open-next.config.ts`). Build e deploy rodam no WSL, porque no Windows o empacotamento falha por link simbólico: `pnpm cf:build && pnpm cf:deploy`, com o ambiente de produção em `.env.producao` (fora do git) e os segredos no Worker por `wrangler secret`. A Vercel não recebe mais deploy: o aplicativo da Vercel foi desconectado do repo em 05/12/2026 e não há mais `vercel.json`. Prova de que está no ar: `pnpm cf:verificar` (`scripts/verificar-no-ar.sh`, bate nas URLs reais e sai com o número de falhas), que o `pnpm cf:deploy` já roda no fim. Antes de publicar, o `pnpm cf:deploy` se recusa com alguém numa sala de voz real ou com live aberta, porque o deploy derruba a voz (`scripts/deploy/trava.sh`, conferência à mão com `pnpm cf:trava`; emergência: `DEPLOY_COM_GENTE=1`). O "Always Use HTTPS" fica ligado na zona da Cloudflare. **Os dois bots (`bot/` Discord e `bot-steam/` Steam/GC) têm deploy AUTOMÁTICO no Railway** (git-connected) ao dar push na `main` — NÃO precisa redeploy manual.
- **Cache na Cloudflare**: o cache de dados do Next não existe ali (`incrementalCache` padrão `dummy`), então `revalidate`, `unstable_cache` e `fetch` com `next.revalidate` não guardam nada. Dado que muda devagar vai para uma tabela do Supabase renovada pelo cron do site (`/api/cron/site`, job `site-jobs`), como `dota_meta_cache` e `store_owner_proof`. Chamada à OpenDota só por `openDotaFetch` (`src/lib/dota/opendota-fetch.ts`): sem a chave, o IP compartilhado da Cloudflare leva 429.
- **Meta por faixa e ficha do herói** (`/meta`, `/meta/[herói]`, migration 221): a lista tem 5 faixas (`meta_<faixa>_v3`; o Imortal fica em `meta_imortal_v3`), com as medalhas no seletor, e os patches vêm da lista oficial da Valve, que separa o 7.42a. A ficha abre na build do topo (Divino e Imortal) em qualquer faixa, com a build da faixa embaixo quando ela não é o topo; não existe build do PPA (02/12/2026: ele não joga todo herói). Build, confrontos e as partidas do topo vêm da STRATZ pela tarefa `meta-herois` do cron (fila semeada em `dota_hero_week`, até 6 buscas por rodada, freio abaixo de 3.000 chamadas no dia); a página só lê. Partidas do topo (`src/lib/dota/hero-meta/recent.ts`): o guia aponta os jogadores e uma consulta traz as partidas deles com o herói, vitórias e derrotas, que se juntam às guardadas (até 100 por combinação no patch); a ordem das habilidades que mais vence não conta a vitória do guia. Provas: `pnpm meta:herois` (rodadas de verdade, com o gasto) e `scripts/seguranca/meta-ficha-do-heroi.sql`. A cada patch: `pnpm gen:items`, `gen:abilities`, `gen:hero-abilities`, `gen:hero-text` e `gen:apelidos`.
- **Persona**: jogador Dota 2 brasileiro comprometido, de qualquer bracket
- **Plataforma de computador** (Pedro, 20/11/2026: "O meu site não é para celular. As pessoas que jogam Dota estão no computador"): desenhe e valide primeiro em 1920 e 3440; o celular só não pode quebrar. Efeito de mouse (hover) alcança quase todo o público.
- **Oferta e preço (30/11/2026)**: a loja do site (partidas na party da live a R$ 15, ou 10 por R$ 120, com saldo que não expira e sem reembolso fora do arrependimento de 7 dias da lei, decisão 27 de `docs/loja/fila-da-party.md`; duo a R$ 49, mentoria e os outros serviços de `docs/loja/catalogo.md`) e o Battlepass FORMULADOTA a R$ 89,90 por mês ou R$ 899 por ano (decisão do PPA em 02/12/2026; o anual é 10 vezes o mensal), com 1.500 Shards por mês e uma análise ao vivo por mês na live, que vende a análise das partidas (as ranked e as da liga, com o Relatório FORMULADOTA) e fica fora de venda até ela ficar pronta, pela flag `battlepass_venda` (preços e bônus só em `src/lib/battlepass/config.ts`, spec em `docs/battlepass/spec.md`). A liga é grátis, com a porta na conduta. As ofertas antigas (fichas de R$ 10 do Ranked com PRO, adesão de R$ 47, Plus e Premium, Compendium) estão desligadas ou em retirada: inventário e plano em `docs/limpeza-ofertas-antigas.md`. Mudança de preço = aprovação Pedro.
- **Gates de acesso**: criar sala = assinatura ativa (hoje, o Battlepass); entrar em sala e buscar partida são livres com o quiz desligado (flag `doctrine_quiz`) e, com ele ligado, pedem nível 6 ou ao menos 1 permissão de partida. Lobby elite: só existem a coluna `lobbies.tier` e a função `can_join_elite`, sem tela. Busca pausada pela flag `fila_competitiva` enquanto o bot da Steam estiver fora; criar e entrar em sala montada pelo jogador pela `salas_manuais`, que só liga quando o bot criar sala manual (hoje ele não tem o `/lobby/create`). Lógica em `src/lib/` e nas funções SQL.
- **Maintainability**: Pedro é não-dev. Código deve ser legível, comentários em português onde não-óbvio
- **Novidades (LEI, Pedro 2026-07-05)**: SEMPRE que shipar algo visível/relevante pro jogador, adicionar 1 entrada em `changelog_entries` (`published=true`, `body_md` em voz didática de jogador — o que mudou e por quê). Ela aparece no `/novidades` na hora e espelha sozinha no Discord (canal 🆕丨atualizacoes) via cron. **Curadoria (LEI):** NADA de segurança/RLS/auditoria/jargão de dev vaza pro público. `category` ∈ novidade|melhoria|correcao|balanceamento. Detalhes e como fazer: memória `project_changelog_novidades`.

### Estado atual — sistema de partidas & placar (atualizado 2026-06-30)
- **URL canônica de uma partida = `dota_match_id`** (ID real da Valve, ex `8873698944`), tanto AO VIVO quanto no HISTÓRICO. NÃO usar UUID interno nem `steam_lobby_id` na URL gerada.
  - **Ao vivo** (`/partida/[id]`): o `bot-steam` grava `dota_match_id` JUNTO com `steam_lobby_id` ao criar o lobby (no lobby de liga o match_id já vem no SO cache). O overlay de aceite (`ready-check-overlay`) espera ~30s (poll de `getMatchRouteId`) e redireciona pra `/partida/<dota_match_id>`. A página resolve `dota_match_id` → `steam_lobby_id` (legado) → UUID.
  - **Histórico/placar** (`/partida/historico/[id]`): resolve `dota_match_id`→`match_id` via tabela **`match_details`** (pública, migration 069), porque `matches` tem RLS restrita (+ `notas_pedro` privado) e não serve pro público.
  - **Partida com a galera** (registrada na fila, `party_participacoes`): sem `match_details`, o mesmo placar sai do cache `party_match_raw` (migration 214), sem MMR, e o link é `partyMatchHref` (`src/lib/dota/match-href.ts`). O cron do site (tarefa `placar-party`) guarda o JSON do OpenDota e pede a análise do replay. Nunca crie linha em `matches` para ela: mexeria no MMR, nas fichas e nos feeds. Provas: testes de `src/lib/dota/party-*` e `scripts/seguranca/placar-da-party.sql`.
  - **Reprodução no STRATZ** (posição de cada herói a cada segundo, os eventos, o segundo de cada nível e a chance de vitória por minuto), que o STRATZ apaga em 30 a 35 dias: o cron do site (tarefa `reproducao-stratz`) guarda uma partida com a galera por rodada, 1 hora depois do fim, em gzip no bucket privado `stratz-reproducao`, com o estado e o resumo em `party_match_stratz` (migration 217). A aba Gráficos busca, só quando abre, o resumo compacto (heróis no minimapa, Nível e Chance de vitória) em `/partida/historico/[id]/reproducao` (`src/lib/dota/stratz-replay-view-server.ts`), com a hora da busca no endereço para o navegador guardar um ano. Campo novo na consulta (`STRATZ_REPLAY_QUERY`) sobe `REPLAY_QUERY_VERSION` e pede `pnpm stratz:atualizar` (grava em produção) para as guardadas ainda na janela do STRATZ; formato novo do resumo sobe `REPLAY_VIEW_VERSION`. O download do Storage passa por um cache de até 1 hora: quem confere arquivo trocado lê pelo link assinado. Provas: testes de `src/lib/dota/stratz-*` e `src/lib/dota/timeline/`, `pnpm stratz:verificar`, `pnpm stratz:recuperar` e `pnpm stratz:atualizar` (gravam em produção) e `scripts/seguranca/reproducao-stratz.sql`.
- **Placar pós-jogo completo** em `/partida/historico/[dota_match_id]`: 10 abas estilo OpenDota/STRATZ (Visão geral, Performance, Gráficos, Builds, Combate, **Mapas/minimapa de visão**, Teamfights, Objetivos, Draft, Benchmarks). Tudo SSR a partir de `match_players.raw_opendota` (objeto OpenDota completo por jogador, leitura pública) + `match_details` (nível-partida: teamfights/objectives/picks_bans/chat). Componentes em `src/components/match/`, parsers puros em `src/lib/dota/` (match-stats, match-build, match-vision, match-series, match-objectives, assemble-match).
- **Catálogos estáticos** (gerar via `pnpm gen:heroes|gen:items|gen:abilities`): `src/data/dota-{heroes,items,abilities}.json`. Minimapa do Dota por patch da partida (`minimapFor` em `src/lib/dota/match-vision.ts`), cada imagem com o seu enquadramento em células: `public/dota/minimap/minimap-742-inteiro.jpg` do 7.42 em diante, o mapa inteiro das células 56 a 200 com os portais marcados, tirado dos arquivos do jogo por `scripts/dota/extrair-minimapa.py` (rodar de novo quando a Valve mexer no mapa; imagem refeita ganha nome novo, porque o cache das imagens em `/dota/` guarda a antiga por até 8 dias), e `minimap-740.jpg` (o `detailed_740` do OpenDota, células 64 a 191, o `gameCoordToUV` deles) antes. Toda posição no mapa (wards, mapa de calor, prédios, lutas) passa pelo `gameCoordToPct` com o enquadramento da imagem.
- O enrich (`enrichMatchFromOpenDota` em `src/app/admin/pros/actions.ts`) popula `match_players` + `match_details`. Hoje existe **1 partida real** registrada.
- **Conduta da liga e balanceamento** (`/admin/conduta`, chave `conduta_liga`, migrations 240 a 243): spec em `docs/conduta/spec.md`. A formação (`try_form_match`) usa `liga_melhor_divisao`, espelho de `src/lib/conduta/divisao.ts`: mudou uma, muda a outra (prova: `pnpm conduta:paridade`). A escada da punição é decidida em `src/lib/conduta/degraus.ts`, e a `_conduta_gravar_punicao` recusa a automática abaixo do degrau inicial da saída: mexeu no degrau inicial de um lado, mexa no outro (prova: `scripts/seguranca/conduta.sql`). Punição da liga não usa o `behavior_status` do perfil, que bloqueia o site inteiro. Para testar, o servidor local lê a linha `conduta_liga_e2e` por `CONDUTA_FLAG_KEY`; nunca ligue a `conduta_liga` de produção. Provas: `pnpm test`, `scripts/seguranca/conduta.sql` e `pnpm conduta:e2e`.

## Workflow Recomendado

Este projeto usa **GSD plugin (Get Shit Done)**. Para qualquer trabalho:

```bash
/gsd-execute-phase
```

Fases e status atuais: ver `.planning/ROADMAP.md` (as "6 fases do PRD" original foram superadas pelos pivôs — não seguir aquela sequência).

Para fixes pequenos: `/gsd-quick`. Para debug: `/gsd-debug`.

## Convenções

### Código
- TypeScript strict mode, zero `any`
- Functions max 50 linhas
- Files max 300 linhas
- Early return pra reduzir nesting
- Async/await sempre, nunca `.then().catch()` chains
- ES6 imports, nunca `require()`
- `const` por padrão, `let` quando precisar
- Logger em vez de `console.log` em produção (use `console.error` apenas em server actions)

### Validação
- Zod em todos os inputs de API e Server Actions
- RLS policies obrigatórias em todas as tables Supabase
- `profiles` tem leitura por coluna (migration 216): visitante e usuário não leem o `email`. Coluna nova em `profiles` precisa de `grant select (coluna) on public.profiles to anon, authenticated`, senão a leitura dela falha
- `lobbies` também tem leitura por coluna (migration 222): ninguém lê a `password`, que sai só pela `senha_da_sala` (quem criou, quem está no elenco e o admin). Coluna nova em `lobbies` precisa do mesmo grant de leitura. Prova: `scripts/seguranca/lobbies.sql`
- Validar webhooks (assinatura HMAC)

### UI — Hierarquia de design (LEI, decidida por Pedro 2026-06-11)

A identidade visual tem DUAS leis complementares — não confundir:

1. **ESTRUTURA, LAYOUT e DENSIDADE = cliente Dota 2 real.** Sistema A: coluna esquerda de identidade+amigos, top tabs, sidebar direita contextual, bottom-bar com [JOGAR DOTA] verde. Denso e compacto, NÃO arejado estilo SaaS. Referência canônica: `docs/foundations/DOTA2_CLIENT_REFERENCE.md` (catálogo das 9 imagens na raiz). NÃO é Riot/Valorant minimalista.
2. **PELE (cores, materiais, tipografia) = brand FormulaDota**, definida EXCLUSIVAMENTE pelos tokens em `src/styles/tokens/raw.css` + `semantic.css`: vermelho `#C42121` (ExitLag), verde play/success `#00C466` (GamersClub), neutros escuros ExitLag (`#0B0C0F`/`#111317`), dourado pra números/destaques (família gold), Ubuntu (body) + Teko condensed (nav, títulos, números). Radius 2px (quase reto). Essas referências (ExitLag/GamersClub) foram escolha INTENCIONAL do Pedro — não "corrigir" pra outra paleta.

Base de marca (identidade-âncora): vermelho/verde/dourado/neutros ExitLag. **Nenhuma cor é PROIBIDA** (Pedro 2026-07-06: "não há nada proibido") — ciano/azul elétrico, roxo etc. são livres como ACENTO premium (ex.: molduras elétricas cosméticas), desde que a base da marca continue sendo a identidade dominante. A antiga regra "cyan/roxo proibido" (vazamento do portfólio) foi revogada.

Evitar (não por veto de cor, mas por consistência):
- Cores/durations/z-index hardcoded em componentes de UI GERAL — sempre via tokens semânticos (regras C14-C20 em `docs/foundations/DESIGN_LANGUAGE.md`). (Exceção: cores de efeito/cosmético específicas podem ser literais quando não há token, ex.: azul elétrico de uma skin.)
- Avatares `rounded-full` — avatar de usuário é SEMPRE quadrado `rounded-sm` (padrão Steam/Dota). Dots de presença podem ser redondos.

Demais regras:
- **Design 2.0 (19/11/2026):** tela nova ou refeita usa o kit `src/components/v2` (placa, painel, preço, party, live da Twitch), o mesmo material da barra superior; catálogo vivo em `/admin/design`. O invólucro da página leva `v2Page` (tela de 1440 de altura cresce 1,33x) e `overflow-x-clip`. Página que se usa logado (fila, perfil) fica em 1152 px até 2600 px de tela, senão a coluna de amigos (sobreposta) cobre o começo.
- **Busca do site (Ctrl+K, 02/12/2026):** campo na barra de cima e atalho Ctrl+K (Cmd+K no Mac) em toda página com a barra (`src/components/busca/`); a paleta é o `cmdk` dentro do diálogo do Base UI (`src/components/ui/command.tsx`) e só carrega na primeira abertura. Acha heróis pelo nome e pelos apelidos oficiais do jogo (`src/data/dota-hero-aliases.json`, `pnpm gen:apelidos` a cada patch) mais a lista curta brasileira (`APELIDOS_BR` em `src/lib/busca/apelidos.ts`, com teste), a partida pelo ID (`/partida/historico/<id>`), jogadores pelo nick (`/api/busca/jogadores`, só identidade pública) e as páginas. Página nova do site ou do admin entra em `src/lib/busca/paginas.ts` com a mesma chave da aba, e o rótulo e os termos em `buscaPaginas` (textos só do servidor); o teste confere o menu do admin. Na ficha do herói, o nome e a foto abrem a busca filtrada em heróis, e a troca mantém faixa, aba e função (`src/lib/busca/troca-heroi.ts`). O campo é a única peça da barra que encolhe quando falta espaço. Provas: `pnpm test` (`src/lib/busca/`) e `pnpm busca:e2e`.
- **Dica de mouse (01/12/2026):** ícone novo de item, herói, habilidade ou talento e rótulo de estatística de partida entram com `{...dicaItem(nome)}` (e `dicaHeroi`, `dicaHabilidade`, `dicaTalento`, `dicaEstatistica`) de `src/lib/dota/dicas/alvo.ts`; um ouvinte só (`src/components/dicas/dicas-dota.tsx`) abre a caixinha com o texto oficial da Valve, e o `title` nativo sai do mesmo elemento. Acontecimento novo da aba Gráficos usa `dicaEvento`, com o texto montado em `src/components/match/timeline/event-tip*.ts` e as chaves em `linhaTempo.dica`.
- Lucide icons (`lucide-react`) — NUNCA emojis em UI
- shadcn/ui components base
- Acessibilidade WCAG 2.1 AA

### Arquitetura
- Server Components por padrão; Client Components só pra interatividade
- Server Actions pra mutations (não API routes pra forms internos)
- API Routes pra webhooks externos (`/api/webhooks/*`)
- Supabase: SSR via `@supabase/ssr` (createServerClient + createBrowserClient)
- Imagens via Next/Image + Supabase Storage CDN

### Pagamentos
- **Mercado Pago PIX** como provedor (AbacatePay foi substituído — referências legadas podem existir em docs antigos)
- Validar webhook com `MP_WEBHOOK_SECRET` (HMAC via `verifyMpWebhookSignature`)
- Status flow: `pendente` → `pago` (libera saldo) ou `expirado` / `cancelado`
- Idempotência: webhook duplicado não duplica saldo
- Lib canônica: `src/lib/mercadopago/`
- **Loja do site** (`/loja`, flag `loja`): spec em `docs/loja/spec.md`, prova em `pnpm loja:e2e` (sandbox + banco + Discord) e `bash scripts/loja/verificar-producao.sh` (domínio real). A aplicação FormulaDota do Mercado Pago não tem permissão na API de Orders: Pix pela API de Payments, cartão pelo Checkout Pro.
- **Progressão (XP e Shards, 01/12/2026)**: na tela só o Nível, os Shards (R$ 1 = 100 Shards) e a medalha real da Valve. XP e Shards entram só pela `conceder_progresso` (service role e gatilhos, migration 218), uma vez por (origem, chave), e cada crédito ou débito vira linha do `progresso_extrato`, que soma o saldo de `user_levels`: nunca grave em `user_levels` direto. O saldo de Shards de cada um sai só pela `meu_progresso`. O bônus do Battlepass (origem `battlepass`) entra pela tarefa `battlepass-bonus` do cron (migration 250); a tela "Como ganhar Shards" lê `progresso_regras`, e `scripts/seguranca/battlepass-anual.sql` prova que ela bate com o crédito. Prova: `scripts/seguranca/progressao.sql`.
- **Loja de Shards** (`/planos`, chave `loja_shards`, migration 224): spec em `docs/loja/shards.md`. Pacotes pela máquina da loja (produto `shards`, inativo de propósito para não aparecer na `/loja`; os Shards vão em `store_orders.shards` e o gatilho `progresso_do_pacote` credita quando o pedido vira pago). Débito só nas origens `troca` e `pacote_devolvido` da `conceder_progresso`, nunca abaixo de zero; troca e devolução são funções do banco (`shards_*`) que só a chave de serviço chama. Pacote não dá XP. Ligar a venda é decisão do PPA: para testar, o servidor local lê a linha `loja_shards_e2e` por `SHARDS_FLAG_KEY` (nunca ligue a `loja_shards` de produção). Provas: `scripts/seguranca/shards.sql` e `pnpm loja:shards` (sandbox).
- **Minhas partidas e o Relatório FORMULADOTA** (antes Relatório do PPA; nome decidido pelo PPA em 02/12/2026) (a lista vive na aba Histórico da conta do perfil, `/me?tab=conta` — `/minhas-partidas` só redireciona para lá —, chave `minhas_partidas`, migration 227): spec em `docs/battlepass/analise.md`. As ranked dos assinantes do Battlepass vêm da OpenDota (sempre por `openDotaFetch`) e o JSON de cada partida vai em gzip para o bucket privado `ranked-partidas`; o banco guarda o estado (`ranked_partidas`), o resumo de cada dono (`minhas_partidas`) e o relatório (`relatorios_partida`). O relatório é determinístico, sem IA (regras em `src/lib/analise/relatorio/`): mudou regra, limiar ou texto, sobe `RELATORIO_VERSAO`. O placar da ranked importada é público como os outros; nunca crie linha em `matches` para ranked. Para testar, o servidor local lê a linha `minhas_partidas_e2e` por `MINHAS_PARTIDAS_FLAG_KEY` (nunca ligue a de produção). Provas: `pnpm test` (`src/lib/analise/`), `scripts/seguranca/minhas-partidas.sql` e `pnpm analise:e2e`.
- **Página da liga e enquete** (`/liga`, flag `enquete_liga`, migration 260): explica a liga grátis e 24 horas e recolhe o Sim; o Sim logado com o aviso na tela põe nick e foto na lista pública (`quem_quer_jogar`), o voto de antes do aviso fica fora, e o registro de quem votou fica em `/admin/enquetes`. Spec em `docs/enquete-liga.md`. Provas: `scripts/seguranca/enquete-lista.sql` e `scripts/liga/e2e.mjs` (servidor local com `ENQUETE_CHAVE=liga_gratis_24h_e2e`, que não mexe na enquete de verdade).
- **Painel do admin** (`/admin/dashboard`) e **auditoria de compras** (`/admin/loja/compras`): números somados no banco pelas funções das migrations 208 e 230, que só a chave de serviço executa; pedido feito por conta de admin não conta como venda, nem a doação convertida em partidas (Pix de fora com origem "doacao"), que aparece à parte. Provas: `scripts/seguranca/admin-painel.sql` e `pnpm admin:painel`.
- **Fila da party** (`/fila` desde 01/12/2026; `/party` e o `/grupo` do espanhol levam para lá pelo `next.config`): spec em `docs/loja/fila-da-party.md`. A fila é eterna (decisão do PPA, decisão 29 da spec): quem tem saldo só sai quando o saldo acaba, e a vez é de quem está há mais tempo sem jogar; não recoloque "Sair da fila" nem "Tirar da fila". A live abre sozinha no primeiro chamado da party em `/admin/loja/fila`, e o cron do site fecha a que passa 3 horas sem chamada nem partida (prova no ar: `pnpm loja:live-auto`). Quem está na party da fila fica no grupo do PPA no site (`src/lib/loja/fila/social-party.ts`, decisão 26 da spec); os overlays leem `/api/party/fila`. Fora da live as partidas vendem na fila aberta, a linha de `store_live_sessions` com `status = 'fila'` (uma por ambiente): nunca apague nem encerre essa linha. Live de teste é `is_test` (o site de produção nunca mostra), e o `pnpm loja:e2e` cria e apaga o próprio usuário de teste.
- **Sala de voz com tela** (`/sala/[id]`, flag `sala_voz`): spec em `docs/comunicacao/spec.md`. Mídia pelo Cloudflare Realtime; o navegador nunca vê o segredo, e toda chamada ao SFU passa por `/api/sala/[id]/rtc/*`, que autoriza (`src/lib/sala/`). A sessão mora num registro da aba e continua ao navegar pelo site, com o painel de voz no `ClientShell`. Segredos `REALTIME_APP_ID`, `REALTIME_APP_SECRET`, `REALTIME_TURN_KEY_ID` e `REALTIME_TURN_KEY_TOKEN` no Worker e nos `.env`. O PPA cria a sala em `/admin/salas`; o cron (tarefa `sala-voz`) cuida do teto de 800 GB em 30 dias. Provas: `pnpm sala:e2e`, `pnpm sala:realtime`, `pnpm sala:mutacao`, `pnpm sala:capturas` e `scripts/seguranca/sala-voz.sql`. O e2e e as capturas ligam só a linha de teste `sala_voz_e2e` (o servidor local lê por `SALA_FLAG_KEY`): nunca ligue a `sala_voz` de produção para testar, porque a aba da sala aparece para todo mundo.
- **Chat global** (aba Global do chat de baixo, chave `chat_global`, migration 300): spec em `docs/comunicacao/chat-global.md`. A escrita passa só pela `chat_global_enviar` (chave de serviço), que confere conta, silêncio, ritmo e repetição na trava da pessoa; a lista de palavras é a da conduta, conferida no servidor antes. O tempo real é o Broadcast num canal privado que o navegador só ouve (`chat-global`; `chat-global-teste` no e2e), assinado só com o chat aberto: nunca troque por canal público, onde qualquer navegador publica. O teste liga só a linha `chat_global_e2e` (`CHAT_GLOBAL_FLAG_KEY`). Provas: `scripts/seguranca/chat-global.sql` e `pnpm chat:e2e`.
- **Migration em produção: nunca `supabase db push`.** O histórico remoto usa versão por data e não casa com a numeração local (001 em diante), então o push reaplicaria tudo. Aplique o SQL da migration nova pela Management API e registre em `supabase_migrations.schema_migrations` com versão por data (modelo: a 158, versão `20261107001500`).

### Bots (Discord + Steam) — deploy automático no Railway
- **`bot/`** — bot **Discord** (Discord.js v14 + TypeScript, Docker). Railway via `bot/railway.toml` (healthcheck `/health`, `node dist/index.js`). OAuth Discord é via Supabase (não reimplementar do zero). Slash commands no servidor. Lê DB via service role key.
- **`bot-steam/`** — worker **Steam/Dota GC** (`bot-server.js`, `node-steam-user` + `dota2-user` + `lobby.proto`). É a máquina que CRIA a sala no Dota: pega lobby confirmado (`lobbies` status='open', `steam_lobby_id` NULL), cria via GC, convida os 10, lança, e grava `steam_lobby_id` + `dota_match_id` de volta. (O README dele diz "SPIKE", mas hoje é o worker de produção.)
- **Os dois fazem deploy AUTOMÁTICO no Railway ao dar push na `main`** — não precisa redeploy manual. Posso validar pela próxima partida se necessário.

### Git
- Branches: `feat/`, `fix/`, `refactor/`, `docs/`, `chore/`
- Conventional Commits: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`
- NUNCA commitar `.env`, secrets, ou Supabase service role key
- **Fluxo (Pedro 2026-07-07):** sempre trabalhar em branch (nunca commit direto na main) e abrir PR — o CI roda os checks (typecheck, lint, testes, build); a reversão é por revert do commit de merge + redeploy pelo WSL. Pedro NÃO revisa PR (valida em produção), então **o Claude mescla o próprio PR** assim que `typecheck` + `lint` passam; não esperar review. EXCEÇÃO (aí sim aguardar aprovação do Pedro antes de mesclar): migrations, billing/pagamentos, mudança de preço, deps majores.
- **Paralelismo entre sessões:** 1 pasta do projeto = 1 branch por vez (working tree único). Rodar 2 sessões simultâneas SÓ em pastas/clones diferentes, e evitando os mesmos arquivos. Nunca 2 sessões na mesma pasta. Worktree proibido pelo Pedro.

## Variáveis de Ambiente

Ver `.env.example` na raiz — é a fonte da verdade das variáveis (Supabase, Discord, Mercado Pago `MP_*`, OpenDota, app). Não duplicar a lista aqui.

## Comandos

```bash
pnpm dev          # dev server local
pnpm build        # build produção
pnpm typecheck    # tipos
pnpm lint         # eslint
pnpm db:gen-types # gera types/database.ts via Supabase CLI
pnpm gen:heroes   # regenera catálogo de heróis (idem gen:items, gen:abilities)
pnpm gen:dicas    # dicas de mouse com o texto oficial da Valve (datafeed + Dota instalado e atualizado): refazer a cada patch
pnpm gen:apelidos # apelidos oficiais dos heróis para a busca (NameAliases do Dota instalado e atualizado): refazer a cada patch

cd bot && pnpm dev          # bot Discord local
cd bot-steam && pnpm bot    # worker Steam/GC local (node bot-server.js)
```

## Testing

- Validar manualmente fluxo end-to-end antes de deploy
- Testar webhook Mercado Pago com sandbox (`TEST-` token) antes de produção
- Bot Discord testado em servidor de teste antes de mover pro oficial

## References

- `docs/foundations/` — 20 docs fundacionais (fonte da verdade de produto e design)
- `docs/arquivo/PRD.md` — requisitos ORIGINAIS (histórico, sobrescrito pelos pivôs)
- [OpenDota API](https://docs.opendota.com/)
- [Mercado Pago docs](https://www.mercadopago.com.br/developers)
- [Discord.js v14](https://discordjs.guide)
- [Supabase Auth Discord](https://supabase.com/docs/guides/auth/social-login/auth-discord)

## Skills Locais

Quando relevante, use os skills do plugin GSD do Claude Code (já instalado):
- `engineering:architecture` — pra ADRs
- `engineering:debug` — pra investigar bugs
- `engineering:code-review` — antes de fazer PR
- `data:sql-queries` — pra queries Supabase complexas

## Permissões

### Sem aprovação (autonomous)
- Fix typescript errors
- Refactor pra reduzir tamanho de arquivo
- Adicionar testes
- Atualizar deps minor/patch

### Com aprovação Pedro
- Mudanças em `packages` (preço, qtd) — sempre alinhar antes
- Schema changes (migrations)
- Mudanças em billing/payments
- Deploy produção
- Adicionar deps majores
