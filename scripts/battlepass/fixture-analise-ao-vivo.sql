-- Executar apenas pelo ensaio offline: nunca usa perfis ou partidas existentes.
begin;
do $$
declare
  assinante uuid := 'df000000-0000-4000-8000-000000000001';
  admin uuid := 'df000000-0000-4000-8000-000000000002';
  assinatura uuid;
  primeiro uuid;
  segundo uuid;
  pedido jsonb;
  partida bigint := 1000000001;
  vod text := 'https://example.com/replay?t=600';
  decidiu_em_original timestamptz;
begin
  if current_setting('cron.launch_active_jobs', true) is distinct from 'off'
     or exists (select 1 from public.subscriptions)
     or exists (select 1 from public.subscription_payments) then
    raise exception 'O ensaio exige banco descartável, sem cobranças e com cron desligado';
  end if;
  insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  values (assinante, 'assinante-analise@local.invalid', '{}'::jsonb, '{}'::jsonb),
         (admin, 'admin-analise@local.invalid', '{}'::jsonb, '{}'::jsonb);
  update public.profiles set is_admin = true, role = 'admin' where id = admin;
  insert into public.ranked_partidas (dota_match_id, start_time, duration_s)
  values (partida, now() - interval '1 hour', 2400);
  insert into public.minhas_partidas (user_id, dota_match_id, account_id, player_slot, hero_id, vitoria, inicio, duracao_s)
  values (assinante, partida, 11, 0, 74, true, now() - interval '1 hour', 2400);
  insert into public.subscriptions (user_id, status, tier, provider, is_test, started_at, next_payment_date)
  values (assinante, 'authorized', 'battlepass', 'pix', true, now() - interval '8 days', now() + interval '22 days')
  returning id into assinatura;
  insert into public.subscription_payments (subscription_id, user_id, method, status, amount_cents, paid_amount_cents, period_start, period_end, paid_at, is_test)
  values (assinatura, assinante, 'pix', 'pago', 8990, 8990, now() - interval '8 days', now() + interval '22 days', now() - interval '8 days', true);

  set local role service_role;
  pedido := public.analise_live_pedir(assinante, partida, 'Pode olhar os 10 minutos?', 80::smallint, true);
  primeiro := (pedido->>'id')::uuid;
  if pedido->>'resultado' is distinct from 'ok' or not exists (
    select 1 from public.analise_live_pedidos where id = primeiro and status = 'na_fila' and is_test and heroi_id = 74
  ) then raise exception 'O pedido não apareceu na fila de teste'; end if;
  if public.analise_live_decidir(primeiro, 'recusada', null, 'Replay indisponível.', admin) is distinct from 'ok' then
    raise exception 'Não registrou a recusa';
  end if;

  pedido := public.analise_live_pedir(assinante, partida, 'Pode olhar os 10 minutos?', 80::smallint, true);
  segundo := (pedido->>'id')::uuid;
  if pedido->>'resultado' is distinct from 'ok' or segundo is null or segundo = primeiro then
    raise exception 'A recusa não devolveu o direito ao pedido';
  end if;
  if public.analise_live_decidir(segundo, 'analisada', null, null, admin) is distinct from 'ok' then
    raise exception 'Não marcou a análise como entregue';
  end if;
  select decidido_em into decidiu_em_original from public.analise_live_pedidos where id = segundo;
  if public.analise_live_decidir(segundo, 'analisada', vod, null, admin) is distinct from 'ok' then
    raise exception 'Falhou ao anexar o link';
  end if;
  if not exists (
    select 1 from public.analise_live_pedidos
     where id = segundo and status = 'analisada' and decidido_em = decidiu_em_original and vod_url = vod and decidido_por = admin
  ) then raise exception 'Falhou ao anexar o link sem reabrir a análise'; end if;
  pedido := public.analise_live_pedir(assinante, partida, null, null, true);
  if pedido->>'resultado' is distinct from 'periodo_usado' then raise exception 'Deveria indicar que a janela foi usada'; end if;
  reset role;
  raise notice 'OK: pedido na fila, recusa, novo pedido, entrega, VOD posterior e janela usada.';
end $$;
rollback;
