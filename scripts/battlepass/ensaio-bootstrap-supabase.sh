#!/usr/bin/env bash
# Banco local descartável. Use somente para revisar a montagem da homologação.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
rev=c6f7fd0ee773adedcc3d8088ea9e96ef2b9406de
git cat-file -e "$rev:supabase/migrations"
n="fd-checkout-base-$(date +%s)-$BASHPID"
log=$(mktemp /tmp/fd-migration.XXXXXX)
docker run --detach --rm --pull never --network none --name "$n" --label fd.sandbox=checkout --tmpfs /var/lib/postgresql/data:rw,size=900m --env POSTGRES_PASSWORD=local-synthetic-fixture-only public.ecr.aws/supabase/postgres:17.6.1.167 postgres -D /etc/postgresql -c cron.launch_active_jobs=off >/dev/null
trap 'docker stop -t 8 "$n" >/dev/null 2>&1 || true; rm -f -- "$log"' EXIT
ready=0
for i in $(seq 1 45); do
 if docker logs "$n" 2>&1 | grep -F 'PostgreSQL init process complete; ready for start up.' >/dev/null && docker exec "$n" pg_isready -U postgres -q && docker exec "$n" psql -X -U postgres -Atc 'select 1' 2>/dev/null | grep -qx 1; then ready=1; break; fi
 sleep 1
done
if [ "$ready" != 1 ]; then docker logs "$n" 2>&1 | tail -16; exit 4; fi
isolation=$(docker inspect "$n" --format '{{.HostConfig.NetworkMode}}/{{len .HostConfig.PortBindings}}')
[ "$isolation" = none/0 ] || { echo "Banco não está isolado; abortado."; exit 8; }
echo "Banco sem rede e sem portas publicadas"
pg() { docker exec -i "$n" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }

docker exec "$n" psql -X -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q -c "alter role supabase_storage_admin password 'storage-fixture-only';" </dev/null
sm="$n-storage"
cid=
trap 'if [ -n "$cid" ]; then docker rm -f "$cid" </dev/null >/dev/null 2>&1 || true; fi; docker stop -t 8 "$n" </dev/null >/dev/null 2>&1 || true; rm -f -- "$log"' EXIT
cid=$(docker run --detach --pull never --network "container:$n" --name "$sm" --label fd.sandbox=checkout-storage \
 --tmpfs /var/lib/storage:rw,size=64m \
 -e DATABASE_URL=postgresql://supabase_storage_admin:storage-fixture-only@127.0.0.1:5432/postgres \
 -e ANON_KEY=fixture-only -e SERVICE_KEY=fixture-only -e AUTH_JWT_SECRET=local-fixture-never-use-outside-this-container-0000 \
 -e STORAGE_BACKEND=file -e FILE_STORAGE_BACKEND_PATH=/var/lib/storage -e FILE_SIZE_LIMIT=5242880 \
 -e ENABLE_IMAGE_TRANSFORMATION=false -e TENANT_ID=fd-local -e GLOBAL_S3_BUCKET=fixture -e REGION=local \
 public.ecr.aws/supabase/storage-api:v1.73.1)
hasstorage=0
for j in $(seq 1 30); do
 if pg -Atc "select to_regclass('storage.buckets') is not null and to_regclass('storage.objects') is not null" </dev/null 2>/dev/null | grep -qx t; then hasstorage=1; break; fi
 if [ "$(docker inspect "$cid" --format '{{.State.Running}}')" != true ]; then break; fi
 sleep 1
done
if [ "$hasstorage" != 1 ]; then
 echo "Storage local não iniciou; diagnóstico sem valores de configuração"
 docker logs "$cid" 2>&1 | grep -Eio 'Reason: [^"\\]{0,200}|ECONNREFUSED|password authentication failed|permission denied|invalid url|missing[^,;"]{0,60}' | head -9 || true
 exit 8
fi
echo "Storage do Supabase inicializado apenas dentro do namespace sem rede"

docker exec "$n" psql -X -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q -c "alter role supabase_admin password 'realtime-fixture-only'; create schema if not exists _realtime authorization supabase_admin;" </dev/null
rt=
trap 'if [ -n "$rt" ]; then docker rm -f "$rt" </dev/null >/dev/null 2>&1 || true; fi; if [ -n "$cid" ]; then docker rm -f "$cid" </dev/null >/dev/null 2>&1 || true; fi; docker stop -t 8 "$n" </dev/null >/dev/null 2>&1 || true; rm -f -- "$log"' EXIT
rt=$(docker run --detach --pull never --network "container:$n" --name "$n-realtime" --label fd.sandbox=checkout-realtime \
 -e PORT=4000 -e APP_NAME=realtime -e DB_HOST=127.0.0.1 -e DB_PORT=5432 -e DB_USER=supabase_admin \
 -e DB_PASSWORD=realtime-fixture-only -e DB_NAME=postgres -e 'DB_AFTER_CONNECT_QUERY=SET search_path TO _realtime' \
 -e API_JWT_SECRET=fixture-only-not-for-production-0123456789 -e METRICS_JWT_SECRET=fixture-only-not-for-production-0123456789 \
 -e SECRET_KEY_BASE=fixture-only-not-for-production-0123456789012345678901234567890123456789 \
 -e DB_ENC_KEY=fixture123456789 -e SEED_SELF_HOST=true -e RUN_JANITOR=false -e 'ERL_AFLAGS=+S 2:2' \
 public.ecr.aws/supabase/realtime:v2.130.0)
hasrealtime=0
for j in $(seq 1 35); do
 if pg -Atc "select to_regclass('realtime.messages') is not null and to_regprocedure('realtime.topic()') is not null" </dev/null 2>/dev/null | grep -qx t; then hasrealtime=1; break; fi
 if [ "$(docker inspect "$rt" --format '{{.State.Running}}')" != true ]; then break; fi
 sleep 1
done
if [ "$hasrealtime" != 1 ]; then
 echo "Realtime não inicializou"
 docker logs "$rt" 2>&1 | tail -14
 exit 9
fi
echo "Realtime inicializado no mesmo namespace local"
[ "$(pg -Atc "select current_setting('cron.launch_active_jobs',true)" </dev/null)" = off ] || { echo "Cron não confirmado como desativado; abortado."; exit 7; }
echo "Execução das tarefas agendadas desativada no banco de teste"

emit() {
 while IFS= read -r f; do
   base=$(basename "$f")
   printf '\n\\echo FD_MIGRATION %s\n' "$base"
   case "$base" in
     006_finalize_pedro_coach_seed.sql) cat <<'SQL'
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values ('aa000000-0000-4000-8000-000000000001', 'coach-fixture@local.invalid', '{}'::jsonb, '{}'::jsonb);
update public.profiles set is_admin=true, role='admin' where id='aa000000-0000-4000-8000-000000000001';
SQL
     ;;
     084_temp_uid_enable_rls.sql) echo 'create table if not exists public.temp_uid (id uuid);' ;;
     123_admin_analytics_views.sql) echo 'alter table public.matches add column if not exists lobby_id uuid references public.lobbies(id);' ;;
     134_queue_searchers_mmr_xp.sql) echo 'drop function if exists public.get_queue_searchers();' ;;
     219_progresso_fechamento.sql) git show "$rev:scripts/seed-test-data.sql" | awk '/^-- SEÇÃO 2/ { omit=1 } !omit { print }' ;;
     227_minhas_partidas.sql) cat <<'SQL'
create function public.handle_updated_at() returns trigger language plpgsql set search_path=public as 'begin new.updated_at = now(); return new; end';
SQL
     ;;
   esac
   git show "$rev:$f"
   printf '\n'
 done < <(git ls-tree -r --name-only "$rev" supabase/migrations | awk '/011_honor_ledger_admin_audit_calibration[.]sql$/ { hold=$0; next } /178_fila_cortesia[.]sql$|179_fila_tirar_da_party[.]sql$/ { party[++c]=$0; next } { print } /025_user_fichas_ledger[.]sql$/ { if (hold != "") print hold } /192_fila_revezamento_battlepass[.]sql$/ { for(i=1;i<=c;i++) print party[i] }')
}
if ! emit | pg -q >"$log" 2>&1; then
  printf 'Ultima migration iniciada: '
  grep '^FD_MIGRATION ' "$log" | tail -1 || true
  printf 'Total iniciadas: '
  grep -c '^FD_MIGRATION ' "$log" || true
  grep -E 'ERROR|HINT|DETAIL' "$log" | tail -8 || true
  exit 5
fi
printf 'Migrations aplicadas: '
grep -c '^FD_MIGRATION ' "$log"
[ "$(pg -Atc "select (select count(*) from public.subscriptions) + (select count(*) from public.subscription_payments)" </dev/null)" = 0 ] || { echo "Base deveria estar sem assinaturas e pagamentos."; exit 10; }
echo "Nenhuma assinatura nem cobrança; teste externo não executado."
if [ "${1:-}" = "--com-analise" ]; then
 pg -q < scripts/battlepass/fixture-analise-ao-vivo.sql
 [ "$(pg -Atc "select (select count(*) from public.analise_live_pedidos) + (select count(*) from public.subscriptions) + (select count(*) from public.subscription_payments)" </dev/null)" = 0 ] || { echo "O ensaio deixou dados."; exit 13; }
 echo "O rollback removeu todos os pedidos, assinaturas e pagamentos de teste."
fi
if [ "${1:-}" = "--com-auth" ] || { [ "${1:-}" = "--com-planos" ] || [ "${1:-}" = "--com-cliques" ]; }; then

at=
rest=
trap 'for job in "$at" "$rest" "$rt" "$cid"; do if [ -n "$job" ]; then docker rm -f "$job" </dev/null >/dev/null 2>&1 || true; fi; done; docker stop -t 8 "$n" </dev/null >/dev/null 2>&1 || true; rm -f -- "$log"' EXIT
docker exec "$n" psql -X -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q -c "alter role supabase_auth_admin password 'auth-staging-fixture-only'; alter role authenticator password 'rest-staging-fixture-only';" </dev/null
local_jwt=fd-staging-synthetic-key-2026-offline-only-000000000
at=$(docker run -d --pull never --network "container:$n" --name "$n-auth" --label fd.sandbox=checkout-auth \
 -e GOTRUE_API_HOST=127.0.0.1 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1:9999 \
 -e GOTRUE_SITE_URL=https://checkout-fixture.invalid -e GOTRUE_DB_DRIVER=postgres \
 -e GOTRUE_DB_DATABASE_URL=postgresql://supabase_auth_admin:auth-staging-fixture-only@127.0.0.1:5432/postgres \
 -e GOTRUE_JWT_SECRET="$local_jwt" -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
 -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true -e GOTRUE_DISABLE_SIGNUP=false \
 public.ecr.aws/supabase/gotrue:v2.196.0)
rest=$(docker run -d --pull never --network "container:$n" --name "$n-rest" --label fd.sandbox=checkout-rest \
 -e PGRST_DB_URI=postgresql://authenticator:rest-staging-fixture-only@127.0.0.1:5432/postgres -e PGRST_DB_SCHEMAS=public \
 -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$local_jwt" -e PGRST_SERVER_HOST=127.0.0.1 \
 public.ecr.aws/supabase/postgrest:v16.2)
if ! docker exec -i -e FIXTURE_JWT="$local_jwt" "$cid" node >"$log" 2>&1 <<'NODE'
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const sign = role => {
 const encode = o => Buffer.from(JSON.stringify(o)).toString("base64url");
 const h=encode({alg:"HS256",typ:"JWT"}), p=encode({role,exp:Math.floor(Date.now()/1000)+90});
 return h+"."+p+"."+crypto.createHmac("sha256",process.env.FIXTURE_JWT).update(h+"."+p).digest("base64url");
};
const post = (url,body) => fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
(async()=>{
 const auth="http://127.0.0.1:9999";
 const rest="http://127.0.0.1:3000";
 for(let i=0;i<35;i++){
  const ready=await Promise.all([fetch(auth+"/health"),fetch(rest+"/")]).then(r=>r.every(x=>x.ok)).catch(()=>false);
  if(ready)break; if(i===34)throw Error("Auth ou PostgREST não ficou disponível no endereço isolado");
  await new Promise(r=>setTimeout(r,1000));
 }
 const creds={email:"comprador-checkout@local.invalid",password:"fixture-only-not-real-2026-X"};
 const user=await post(auth+"/signup",creds);
 assert(user.ok,"Criação do usuário fictício: HTTP "+user.status);
 const login=await post(auth+"/token?grant_type=password",creds);
 assert(login.ok,"Login do usuário fictício: HTTP "+login.status);
 const verified=await login.json();
 assert.equal(typeof verified.access_token,"string");
 const paid=await fetch(rest+"/subscriptions?select=id", {headers:{Authorization:"Bearer "+sign("service_role")}});
 assert(paid.ok,"Consulta local ao livro: HTTP "+paid.status);assert.deepEqual(await paid.json(),[]);
 console.log("Auth local: login fictício OK. PostgREST local: zero assinaturas. Sem gateway externo e sem expor dados.");
})().catch(e=>{console.error(e.message);process.exitCode=1});
NODE
then
 tail -8 "$log"; exit 12
fi
cat "$log"
fi
if { [ "${1:-}" = "--com-planos" ] || [ "${1:-}" = "--com-cliques" ]; }; then
  bash scripts/battlepass/ensaio-planos-https.sh "$n" "$local_jwt" "$1"
fi
