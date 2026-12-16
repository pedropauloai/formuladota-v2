# Renovação dos cosméticos existentes, lote 1

Decisão de 15/12/2026: substituir as bordas e molduras coloridas antigas
por peças no padrão dos provadores (#435). Usar acabamento, geometria e
movimento, não apenas mudar a cor. Preservar as capas oficiais e todos os
efeitos WebGL existentes, inclusive o referido como Neve. A troca aqui é
apenas a aparência de um item, sem troca de item na conta ou desbloqueio.

## Inventário auditado no Git

As referências abaixo são `slug` (imutável nesta entrega). O UUID de cada
registro é criado pelo banco e não aparece nos seeds. A lista é do código
(080, 082 e 151), não uma leitura do inventário de produção. O catálogo
mostra os itens ativos; o efeito no perfil depende do registro equipado.

| Slot | Itens de referência | Aplicação hoje / preservação |
| --- | --- | --- |
| `ring` | `ring_classic` (Comum); `ring_tier_` + novato/aprendiz/piloto/as/lendario/mistico (Comum, Comum, Raro, Épico, Lendário, Imortal); `ring_fx_` + pulse/ember/electric/aurora/inferno/arcane (Raro, Épico, Lendário, Lendário, Lendário, Lendário) | Acabamento da barra de XP no avatar, coleção e vitrine. O anel clássico, a barra sem cosmético e o WebGL da ponta continuam como antes. |
| `frame` | `frame_none` (Comum); `frame_brand` (Raro); `frame_gold` (Épico); `frame_mystic` (Imortal) | Camada externa. Sem Moldura continua limpo. Fórmula recebe chanfros e rebites industriais; Dourada recebe anéis concêntricos e gravação; Mística ganha filigrana, gema e um único feixe ao apontar ou focar. Traçado (formato aceito, sem seed) usa o circuito completo do provador. |
| `badge` | `badge_doutrinado` (Raro); `badge_mistico` (Imortal) | Respeita o selo equipado; novas gravuras no lugar do ícone genérico. Não confundir com selo do Battle Pass, medalha Valve e selos inéditos dos provadores. |
| `profile_theme` | `theme_css_neutral/radiant/dire/immortal` + `bg_dota_01…10`; respectivamente Comum a Imortal e pares de cinco raridades | Fundo da página pública ou própria e miniaturas da coleção e seletor. Todos os refs, imagens, thumbs e CSS continuam iguais. |
| `smoke` | `smoke_default` (Comum), `smoke_ember` (Raro), `smoke_mystic` (Imortal) | WebGL na busca, no aceite e na prévia. Preservado integralmente. O nome “Neve” não apareceu nos seeds auditados; não se modifica o renderizador/shader nem a leitura de efeitos não identificados. |
| `name_effect`, `notification_sound`, `chat_reaction` | Slots previstos sem peças semeadas nestas migrations | As placas e entradas do provador não são equipáveis aqui. Não atribuir nenhum item ou efeito a contas que não o têm. |

## Comportamento verificável

- **Coleção e loja de Shards** mostram a mesma peça de verdade. Os tipos e
  nomes do catálogo, direito por mérito, posse, equipado, bloqueado, ordem e
  preço continuam vindo das fontes atuais. Raridade também ganha marcas,
  mantendo texto e as cinco categorias já existentes. Sem alteração de ação.
- **Perfil próprio e público** usam o equipamento do dono já recebido na
  consulta do fundo. Não acrescentam requisição ou exibem cosmético do
  visitante no perfil alheio. **Miniperfil** usa os mesmos aros e selo do dono;
  listas de amigos, ranking e placar não ganham ativos nem consultas.
- Moldura é SVG, decorativa, sem clique ou acesso a rede. Ausente/sem moldura
  não muda o avatar. Não muda o tamanho da caixa, foto, nível, % de XP,
  medalha, enquadramento ou cor do shader WebGL atual.
- **Em uso real**, os modelos ficam imóveis até apontar ou focar a área de
  destaque; uma volta de 3,6 s, sem animação em repouso ou em listas gerais. Em
  toque ou movimento reduzido, o metal fica estático. **No provador**, o
  botão continua sendo o controle do loop completo.
- Sem migração, alteração dos arquivos de capa, WebGL, checkout, saldo,
  nível, raridade econômica, IDs, quantidade de itens, flags ou posse.
- Reversão pelo commit de UI, sem reparo no banco. Próximo lote separado:
  validar as opções de acervo real e então propor distribuição, já com regras
  e alternativas para quem comprou cosméticos atuais, sem promessa antecipada.

Referência de direção: [Queda Coronal oficial](https://www.dota2.com/crownfall/comic1?l=brazilian),
em especial acabamento reconhecível e animação diferenciada; artes novas são
originais e não importam arquivos da Valve.
