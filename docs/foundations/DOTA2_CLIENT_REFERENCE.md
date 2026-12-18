# DOTA 2 CLIENT REFERENCE

> **Status:** Documento fundacional V2.5
> **Criado:** 2026-05-24 (após reformulação M2 em UX_PRINCIPLES.md)
> **Propósito:** Catalogar imagens de referência canônica do client Dota 2 real, contra as quais toda decisão de UI da plataforma FORMULADOTA deve ser validada.

---

## Por que este documento existe

Em 2026-05-24, durante reformulação do mandamento M2 (UX_PRINCIPLES.md), ficou claro
que o termo "Dota 2 client" em decisões anteriores foi interpretado de **duas formas
opostas** ao longo das Waves de desenvolvimento:

1. **Interpretação errada (Wave 7-8):** "client de jogo moderno minimalista" — usado
   na prática como sinônimo de Riot Client / Valorant menu (sem sidebar, top-bar +
   viewport fullscreen). Resultou em `src/components/templates/client-shell.tsx`
   (Sistema B, agora `@deprecated`).
2. **Interpretação correta (confirmada por Pedro 2026-05-24):** o **Dota 2 client REAL**
   com 3 colunas (sidebar identidade+amigos esquerda + top-bar central + sidebar
   matchmaking contextual direita + bottom-bar com [JOGAR DOTA] verde).

Este doc fixa a **interpretação correta** como referência única, eliminando ambiguidade
futura. Toda nova interface da plataforma é validada contra este catálogo.

---

## Escopo deste documento (hierarquia definida por Pedro 2026-06-11)

Este catálogo é lei sobre **ESTRUTURA, LAYOUT e DENSIDADE**: colunas, sidebars,
bottom-bar, modos da sidebar direita, posição e peso dos CTAs, densidade de listas.

Este catálogo **NÃO é lei sobre cores, materiais e tipografia** — a PELE da plataforma
é a identidade FormulaDota (vermelho ExitLag, verde GamersClub, neutros ExitLag,
Ubuntu+Teko, dourado pra números), definida em `src/styles/tokens/`. Replicar a
estrutura do Dota 2 com a pele FormulaDota é o objetivo; copiar a paleta marrom da
Valve NÃO é.

**Gap conhecido deste doc:** a barra superior já tem medidas (seção "Medidas da barra
superior", abaixo). Faltam as do resto: alturas de linha da friends list, paddings dos
painéis, sidebars e bottom-bar, amostrados das imagens. Sem essas medidas, agentes
copiam a estrutura e inventam a escala.

---

## Inventário canônico — sete capturas e uma referência histórica

As sete capturas deste inventário estão em [Referências do Dota 2](../assets/referencias-dota2/). A captura histórica do dashboard não está versionada.

### 1. [dota 2 menu.png](../assets/referencias-dota2/dota%202%20menu.png) — Main Menu Canônico

- **Tamanho:** 4.6 MB
- **Captura:** 2026-05-04
- **Mostra:** Tela principal do cliente com coluna social, área central e bottom-bar. O card visível anuncia a atualização de jogabilidade 7.41; a captura não atesta qual número de build estava instalado.
- **Sidebar esquerda:** avatar + medalha Imortal + nick "only mid" +
  busca de amigos + lista categorizada (NO DOTA 5 / MEMBROS DO CLA / FAVORITOS /
  EM LINHA 18) com avatares pequenos. A faixa de grupo permanece fixa abaixo da lista.
- **Rolagem de amigos (capturas #1 e #3):** polegar fino e retangular, sem setas, à direita da lista, abaixo da busca. A face tem RGB(87, 104, 104) nas duas capturas de ~2560 px; isso é referência visual, não uma exigência de cor, largura ou altura fixa na web.
- **Centro top:** tabs HERÓIS / ARSENAL / ASSISTIR / APRENDER / SALÃO DE JOGOS.
- **Centro:** hero portrait do evento ativo (QUIOSQUE DO QUARTERO) com personagens
  destacados + medalha de progresso "32".
- **Sidebar direita:** ausente nesta tela (estado idle pré-matchmaking).
- **Bottom:** notificações esquerda + "Para [ACME Corp.]" + servidor + idioma +
  setting + **[JOGAR DOTA] verde grande direita**.
- **Quando referenciar:** estrutura 3-col base + bottom-bar com CTA verde + top tabs.

### 2. `dashboard-current.png` — FormulaDota /dashboard Fiel

- **Tamanho:** 763 KB
- **Captura:** 2026-05-21
- **Mostra:** Estado atual de `/dashboard` da plataforma FORMULADOTA.
- **Estrutura:** **estruturalmente idêntica** ao Dota 2 menu (#1) — sidebar esquerda
  com avatar/medalha/amigos + centro hero (TEMPORADA I — GENESIS) + tabs PROGRESSO /
  RANKING / TIMES / TORNEIOS / CONDUTA + [JOGAR DOTA] verde bottom direito.
- **Significado:** evidência de que o Sistema A (`src/components/client-shell/shell.tsx`)
  implementou a **estrutura macro** da referência (3 colunas + bottom CTA).
- **CORREÇÃO 2026-06-11:** a alegação anterior de que esta captura era "estruturalmente
  idêntica / baseline de fidelidade" estava INFLADA — auditoria visual mostrou
  divergências fortes de densidade (linhas e fontes maiores que o client), materiais
  (glassmorphism vs painéis opacos) e elementos faltantes (coluna esquerda persistente
  foi removida em 26/05; bottom-bar virou botão flutuante em vez de faixa). Usar esta
  imagem como registro histórico do progresso, NÃO como baseline aprovado.
- **Quando referenciar:** prova de viabilidade da arquitetura 3-col na nossa stack.

### 3. [menu lateral - competitiva.png](../assets/referencias-dota2/menu%20lateral%20-%20competitiva.png) — Sidebar Direita: Matchmaking Idle + Competitivo

- **Tamanho:** 2.8 MB
- **Captura:** 2026-05-04
- **Mostra:** Mesma tela do #1 com **sidebar direita ATIVADA** após user clicar na
  área matchmaking.
- **Sidebar direita modos demonstrados:**
  - **Modo `matchmaking-idle`** (lista de modalidades): COPA DE BATALHAS / SALAS
    PERSONALIZADAS / JOGAR CONTRA BOTS / COMPETITIVA (selecionada).
  - **Modo `competitivo`** (sub-opções de COMPETITIVA): BUSCA POR FUNÇÕES /
    CLÁSSICO / ANCESTRAL.
- **CTA fundo:** **[BUSCAR PARTIDA] verde** grande no rodapé da sidebar direita.
- **Centro:** background hero (QUIOSQUE DO QUARTERO) fica dimmed/embaçado quando
  sidebar direita está ativa.
- **Quando referenciar:** implementar modos 1 e 2 da sidebar direita stateful (task #52).

### 4. [menu lateral - salas personalizadas.png](../assets/referencias-dota2/menu%20lateral%20-%20salas%20personalizadas.png) — Sidebar Direita: Salas Personalizadas

- **Tamanho:** 2.5 MB
- **Captura:** 2026-05-04
- **Mostra:** Sidebar direita com SALAS PERSONALIZADAS selecionado em vez de COMPETITIVA.
- **Sidebar direita modo `salas-personalizadas`:** sub-opções **[+ CRIAR]** e **[• NAVEGAR]**.
- **CTA fundo:** botão ainda presente mas pode estar desabilitado até user escolher
  CRIAR ou NAVEGAR.
- **Quando referenciar:** implementar modo 3 da sidebar direita stateful (task #52).
  Clicar CRIAR dispara modal #6 abaixo. Clicar NAVEGAR muda pro modo #5 abaixo.

### 5. [find por role.png](../assets/referencias-dota2/find%20por%20role.png) — Sidebar Direita: Busca por Funções + Dialog Central

- **Tamanho:** 2.3 MB
- **Captura:** 2026-05-04
- **Mostra:** Modo BUSCA POR FUNÇÕES ativo na sidebar direita + dialog central
  explicativo.
- **Sidebar direita modo `busca-por-funcoes`:** checkboxes verticais com funções
  (Suporte dedicado / Suporte / Trilha intermediária / Trilha do meio / Trilha segura).
- **Centro:** dialog grande "BUSCA COM FUNÇÃO" — contador "10 PARTIDAS COM FUNÇÃO
  RESTANTES" + barra de progresso + ícone hexágono "DESEMPENHO EM FUNÇÕES COMPETITIVAS".
- **CTA fundo:** **[BUSCAR PARTIDA] verde** continua presente.
- **Quando referenciar:** implementar modo 4 da sidebar direita stateful + dialog
  central com contexto educativo (task #52).

### 6. [configuração lobby.png](../assets/referencias-dota2/configura%C3%A7%C3%A3o%20lobby.png) — Modal Fullscreen: Configurações da Sala

- **Tamanho:** 543 KB
- **Captura:** 2026-05-04
- **Mostra:** Modal fullscreen "CONFIGURAÇÕES DA SALA" disparado ao clicar CRIAR em
  sidebar mode salas-personalizadas (#4).
- **Modal:** toma quase 100% do viewport com dimmer + chrome do client (sidebar
  esquerda + top tabs) visível por trás.
- **Campos topo:** NOME DA PARTIDA / MODO (ESCOLHA LIVRE COMPETITIV...) / SENHA DA
  SALA / LOCALIZAÇÃO DO SERVIDOR / VISIBILIDADE DA SALA + checkboxes (ATIVAR TRAPAÇAS
  / SELEÇÃO IMORTAL / Ocultar caracteres).
- **CONFIGURAÇÕES AVANÇADAS** expansível: 3 colunas (COMPETITIVO + REGRAS DE JOGO +
  CONFIG. DE BOTS).
- **Botões bottom:** **[CRIAR SALA]** (desabilitado, cinza) + **[CANCELAR]**.
- **Quando referenciar:** implementar modal fullscreen CRIAR SALA (task #56).

### 7. [lobby criado.png](../assets/referencias-dota2/lobby%20criado.png) — Sidebar Direita: Lobby Ativo + Centro Chat

- **Tamanho:** 2.0 MB
- **Captura:** 2026-05-04
- **Mostra:** View após criar sala — centro vira chat + sidebar direita vira painel
  de lobby.
- **Centro esquerda:** chat ativo (Grupo OVERVIEW 1.0, ACME Corp, Sala +).
- **Centro direita:** CONFIGURAÇÕES DA SALA mostradas inline (MODO / BOTS / PAUSAS /
  ESPECTADORES / SERVIDOR / TRANCADA / VISIBILIDADE / Senha) + [EDITAR].
- **Sidebar direita modo `lobby-ativo`:**
  - Nome do lobby ("dsasa") + "Líder: only mid".
  - 2 colunas de times: **"Os Iluminados"** / **"Os Temidos"** — 5 slots cada
    (only mid já na primeira coluna, ENTRAR / VAZIO nos outros).
  - INSTRUTORES (vazio) + INSTRUTORES (vazio).
  - Botões: [EQUILIBRAR EQUIPES] + [TROCAR EQUIPES].
  - JOGADORES DE FORA / Canais de narração.
  - **CTA fundo: [SAIR DA SALA] + [INICIAR PARTIDA] VERMELHO** (não verde!).
- **Quando referenciar:** implementar modo 6 da sidebar direita stateful + transformação
  do centro pra chat (task #52). **Atenção:** este é o único modo onde CTA muda de
  verde pra **vermelho** — indica que ação não é "buscar" mas sim "começar" (estado
  comprometido).

### 8. [lobbys criados.png](../assets/referencias-dota2/lobbys%20criados.png) — Sidebar Direita: Navegar Salas

- **Tamanho:** 2.2 MB
- **Captura:** 2026-05-04
- **Mostra:** Modo NAVEGAR ativo na sidebar direita.
- **Centro:** background hero (QUIOSQUE DO QUARTERO) persiste, sem dimmer (centro
  fica disponível pra navegação visual).
- **Sidebar direita modo `salas-navegar`:**
  - Título "SALAS DE DOTA" + [ATUALIZAR].
  - Tabela: NOME DA SALA / VAGAS / MODO DE JOGO / REGIÃO (ex: "II.Professional 14 |
    0/10 | Escolha Livre | Brasil").
  - **FILTRAR SALAS:** REGIÃO (Brasil) / MODO DE JOGO (Todos os modos) / NOME DA
    SALA (busca).
  - Botões: [BUSCAR] + [CRIAR SALA] + [ENTRAR NA SALA] (desabilitado até selecionar).
- **Quando referenciar:** implementar modo 5 da sidebar direita stateful (task #52).
  [CRIAR SALA] aqui dispara modal #6.

---

## Medidas da barra superior (amostradas em 18/11/2026)

Fonte: [dota 2 menu.png](../assets/referencias-dota2/dota%202%20menu.png) (2561x1438, cliente a 1440p). Para 1080p, multiplicar por 0,75.

| Elemento | Medida no cliente | Como o FORMULADOTA aplica |
|---|---|---|
| Altura da barra | 80px (60px a 1080p), opaca, metal escuro | 48px no celular, 56px a partir de 1280px; fundo opaco em gradiente `bg-base` para `bg-deep` |
| Sulco entre placas | diagonal "/" que avança ~30px em 80px (cerca de 20 graus), ~3px de largura | placas com `skewX(-20deg)` e 4px de vão |
| Placa do logo | trapézio de 208px no topo e 190px na base, desce ~17px abaixo da barra; ombros de 280px que acabam ~5px abaixo | face que desce 6px (10px a partir de 1280px), ombros mais largos, base acesa em vermelho |
| Brilho do logo | logo em brasa com halo e fagulhas | halo vermelho da marca que respira devagar, 3 fagulhas; tudo para com `prefers-reduced-motion` |
| Abas | ~200px cada, caixa-alta com espaçamento largo, ativa mais clara | placas do tamanho do texto até 1800px (piso de 88px a partir dele, 128px a partir de 2400px); ativa com base vermelha |
| Direita | moeda em dourado, ícones em placas, placa dourada (Dota Plus), placa vermelha de sair encostada na borda | ícones em placas, Planos na placa dourada, CONDUTA e ENTRAR em placas vermelhas, a última encostada na borda |
| Faixa de aviso | ~30px centralizada sob a barra | ainda não aplicada (pílulas de fila e PROs seguem dentro da barra) |

Código: `src/components/client-shell/top-bar.tsx`, `top-bar-chrome.tsx` e `top-bar.module.css`.

---

## Régua de validação — toda decisão de UI dota-client

Antes de implementar qualquer elemento de UI que envolva navegação, sidebar, bottom-bar
ou comportamento de "client", aplique esta sequência:

1. **Localizar referência neste catálogo.** Se elemento similar não existe em
   nenhuma das 8 imagens (#1 a #8), questione: é diferencial intencional ou erro?
2. **Documentar referência usada no PR/commit.** Ex: "Sidebar direita modo
   lobby-ativo segue ref [lobby criado.png](../assets/referencias-dota2/lobby%20criado.png) (#7) — CTA vermelho [INICIAR PARTIDA]".
3. **Validar em PR review.** Se sub-componente UI diverge da referência, comentar:
   "diverge de #N — qual o motivo?".

Anti-pattern: implementar UI dota-client baseado em memória, screenshots externos
não-catalogados, ou referências verbais sem checar este catálogo primeiro.

---

## Conexões com outros docs fundacionais

- **[[UX_PRINCIPLES]] M2** ("Navigation 3-col Dota 2 Client Style") — referencia
  este catálogo na seção "Histórico — Reformulação 2026-05-24".
- **`src/components/client-shell/shell.tsx`** (Sistema A canônico) — referencia
  imagens #1, #2, #3, #4 no JSDoc.
- **Memória `feedback_dota2_client_canonical.md`** — referencia este catálogo como
  fonte autoritativa visual.

---

## Decisões pendentes

- [ ] **Renomear pra kebab-case?** Ex: [dota 2 menu.png](../assets/referencias-dota2/dota%202%20menu.png) → `01-main-menu.png`. Vantagem:
  paths sem espaços (melhor em CI/scripts). Desvantagem: mesma — atualizar referências.
- [ ] **Adicionar diagramas ASCII** complementares pra cada modo da sidebar direita?
  Útil pra leitura cega (acessibilidade) e contexto sem abrir as imagens. Pode ser
  task separada.
