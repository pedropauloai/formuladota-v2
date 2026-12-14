#!/usr/bin/env bash
# Exercita a consulta real em PostgreSQL descartável, sem rede nem credenciais reais.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
n="fd-relatorio-semanal-$BASHPID"
docker run --detach --rm --pull never --network none --name "$n" --label fd.sandbox=funil-semanal \
  --tmpfs /var/lib/postgresql/data:rw,size=700m --env POSTGRES_PASSWORD=local-fixture-only \
  public.ecr.aws/supabase/postgres:17.6.1.167 postgres -D /etc/postgresql -c cron.launch_active_jobs=off >/dev/null
trap 'docker stop -t 6 "$n" >/dev/null 2>&1 || true' EXIT
test "$(docker inspect "$n" --format '{{.HostConfig.NetworkMode}}/{{len .HostConfig.PortBindings}}')" = none/0
pg() { docker exec -i "$n" psql -X -qAt -U postgres -v ON_ERROR_STOP=1 "$@"; }

ready=0
for i in $(seq 1 45); do
  if docker logs "$n" 2>&1 | grep 'PostgreSQL init process complete' >/dev/null && pg -c 'select 1' </dev/null 2>/dev/null | grep -qx 1; then
    ready=1
    break
  fi
  sleep 1
done
test "$ready" = 1
pg < scripts/funil/relatorio-semanal-fixture.sql
medir() { pg -v inicio="$1" < scripts/funil/relatorio-semanal.sql | cut -d'|' -f3-9; }

diff -u <(printf '%s\n' 't|ficha_meta|3|1|1|2|1' 't|home|3|1|1|1|1') <(medir '2026-01-01 00:00+00')
diff -u <(printf '%s\n' 't|ficha_meta|0|0|0|0|0' 't|home|0|0|0|0|0') <(medir '2025-01-01 00:00+00')
diff -u <(printf '%s\n' 'f|ficha_meta|||||' 'f|home|||||') <(medir '2099-01-01 00:00+00')
echo "3 verificações passaram: ordem e deduplicação, janela vazia, janela incompleta."
