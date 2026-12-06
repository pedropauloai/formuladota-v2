# Replay 3D no histórico

Port do renderizador D2Edge na aba **Replay** (com atalho ao lado do ID). O minimapa 2D é o padrão; estado de
tempo, reprodução, velocidade e herói em foco pertencem à mesma linha do tempo.

## Origem
D2Edge MIT, revisão 2191f73b5d10157011f8b483a0cb0855072c139b.
`upstream/LICENSE` cobre os módulos vendorizados, `View3D.tsx`, `Hud3D.tsx` e
as regras derivadas de CSS. Não inclui textura, geometria, modelagem, marcas,
heróis ou outros arquivos do jogo. A área 3D credita D2Edge, Oldgrowth e Valve.

## Ativar
O 3D vale para qualquer partida com o `.detl` no bucket (a fonte da verdade é o
arquivo, não uma lista manual). O botão aparece para toda partida válida quando
`REPLAY_3D_ASSETS_APPROVED=1`; sem o `.detl` da partida, o viewer volta ao 2D
sozinho. Não coloque os arquivos em `public/`. Depois de confirmar os direitos,
crie um bucket privado `replay-3d-private`, sem políticas de leitura do cliente.
Somente a rota `/replay-3d-assets/` deve entregar o arquivo, sem cache, depois
de verificar a aprovação. Sem a variável de servidor `REPLAY_3D_ASSETS_APPROVED=1`,
o 3D fica desligado: o botão não aparece e o servidor não entrega nenhum arquivo.
Só ligue a variável depois de hospedar e verificar os recursos licenciados. Não há
controle no Admin. Não há hotlink para o armazenamento do D2Edge.

- `timelines/<id>.{core,creeps}.detl`: extração Manta/D2Edge da **mesma partida**.
  O 3D precisa de amostras por segundo, ações e creeps. A resposta STRATZ que já move
  o 2D não inventa esses dados. Para gerar novos arquivos, usar o parser `parser/cmd/extract`
  e `pipeline/dataset/timeline_codec.py` da revisão acima. Remover identificadores
  de conta e nomes de jogadores não necessários antes de converter e disponibilizar.
- `maps/7.42/{world.json,map.webp}` e `maps/7.42a-v2/{hd4096.webp,t/,r4/3d/}`:
  grid/árvores e cenário do patch calibrado. O renderer habilita gravações
  da linha 7.42 (7.42, 7.42a, 7.42b...) e da linha 7.41 (7.41, 7.41a...) —
  cada patch base tem seu
  próprio mapa (`maps/7.41/{world.json,map.webp}`
  e `maps/7.41f-v2/{hd4096.webp,t/,r4/3d/}`), porque o 7.42 mudou a geometria
  (Twin Gates, torres, rio, fonte Dire). A camada de relevo em alta é pedida no
  desktop; dispositivos de toque usam o modo leve por padrão.
- `data/{models.json,models-v2.json,models-v3.json,cast-slots.json,unit-models.json}`
  e `models/v{1,2,3}/*.glbz`. Cada manifesto aceita apenas a base de sua versão
  na mesma origem. Nenhuma mudança no CSP nem suporte a URLs fornecidas por visitantes.

Distribuir esses recursos somente após confirmar o direito de uso específico.
Antes de subir o `.detl` de uma partida, conferir os três ativos principais
(terreno, modelos, replay), verificar o alinhamento e testar troca 2D/3D
no mesmo segundo. Sem dados 3D ou GPU disponível, o 2D permanece intacto.
