#!/usr/bin/env bash
# Ensaio SQL local. Nada vindo de .env, nenhum bind a uma porta e nenhum gateway.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
rev=$(git rev-parse HEAD)
n="fd-checkout-homologacao-$(date +%s)-$BASHPID"
docker run --detach --rm --pull never --network none --name "$n" --label fd.sandbox=checkout --tmpfs /var/lib/postgresql/data:rw,size=900m --env POSTGRES_PASSWORD=local-synthetic-fixture-only public.ecr.aws/supabase/postgres:17.6.1.167 >/dev/null
trap 'docker stop -t 8 "$n" </dev/null >/dev/null 2>&1 || true' EXIT
ready=0
for i in $(seq 1 45); do
 if docker logs "$n" 2>&1 | grep -Fq 'PostgreSQL init process complete; ready for start up.' && docker exec "$n" pg_isready -U postgres -q && docker exec "$n" psql -X -U postgres -Atc 'select 1' 2>/dev/null | grep -qx 1; then ready=1; break; fi
 sleep 1
done
if [ "$ready" != 1 ]; then docker logs "$n" 2>&1 | tail -16; exit 4; fi
docker inspect "$n" --format 'network={{.HostConfig.NetworkMode}} published={{json .HostConfig.PortBindings}}'
pg() { docker exec -i "$n" psql -X -U postgres -v ON_ERROR_STOP=1 "$@"; }
pg -q -c 'create database fd_checkout_fixture template template0' </dev/null
fp() { pg -d fd_checkout_fixture "$@"; }
fp -q <<'SQL'
create schema auth;
create function auth.uid() returns uuid language sql as 'select null::uuid';
create function public.is_admin() returns boolean language sql as 'select false';
create function public.set_updated_at() returns trigger language plpgsql as 'begin new.updated_at = now(); return new; end';
create table profiles(id uuid primary key);
create table store_live_sessions(id uuid primary key);
create table store_bookings(id uuid primary key);
create table level_thresholds(level int, total_xp int, shards_reward int);
create table progresso_extrato(origem text constraint progresso_extrato_origem_check check (origem = any(array['um','dois','tres','quatro','cinco'])));
SQL
git show "$rev:supabase/migrations/008_subscriptions_mercadopago.sql" | fp -q
fp -q -c "alter table subscriptions add column tier text not null default 'plus', add column provider text not null default 'mp';" </dev/null
git show "$rev:supabase/migrations/190_battlepass.sql" | fp -q
git show "$rev:supabase/migrations/250_battlepass_anual_e_bonus.sql" | fp -q
fp -q <<'SQL'
DO $test$
DECLARE
  plan text;
  cents integer;
  days integer;
  deadline timestamptz;
  expiry timestamptz;
  buyer uuid := 'aa000000-0000-4000-8000-000000000001';
  other uuid := 'aa000000-0000-4000-8000-000000000002';
  sub uuid := 'bb000000-0000-4000-8000-000000000001';
BEGIN
  INSERT INTO profiles VALUES (buyer),(other);
  FOR plan,cents,days IN SELECT * FROM (VALUES ('mensal'::text,4700,31),('anual'::text,59900,366)) f LOOP
    deadline := now()+make_interval(days=>days);
    INSERT INTO subscriptions(id,user_id,tier,provider,is_test,plano,mp_preapproval_id)
    VALUES (sub,buyer,'battlepass','mp',true,plan,'fixture-only');
    UPDATE subscriptions SET status='authorized' WHERE id=sub;
    IF battlepass_ativo(buyer,true) IS DISTINCT FROM false OR EXISTS (SELECT 1 FROM subscription_payments) THEN
      RAISE EXCEPTION 'Autorização sem cobrança não pode liberar %',plan;
    END IF;
    PERFORM battlepass_cartao_cobranca(sub,'fixture-authorized','fixture-payment',cents,now(),deadline,'{}'::jsonb);
    SELECT next_payment_date INTO expiry FROM subscriptions WHERE id=sub;
    IF expiry IS DISTINCT FROM deadline OR battlepass_ativo(buyer,true) IS DISTINCT FROM true
      OR battlepass_ativo(other,true) IS DISTINCT FROM false OR battlepass_ativo(buyer,false) IS DISTINCT FROM false THEN
      RAISE EXCEPTION 'Liberação inválida após cobrança simulada: %',plan;
    END IF;
    PERFORM battlepass_cartao_cobranca(sub,'fixture-authorized','fixture-payment',cents,now(),deadline,'{}'::jsonb);
    IF (SELECT count(*) FROM subscription_payments) <> 1
      OR NOT EXISTS (SELECT 1 FROM subscription_payments WHERE paid_amount_cents=cents AND period_end=deadline AND status='pago')
      OR (SELECT next_payment_date FROM subscriptions WHERE id=sub) IS DISTINCT FROM expiry THEN
      RAISE EXCEPTION 'Reentrega mudou o registro ou prazo: %',plan;
    END IF;
    RAISE NOTICE 'Cartão %: autorizacao nao libera; cobranca ficticia libera; reentrega idempotente',plan;
    DELETE FROM subscriptions WHERE id=sub;
  END LOOP;
END
$test$;
SQL
echo "Confirmação SQL com PostgreSQL real descartável: 2 planos. Gateway, webhooks externos e Auth não chamados."
