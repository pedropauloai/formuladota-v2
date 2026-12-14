#!/usr/bin/env bash
set -euo pipefail
repo=$(pwd)
ns=${1:-}
fixture_key=fd-staging-synthetic-key-2026-offline-only-000000000
[[ "$ns" =~ ^fd-checkout-base-[0-9]+-[0-9]+$ ]] && [ "${2:-}" = "$fixture_key" ] || { echo "Use --com-planos no bootstrap isolado." >&2; exit 3; }
[ "$(docker inspect "$ns" --format '{{.HostConfig.NetworkMode}}/{{len .HostConfig.PortBindings}}/{{index .Config.Labels "fd.sandbox"}}')" = none/0/checkout ] || { echo "Container incompatível; abortado." >&2; exit 3; }
sandbox=$(mktemp -d /tmp/fd-planos-tls.XXXXXX)
services=()
finish() {
 for service in "${services[@]}"; do kill -TERM -- "-$service" 2>/dev/null || true; done
 for service in "${services[@]}"; do wait "$service" 2>/dev/null || true; done
 for attempt in 1 2 3 4; do
   if rm -rf -- "$sandbox" 2>/dev/null; then return; fi
   sleep 1
 done
 echo "Não foi possível limpar a cópia descartável." >&2
 return 1
}
case "$sandbox" in /tmp/fd-planos-tls.??????) ;; *) exit 2;; esac
trap finish EXIT
pid=$(docker inspect "$ns" --format '{{.State.Pid}}')
test "$pid" -gt 1
test "$(nsenter -t "$pid" -n ip -o link show | wc -l)" -eq 1
test -z "$(nsenter -t "$pid" -n ip route show)"
git archive HEAD | tar -x -C "$sandbox"
test -z "$(find "$sandbox" -name '.env*' -type f ! -name '.env.example' -print -quit)"
ln -s "$repo/node_modules" "$sandbox/node_modules"
openssl req -x509 -newkey rsa:2048 -noenc -days 1 -subj /CN=checkout-fixture.invalid -addext subjectAltName=DNS:checkout-fixture.invalid -keyout "$sandbox/fixture.key" -out "$sandbox/fixture.crt" 2>/dev/null
cp -- "$repo/scripts/battlepass/fixture-planos-gateway.mjs" "$sandbox/fixture-gateway.mjs"
cp -- "$repo/scripts/battlepass/fixture-planos-smoke.mjs" "$sandbox/fixture-smoke.mjs"
cp -- "$repo"/scripts/battlepass/fixture-checkout-*.mjs "$sandbox/"
cd "$sandbox"
nodebin=$(command -v node)
clean=(env -i PATH="/opt/node/bin:/usr/bin:/bin" HOME="$sandbox" NEXT_TELEMETRY_DISABLED=1)
export FIXTURE_JWT=$fixture_key
make_jwt() {
 "$nodebin" -e 'const e=x=>Buffer.from(JSON.stringify(x)).toString("base64url");const j=e({alg:"HS256",typ:"JWT"})+"."+e({role:process.argv[1],exp:Math.floor(Date.now()/1000)+720});console.log(j+"."+require("crypto").createHmac("sha256",process.env.FIXTURE_JWT).update(j).digest("base64url"))' "$1"
}
anon=$(make_jwt anon)
service=$(make_jwt service_role)
unset FIXTURE_JWT
docker exec "$ns" psql -X -U postgres -v ON_ERROR_STOP=1 -q -c "update public.feature_flags set enabled=true where key='battlepass_venda'" </dev/null
setsid nsenter -t "$pid" -n "${clean[@]}" "$nodebin" fixture-gateway.mjs >gateway.log 2>&1 &
services+=("$!")
simulator=()
webhook_secret=
if [ "${3:-}" = "--com-cliques" ]; then
  test -x "${FD_CHROMIUM:-}"
  # Confia só no hostname reservado deste test runner, só na cópia descartável.
  grep -q '^const config: NextConfig = {' next.config.ts
  sed -i '/^const config: NextConfig = {/a\  allowedDevOrigins: ["checkout-fixture.invalid"],' next.config.ts
  if [ "${FD_CHECKOUT_WEBHOOK:-0}" = 1 ]; then webhook_secret=$(openssl rand -hex 24); fi
  simulator=(MP_WEBHOOK_SECRET="$webhook_secret" MP_ACCESS_TOKEN=TEST-formuladota-offline-only NODE_OPTIONS="--import=$sandbox/fixture-checkout-fetch.mjs")
fi
setsid nsenter -t "$pid" -n "${clean[@]}" "${simulator[@]}" NEXT_PUBLIC_SITE_URL=https://checkout-fixture.invalid:3443 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:8010 NEXT_PUBLIC_SUPABASE_ANON_KEY="$anon" SUPABASE_SERVICE_ROLE_KEY="$service" "$nodebin" node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3443 --experimental-https --experimental-https-key fixture.key --experimental-https-cert fixture.crt >next.log 2>&1 &
services+=("$!")
for i in $(seq 1 50); do
 if nsenter -t "$pid" -n "${clean[@]}" curl -sS --max-time 1 --cacert fixture.crt --resolve checkout-fixture.invalid:3443:127.0.0.1 https://checkout-fixture.invalid:3443/robots.txt >/dev/null 2>&1; then break; fi
 if ! kill -0 "${services[1]}" 2>/dev/null; then tail -20 next.log; exit 5; fi
 sleep 1
done
if ! nsenter -t "$pid" -n "${clean[@]}" NEXT_PUBLIC_SUPABASE_ANON_KEY="$anon" "$nodebin" fixture-smoke.mjs; then tail -35 next.log; exit 6; fi
test "$(docker exec "$ns" psql -X -U postgres -Atc 'select (select count(*) from subscriptions)+(select count(*) from subscription_payments)' </dev/null)" = 0
echo "Zero assinaturas ou cobranças depois do teste HTTPS."

if [ "${3:-}" = "--com-cliques" ]; then
  if ! nsenter -t "$pid" -n "${clean[@]}" NEXT_PUBLIC_SUPABASE_ANON_KEY="$anon" FD_CHROMIUM="$FD_CHROMIUM" FD_FIXTURE_WEBHOOK_SECRET="$webhook_secret" LD_LIBRARY_PATH="${FD_CHROMIUM_LIBS:-}" "$nodebin" fixture-checkout-browser.mjs; then
    tail -32 next.log
    tail -12 gateway.log
    exit 11
  fi
  test "$(docker exec "$ns" psql -X -U postgres -Atc "select count(*) from subscription_payments where is_test and status='pago'" </dev/null)" = 4
  test "$(docker exec "$ns" psql -X -U postgres -Atc "select count(*) from subscription_payments where not is_test" </dev/null)" = 0
  echo "Livro isolado: quatro cobranças fictícias, nenhuma linha real."
fi
