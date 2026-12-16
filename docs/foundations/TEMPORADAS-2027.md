# Liga FORMULADOTA: beta de dezembro e temporadas de 2027

Decisão de 16/12/2026: fazer um beta apenas em dezembro e começar a primeira temporada oficial em 1º de janeiro de 2027, em ciclos de três meses. Este plano não altera o banco de produção, não abre a fila e não autoriza bot ou premiação.

## Calendário

Os intervalos abaixo são de Brasília (America/Sao_Paulo). O início é inclusivo e o fim é exclusivo. O beta vale apenas para lobbies marcados como piloto a partir de sua abertura, sem reclassificar partidas antigas.

| Fase | Começa | Termina antes de |
|---|---|---|
| Beta | Abertura controlada em dezembro de 2026 | 01/01/2027 00:00 |
| Temporada 1 | 01/01/2027 00:00 | 01/04/2027 00:00 |
| Temporada 2 | 01/04/2027 00:00 | 01/07/2027 00:00 |
| Temporada 3 | 01/07/2027 00:00 | 01/10/2027 00:00 |
| Temporada 4 | 01/10/2027 00:00 | 01/01/2028 00:00 |

## Beta: provar uma partida completa

- Começar com sala privada manual no Dota e dez jogadores confirmados, com duas vagas por função. Não ligar a busca pública nem depender de bot para a estreia.
- Medir: 10/10 entraram? Os times ficaram equilibrados? A sala começou e terminou? O placar e o replay ficaram corretos? Quantos toparam jogar de novo?
- Resultado beta, se exibido, aparece como beta. Não contar partida beta, treino, resultado sem confirmação nem ranked da Valve no ranking oficial da Liga.
- Sem prêmio no beta. Histórico real, conduta, medalha Valve, XP, Shards e cosméticos não são zerados ou apagados pela virada.

## Proposta para o ranking oficial

Abrir a S1 com zero partidas oficiais. Não carregar resultado nem MMR de teste como semente do ranking competitivo; usar a medalha Valve como referência inicial de equilíbrio, sem alterar o MMR Valve. Separar histórico e novos resultados por temporada. A política de recalibração entre temporadas oficiais fica registrada separadamente da exclusão do beta; não alterar retroativamente as temporadas antigas.

Atribuir a temporada com base na hora confirmada de início da partida, não pela hora em que o replay ou placar chega. Um lobby beta que começa em 31/12 às 23h59 e termina em 01/01 permanece no beta. Partidas pendentes, canceladas, repetidas por retentativa ou provenientes de fora da Liga não podem pontuar.

## O que falta no código

1. Existe painel de temporadas, mas ativar uma no admin altera a ativa. Não fazer isso para simular um preview.
2. A rotação atual roda uma vez por dia às 00h05 UTC (21h05 do dia anterior em Brasília). Não garante a virada à meia-noite local; testar uma transição determinística no fuso definido.
3. O cálculo busca a temporada que está ativa quando processa o resultado e pode aproveitar MMR de temporada anterior, inclusive beta. Fixar a temporada da partida pelo início e impedir herança de beta na S1 antes de liberar pontuação.
4. Verificar duas retentativas da mesma partida, placar atrasado atravessando cada virada, no máximo uma temporada ativa, beta fora do ranking oficial e prévia do calendário sem gravar resultado. Ensaiar em banco descartável antes de qualquer alteração em produção.
5. A data oficial é o marco do calendário, não promessa de fila automática. Se os testes não passarem, manter partidas manuais, sem pontuação oficial até corrigir. Não cadastrar prêmio nem publicar automaticamente.
