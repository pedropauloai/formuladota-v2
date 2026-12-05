# METODOLOGIA_FUNDAMENTOS.md — Fundamentos Táticos da Fórmula

> Documento fundacional permanente. É a camada **operacional/tática** da metodologia: o COMO
> aplicar em partida. Complementa, não substitui:
> - `METHODOLOGY.md` — a teoria (POR QUE a Fórmula funciona).
> - `docs/metodologia/A FÓRMULA DO DOTA DE CORRIDA.txt` — a 1ª aula teórica.
>
> **Autoria:** Pedro Paulo (PeterPPA · Imortal · criador da metodologia). Ditado em 2026-06-02.
> **Voz:** Mestre + Guardião. PT-BR. Sem emoji. Termos de Dota sem aspas.
> **Versão:** 1.0 — 2026-06-02.
>
> Estes são os fundamentos que alimentam o quiz de metodologia (níveis 0→6). Mantê-los fiéis
> aos números é crítico — o quiz deriva daqui.

---

## L1 — O meta é obrigatório

**Meta = Most Effective Tactic Available** (a tática mais eficaz disponível). Não é moda, não é
opinião — é o padrão que **mais se repete e apresenta o maior percentual de vitórias ao longo
do tempo**.

- O meta é apresentado e medido em **dota2protracker.com** — a referência de onde ler o que está
  funcionando no patch atual.
- **Ignorar o meta é ignorar o padrão de maior taxa de vitória.** Quem joga contra o meta está
  apostando opinião contra dado.
- Isso se conecta diretamente à lógica de **caos determinístico** da Fórmula (ver METHODOLOGY.md §4):
  sistemas complexos exibem padrões emergentes previsíveis — a mesma matemática da **sequência de
  Fibonacci** que aparece na natureza. O meta é esse padrão se manifestando em dados. Argumentar
  com fundamentos baseados em dados, não em achismo.

> Regra: leia o meta antes de jogar. Respeitar o meta é respeitar o padrão que os dados validam.

---

## L2 — Qualquer herói funciona em qualquer posição (se você for especialista)

Não existe herói "preso" a uma função. **Qualquer herói funciona em qualquer posição — desde que
o jogador seja um especialista naquele herói.**

- **Especialista = 1000 partidas com o mesmo herói**, verificável via **OpenDota API**.
- Você se torna especialista **na ranked, não na plataforma.** A maestria é construída jogando o
  jogo oficial; a plataforma reconhece e usa o que a ranked comprova.

> Regra: a posição não limita o herói — o que habilita um herói fora do padrão é a especialização
> comprovada (1000 partidas), não o palpite.

---

## L3 — A teoria do lado do mapa

Existe um padrão estatístico: **Iluminados (Radiant) que jogam no top têm maior chance de vitória
do que no bot — e o oposto vale para os Temidos (Dire).** Não é coincidência; é mecânica.

**Por quê:**
- Levar a **1ª torre da trilha vulnerável** (a safe lane do seu adversário) abre **muito espaço de
  farm** para você escalar de forma consistente.
- Ao mesmo tempo, você passa a **dominar o terreno elevado (high ground)** — que existe de
  propósito para controle de área por causa da mecânica de **fog (névoa/visão)** do Dota 2: quem
  está embaixo não enxerga quem está em cima.
- Com a visão do alto, você **sempre toma a iniciativa** sobre o adversário, que joga sem visão.

**A analogia do primeiro tiro:** quem venceria a 3ª Guerra Mundial entre EUA, China ou Rússia?
Quem der o primeiro tiro. No Dota 2, **todos os heróis são fortes e "roubados"** — têm potencial de
controle máximo sobre o adversário **se houver harmonia entre os jogadores da equipe**: enquanto um
jogador controla com stun por tempo suficiente, o outro chega e finaliza, sem dar tempo nem condição
de resposta. Esse é o **privilégio do start** — concedido, na maioria das vezes, pela vantagem da
**visão do terreno elevado**. É nisso que consiste a teoria do lado do mapa.

> Regra: jogue para tomar a torre da trilha vulnerável do adversário e dominar o alto. Quem tem a
> visão dá o primeiro tiro.

---

## L4 — A disputa começa na runa do minuto 00:00

O lado do mapa começa a ser decidido **antes da primeira criatura**. O jogo abre em **contagem
regressiva**; quando chega a zero, libera ao mesmo tempo as **primeiras ondas de creeps** e as
**primeiras runas de ouro** (que nascem de 4 em 4 minutos).

- **Disputar runa no lado errado é um erro.** Quem vai sozinho para o lado errado **provavelmente
  morre**.
- **Não se deve brigar gastando recurso pela disputa da runa do minuto 0.** O foco é **chegar com
  integridade** (vida cheia) e com a **skill de level 1 upada corretamente** para jogar e ganhar a
  lane.
- O jogador que fica brigando pela runa do minuto 0, **chega atrasado na 1ª wave e perde a XP dos
  primeiros creeps**, está jogando **simulador de herói** (anti-padrão 11): gastou recurso sem
  servir a um objetivo do mapa e atrasou a própria progressão.

> Regra: não morra nem gaste recurso pela runa do minuto 0. Chegue inteiro, com a skill certa,
> pronto para os primeiros creeps.

---

## L5 — Ganhar a lane e a matemática dos 9 creeps

**Definição: ganhar a lane = causar a primeira morte.** (Trabalhamos o cenário ideal, sem erros —
o objetivo é executar corretamente o que deve ser executado.)

**As 3 primeiras waves de creep são as mais importantes do jogo.** A matemática:

- Cada wave tem **3 creeps melee (57 de XP cada)** + **1 creep ranged (69 de XP)** = **240 de XP**.
- **240 é exatamente o que um herói precisa para subir do level 1 para o level 2.**
- O valor da XP do creep ser **ímpar é intencional**: a XP do herói no Dota 2 é um **número
  inteiro**. Dividir um número ímpar por 2 sobra "meio" — e como a XP do herói é inteira, **esse
  meio de XP é taxado pela Valve**.
- Consequência: **dois jogadores dividindo 50% da XP pegam o level 2 na morte do 9º creep** (não do
  8º) — ou seja, no **primeiro creep da terceira wave** (considerando 1 deny). Com mais denies, será
  necessário o 10º creep, e assim por diante.

**O que isso ensina:** o objetivo central é **progredir o herói de forma consistente**. Na lane,
isso significa preocupar-se **atenta e intencionalmente com os primeiros 9 creeps e nada mais além
disso**. Não é para fazer pull, não é para cortar wave — **é para jogar a lane**.

- Mesmo numa **matchup desfavorável**: a dupla que **pega o level 2 primeiro será sempre mais forte**
  do que a dupla ainda no level 1 — **independente da matchup** — porque **4 skills têm um power
  spike muito maior do que 2 skills**.
- **Pull só depois de ganhar a lane.**
- *"E se o adversário for muito bom e ganhar a lane? Como recupero?"* — **Aprenda a aproveitar a
  oportunidade de erro do adversário**, principalmente quando ele já está em vantagem. Tenha calma e
  paciência: o erro vem mais cedo ou mais tarde, mas **é garantido que acontece**. (Conecta com
  METHODOLOGY.md §6 — jogar no erro do adversário.)

> Regra: foque nos primeiros 9 creeps para garantir o level 2 antes do adversário. Sem pull, sem
> cortar wave. Ganhe a lane (cause a primeira morte) e só então manipule a wave.

---

## L6 — O efeito borboleta

Dota 2 aplica o **efeito borboleta de forma muito agressiva**: pequenas vantagens no início
amplificam ao longo da partida.

- Se o seu **começo de jogo (as 3 primeiras waves) for bom**, o seu **meio e final de jogo tendem a
  ser bons também**.
- O inverso também vale: erros no começo se propagam. Por isso L4 e L5 são tão decisivos — eles são
  o input do efeito borboleta.

> Regra: trate as 3 primeiras waves como o investimento de maior retorno da partida. O começo
> consistente é o que torna o resto consistente.

---

## Conexões com a Doutrina

- **L4 e L5 ↔ Anti-padrão 11 (Simulador de Herói):** jogar sem objetivo do mapa (brigar por runa
  errada, ignorar os 9 creeps) é o simulador em ação.
- **L5 (aproveitar o erro do adversário) ↔ METHODOLOGY.md §6** e o Princípio da paciência
  estratégica.
- **L1 (meta como dado, não opinião) ↔ METHODOLOGY.md §4** (caos determinístico / Fibonacci) e
  Princípio 1 (autorresponsabilidade baseada em fundamentos, não achismo).
- **Tudo ↔ a Tese Central (METHODOLOGY.md §1):** progredir o herói de forma consistente e impedir a
  progressão do adversário.

---

## Nota de manutenção

Números de mecânica (XP de creep, timers de runa, etc.) refletem o ensino de Pedro no momento da
redação. A Valve altera valores por patch — revalidar esses números a cada patch relevante antes de
usá-los como verdade absoluta no quiz. A **lógica** (progressão consistente, lado do mapa,
priorizar os primeiros creeps, efeito borboleta) permanece válida independente dos números exatos.

*Conteúdo ditado por Pedro Paulo em 2026-06-02. Mais aulas/fundamentos serão adicionados conforme
Pedro documentar. Fonte do quiz de metodologia (níveis 0→6).*
