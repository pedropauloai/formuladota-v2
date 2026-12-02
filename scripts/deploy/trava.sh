#!/bin/bash
# Trava do deploy: publicar recarrega a página de quem está numa sala de voz e derruba a voz de todos.
# Sai com 1, sem publicar, com alguém numa sala real nos últimos 30 s, com live aberta, ou se não der para conferir.
# Emergência (consertar o site no meio da live): DEPLOY_COM_GENTE=1 pnpm cf:deploy
set -u

if [ "${DEPLOY_COM_GENTE:-}" = "1" ]; then
  echo "trava do deploy: liberada à força (DEPLOY_COM_GENTE=1)"
  exit 0
fi
URL="${NEXT_PUBLIC_SUPABASE_URL:-}"
KEY="${SUPABASE_SERVICE_ROLE_KEY:-}"
if [ -z "$URL" ] || [ -z "$KEY" ]; then
  echo "trava do deploy: faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente (o .env.producao)"
  exit 1
fi

# Quantas linhas a consulta devolve (cada linha traz a chave pedida uma vez); falha se a consulta falhar.
# O resolvedor de casa perde consultas de DNS: novas tentativas em qualquer erro.
linhas() {
  local saida codigo corpo
  saida=$(curl -s --max-time 20 --retry "${TRAVA_TENTATIVAS:-5}" --retry-all-errors --retry-delay 3 -w '\n%{http_code}' \
    -H "apikey: $KEY" -H "Authorization: Bearer $KEY" "$URL/rest/v1/$1") || return 1
  codigo=${saida##*$'\n'}
  corpo=${saida%$'\n'*}
  [ "$codigo" = "200" ] || return 1
  grep -o "\"$2\"" <<<"$corpo" | wc -l
}

desde=$(date -u -d '-30 seconds' +%Y-%m-%dT%H:%M:%SZ)
# Os membros ligam à sala por room_id e por moved_to: a ligação vai nomeada, senão o banco responde 300 (ambígua).
# Quem está no Ausente não conta: ali não há voz para o deploy derrubar, e um ausente travaria o deploy por horas.
na_sala=$(linhas "voice_room_members?select=user_id,sala:voice_rooms!voice_room_members_room_id_fkey!inner(is_test,is_afk)&sala.is_test=is.false&sala.is_afk=is.false&last_seen_at=gt.$desde" user_id) || na_sala=""
lives=$(linhas "store_live_sessions?select=id&is_test=is.false&status=eq.ao_vivo" id) || lives=""

if [ -z "$na_sala" ] || [ -z "$lives" ]; then
  echo "trava do deploy: não deu para conferir a sala de voz e a live no banco; deploy parado (emergência: DEPLOY_COM_GENTE=1)"
  exit 1
fi
na_sala=$((na_sala))
lives=$((lives))
if [ "$na_sala" -gt 0 ] || [ "$lives" -gt 0 ]; then
  echo "trava do deploy: $na_sala pessoa(s) numa sala de voz agora e $lives live aberta; publicar derruba a voz de quem está lá."
  echo "Espere a sala esvaziar e a live fechar (ela fecha sozinha 3 h depois da última chamada) ou, em emergência, DEPLOY_COM_GENTE=1."
  exit 1
fi
echo "trava do deploy: ninguém numa sala de voz e nenhuma live aberta; pode publicar"
