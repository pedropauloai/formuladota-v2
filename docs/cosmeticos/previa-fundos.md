# Prévia pública dos fundos de perfil

A página estática `/planos/previa-fundos.html` mostra o seletor real do perfil com cinco
fundos SVG originais e oito capas do acervo de Dota 2. “Aplicar na prévia” só muda o perfil fictício da aba. Cancelar
ou escapar fecha o seletor sem aplicar; recarregar volta à Vigília do Rio. Não
habilita catálogo, desbloqueio, compra, equipar na conta ou Battle Pass.

O HTML fica fora da sessão e do layout do app (a extensão `.html` é excluída
do proxy). Não puxa dados de usuário, não mede visitas e não publica em Discord.
Tem noindex e política CSP que só permite o seu script por hash, sem conexões
nem formulários. O botão “Testar fundo” e “Aplicar na prévia” não são ações
servidoras. A página está em pt-BR.

## Origem das capas

Os oito JPGs e suas miniaturas são os arquivos já servidos pelo perfil em
`/dota/backgrounds/bg-01.jpg` a `bg-08.jpg`, com nomes e raridades da migration 082.
“Acervo Dota 2” identifica a coleção do site, não autoria ou endosso da Valve.
Sem arquivos externos, alteração das artes, troca de créditos ou novo direito de
uso. As duas capas exclusivas de plano ficam fora do exemplo. A seleção carrega
a imagem grande sob demanda; a grade só usa os JPGs de miniatura e os SVGs.

## Manutenção

Com as dependências travadas do repositório instaladas, rode da raiz:

```bash
node scripts/cosmeticos/previa-fundos/build.mjs
node scripts/cosmeticos/previa-fundos/build.mjs --check
```

O gerador compila o seletor e os widgets usados no perfil com fixtures locais. Ele
rejeita imports do Supabase, ações reais e módulos de checkout/analytics. Atualize o
HTML regenerado se trocar o seletor/tokens do perfil. Não altere o HTML compilado à
mão. Os cinco desenhos estáticos em `public/cosmeticos/fundos/` são independentes
da equipe de molduras, reutilizáveis e não estão cadastrados como itens reais.

## Coleção experimental

As setas mudam o fundo do exemplo sem abrir o seletor e **Ver arte** esconde os
dados do perfil para comparar as ilustrações. Os fundos continuam estáticos.
Compare também as placas, os selos e suas entradas em
`/planos/previa-identidade` e os quatro aros em `/planos/moldura-previa`.
A Traçado inicia sem movimento, com o acabamento **Feixe + faíscas** selecionado.
Quando acionados, dois feixes percorrem o trilho fechado em sentidos iguais e
posições opostas. O miniperfil na lista continua imóvel.

**Estudo, não oferta.** Critérios sugeridos para uma futura distribuição direta;
não há sorteio, compra, concessão, equipagem persistente ou troca de raridade
de nenhuma peça que já esteja no inventário. A categoria Imortal preexistente
fica intocada.

| Raridade | Moldura | Fundo | Placa | Selo |
| --- | --- | --- | --- | --- |
| Comum | Aço Escovado | Vigília do Rio | Largada | Olho no Jogo |
| Raro | Maré Alta | Estandarte da Forja | Maré Alta | Primeira Formação |
| Épico | Traçado | Portal das Marés | Convergência | Juntos de Novo |
| Lendário | Coroa Solar | Orrério do Eclipse, Bosque do Ocaso | Coroa Solar | — |

- Entrada: Aço Escovado e Vigília do Rio no nível 1; Largada no 2.
- Progressão pessoal: Maré Alta (moldura e placa) no nível 4, Traçado no 6,
  Portal das Marés no 12 e Bosque do Ocaso no 25. Estandarte da Forja seria
  opção de escolha direta por Shards, sem preço definido aqui.
- Mérito: primeiro relatório próprio para Olho no Jogo; primeiro 5×5 confirmado
  para Primeira Formação; reencontro em outro dia com alguém do mesmo time
  para Juntos de Novo. Não exigir vitória nem expor os colegas.
- Passe: conjunto sazonal de Convergência e Orrério do Eclipse. Coroa Solar
  (moldura e placa) seria o acabamento de nível 20 com passe elegível.
  As três entradas acompanham as respectivas placas, sem cobrar por efeito.
  Não ofertar benefícios até validar os critérios e a entrega real.
