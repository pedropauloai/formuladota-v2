# Meta 7.000+ do FORMULADOTA

Amostra própria de ranqueadas All Pick públicas. O MMR é a média do lobby informada pela OpenDota em `GET /live`; não é o MMR de cada jogador, nem a medalha agregada da API de partidas públicas. Na descoberta exigimos lobby ranqueado, modo All Pick, sem torneio e elegível para espectador. A partida entra nas estatísticas somente depois de `GET /matches/{id}` confirmar data, duração, resultado e dez heróis válidos. Não usamos a base, a pontuação ou o nome do Dota2ProTracker como fonte.

O feed ao vivo destaca partidas, não lista todas as ranked. A amostra não representa todo o universo de 7.000–8.500 (pode se concentrar perto do topo da faixa). A interface exibe a contagem de partidas únicas, o patch, o horário da coleta e uma taxa de vitória somente com pelo menos oito escolhas. Mostra alerta de amostra inicial abaixo de 30 partidas. Não preenche o recorte com dados de medalhas, torneios ou de outro patch. Ordenação por escolhas observadas, não por probabilidade de vitória.

O job `meta-7000` é independente de `meta` e `meta-herois`, usa a chave OpenDota já configurada e o cache privado `dota_meta_cache`. No máximo uma rodada a cada 10 minutos; 12 placares na primeira coleta, normalmente até quatro por rodada, com fila limitada e nova tentativa espaçada. Guarda só ID da partida, MMR médio, início, heróis e resultado por lado, sem identidades de jogadores. As estatísticas olham apenas os últimos 7 dias dentro do patch atual e preservam o último resultado válido se a coleta falhar.

O Meta continua público. No Battle Pass, o relatório pessoal mantém as métricas existentes e oferece um atalho para estudar o novo recorte. Não passa a dizer que o relatório, os confrontos do Overlay ou todas as fichas por função usam o 7.000+.
