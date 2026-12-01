#!/bin/bash
# Prova da trava do deploy contra um banco falso (um servidor local de arquivos no lugar do Supabase): gente na
# sala, live aberta, banco fora do ar, resposta de erro e chave faltando travam; tudo vazio libera; o modo de
# emergência libera sempre. Sai com o número de falhas.
set -u
AQUI=$(cd "$(dirname "$0")" && pwd)
PASTA=$(mktemp -d)
PORTA=${PORTA_TESTE_TRAVA:-8799}
mkdir -p "$PASTA/rest/v1"
(cd "$PASTA" && exec python3 -m http.server "$PORTA" --bind 127.0.0.1 >/dev/null 2>&1) &
SERVIDOR=$!
trap 'kill "$SERVIDOR" 2>/dev/null; rm -rf "$PASTA"' EXIT
for _ in $(seq 1 100); do curl -s -o /dev/null "http://127.0.0.1:$PORTA/" && break; sleep 0.1; done

falhas=0
# nome, saída esperada (0 libera, 1 trava), linhas da sala, linhas da live, ambiente extra
caso() {
  local nome=$1 esperado=$2 sala=$3 live=$4
  shift 4
  rm -f "$PASTA/rest/v1/voice_room_members" "$PASTA/rest/v1/store_live_sessions"
  [ "$sala" = "-" ] || printf '%s' "$sala" > "$PASTA/rest/v1/voice_room_members"
  [ "$live" = "-" ] || printf '%s' "$live" > "$PASTA/rest/v1/store_live_sessions"
  env -u DEPLOY_COM_GENTE NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:$PORTA" SUPABASE_SERVICE_ROLE_KEY=chave-falsa TRAVA_TENTATIVAS=0 "$@" \
    bash "$AQUI/trava.sh" > "$PASTA/saida.txt" 2>&1
  local obtido=$?
  if [ "$obtido" = "$esperado" ]; then
    echo "ok    $nome"
  else
    echo "FALHA $nome: esperado $esperado, veio $obtido ($(head -1 "$PASTA/saida.txt"))"
    falhas=$((falhas + 1))
  fi
}

GENTE='[{"user_id":"a","voice_rooms":{"is_test":false}},{"user_id":"b","voice_rooms":{"is_test":false}}]'
LIVE='[{"id":"l"}]'
caso "sala vazia e sem live: libera" 0 '[]' '[]'
caso "gente numa sala de voz: trava" 1 "$GENTE" '[]'
caso "live aberta: trava" 1 '[]' "$LIVE"
caso "resposta de erro do banco: trava" 1 - '[]'
caso "banco fora do ar: trava" 1 '[]' '[]' NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9
caso "sem a chave: trava" 1 '[]' '[]' SUPABASE_SERVICE_ROLE_KEY=
caso "emergência com gente na sala: libera" 0 "$GENTE" "$LIVE" DEPLOY_COM_GENTE=1
echo "falhas: $falhas"
exit "$falhas"
