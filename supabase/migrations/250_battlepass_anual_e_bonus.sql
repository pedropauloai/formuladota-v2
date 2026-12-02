-- 250_battlepass_anual_e_bonus.sql: o plano anual do Battlepass e o bônus de Shards de quem assina (decisões do PPA
-- em 02/12/2026). O anual custa 10 vezes o mensal: Pix de 1 ano ou cartão que renova a cada 12 meses. Quem assina
-- recebe 1.500 Shards a cada período de 30 dias pago (o anual são 12 créditos); o primeiro só cai quando a garantia de
-- 7 dias do primeiro pagamento acaba. Spec: docs/battlepass/spec.md. Teste: scripts/seguranca/battlepass-anual.sql.
-- Compatível com o código no ar: as colunas novas nascem 'mensal', as funções mudadas mantêm a assinatura e as novas
-- só acrescentam.

-- 1. O plano de cada assinatura (a frequência do cartão, ou o do último Pix) e de cada pagamento (o período que cobre).
alter table public.subscriptions add column if not exists plano text not null default 'mensal';
alter table public.subscriptions drop constraint if exists subscriptions_plano_check;
alter table public.subscriptions add constraint subscriptions_plano_check check (plano in ('mensal', 'anual'));

alter table public.subscription_payments add column if not exists plano text not null default 'mensal';
alter table public.subscription_payments drop constraint if exists subscription_payments_plano_check;
alter table public.subscription_payments add constraint subscription_payments_plano_check check (plano in ('mensal', 'anual'));

-- 2. Origem nova do extrato, o bônus do Battlepass. A lista é refeita a partir da que está no banco, para não apagar
--    origem que outra frente tenha acrescentado depois da 224. O banco escreve a lista como ARRAY['a'::text, ...] ou
--    como '{a,b}'::text[]: as palavras em minúsculas depois do ANY são as origens, tirando o tipo (text).
do $$
declare
  v_def text;
  v_origens text[];
begin
  select pg_get_constraintdef(c.oid) into v_def
    from pg_constraint c
   where c.conrelid = 'public.progresso_extrato'::regclass and c.conname = 'progresso_extrato_origem_check';
  if v_def is null then
    raise exception '250: a regra das origens do extrato (progresso_extrato_origem_check) não existe';
  end if;
  select array_agg(m.t[1]) into v_origens
    from regexp_matches(substring(v_def from 'ANY \((.*)\)'), '([a-z_]+)', 'g') as m(t)
   where m.t[1] <> 'text';
  if coalesce(array_length(v_origens, 1), 0) < 5 then
    raise exception '250: não deu para ler as origens do extrato (%)', v_def;
  end if;
  if 'battlepass' = any (v_origens) then
    return;
  end if;
  v_origens := array_append(v_origens, 'battlepass');
  alter table public.progresso_extrato drop constraint progresso_extrato_origem_check;
  execute format('alter table public.progresso_extrato add constraint progresso_extrato_origem_check check (origem = any (%L::text[]))', v_origens);
end;
$$;

-- 3. O que dá XP e Shards, para a tela "Como ganhar Shards" da /planos. Partida, marcos e compra são os números que a
--    220 e a 224 creditam (progresso_da_partida, progresso_marcos_da_party e progresso_da_compra); o teste
--    battlepass-anual.sql roda esses caminhos e falha se um número daqui deixar de bater com o crédito. Os níveis
--    vêm da level_thresholds, a mesma tabela que a conceder_progresso paga.
create or replace function public.progresso_regras()
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'party', jsonb_build_object('xp', 100, 'shards', 200),
    'marcos', jsonb_build_array(
      jsonb_build_object('partidas', 1, 'shards', 200),
      jsonb_build_object('partidas', 10, 'shards', 500)),
    'compra', jsonb_build_object('xp_por_real', 1),
    'niveis', coalesce((
      select jsonb_agg(jsonb_build_object('nivel', t.level, 'xp', t.total_xp, 'shards', t.shards_reward) order by t.level)
        from public.level_thresholds t
       where t.level between 2 and 30), '[]'::jsonb)
  );
$$;

-- 4. Pix confirmado: soma o período do plano do pagamento (30 dias no mensal, 365 no anual) a partir do fim de
--    qualquer período do Battlepass que ainda vale (193), e grava o plano na assinatura. O resto é a 193.
create or replace function public.battlepass_pix_confirmar(
  p_payment_id uuid, p_mp_payment_id text, p_paid_cents integer, p_gateway jsonb
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay public.subscription_payments%rowtype;
  v_sub public.subscriptions%rowtype;
  v_other timestamptz;
  v_start timestamptz;
  v_end timestamptz;
begin
  select * into v_pay from public.subscription_payments
   where id = p_payment_id and method = 'pix' for update;
  if not found or v_pay.status not in ('pendente', 'expirado', 'cancelado') then
    return 'nada';
  end if;
  select * into v_sub from public.subscriptions where id = v_pay.subscription_id for update;
  -- O fim mais distante entre os períodos do Battlepass da pessoa que ainda valem (cartão cancelado incluído).
  select max(s.next_payment_date) into v_other
    from public.subscriptions s
   where s.user_id = v_sub.user_id and s.tier = 'battlepass' and s.is_test = v_sub.is_test
     and s.status in ('authorized', 'cancelled') and s.next_payment_date > now();
  v_start := greatest(now(), coalesce(v_sub.next_payment_date, now()), coalesce(v_other, now()));
  v_end := v_start + case v_pay.plano when 'anual' then interval '365 days' else interval '30 days' end;
  begin
    update public.subscriptions
       set status = 'authorized', started_at = coalesce(started_at, now()), next_payment_date = v_end,
           cancelled_at = null, plano = v_pay.plano, updated_at = now()
     where id = v_sub.id;
  exception when unique_violation then
    update public.subscription_payments
       set status = 'em_revisao', paid_at = now(), paid_amount_cents = p_paid_cents,
           mp_payment_id = p_mp_payment_id, gateway_payload = p_gateway, updated_at = now()
     where id = v_pay.id;
    return 'revisar';
  end;
  update public.subscription_payments
     set status = 'pago', paid_at = now(), paid_amount_cents = p_paid_cents, mp_payment_id = p_mp_payment_id,
         period_start = v_start, period_end = v_end, gateway_payload = p_gateway, updated_at = now()
   where id = v_pay.id;
  return 'pago';
end;
$$;

-- 5. Cobrança do cartão aprovada: o pagamento herda o plano da assinatura. Sem a data do Mercado Pago, o período é o do
--    plano; com ela, nunca menos que 28 dias no mensal ou 365 no anual, para uma data ainda não atualizada no Mercado
--    Pago não encurtar o acesso pago. O resto é a 190.
create or replace function public.battlepass_cartao_cobranca(
  p_subscription_id uuid, p_authorized_payment_id text, p_mp_payment_id text, p_paid_cents integer,
  p_paid_at timestamptz, p_next_payment_date timestamptz, p_gateway jsonb
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.subscriptions%rowtype;
  v_end timestamptz;
  v_periodo interval;
  v_minimo interval;
begin
  if p_authorized_payment_id is null or p_paid_cents is null or p_paid_cents < 1 or p_paid_at is null then
    return false;
  end if;
  select * into v_sub from public.subscriptions
   where id = p_subscription_id and tier = 'battlepass' for update;
  if not found then
    return false;
  end if;
  v_periodo := case v_sub.plano when 'anual' then interval '365 days' else interval '30 days' end;
  v_minimo := case v_sub.plano when 'anual' then interval '365 days' else interval '28 days' end;
  v_end := greatest(coalesce(p_next_payment_date, p_paid_at + v_periodo), p_paid_at + v_minimo);
  insert into public.subscription_payments (
    subscription_id, user_id, method, status, amount_cents, paid_amount_cents, mp_payment_id,
    mp_authorized_payment_id, period_start, period_end, paid_at, gateway_payload, is_test, plano)
  values (
    v_sub.id, v_sub.user_id, 'cartao', 'pago', p_paid_cents, p_paid_cents, p_mp_payment_id,
    p_authorized_payment_id, p_paid_at, v_end, p_paid_at, p_gateway, v_sub.is_test, v_sub.plano)
  on conflict do nothing;
  if not found then
    return false;
  end if;
  update public.subscriptions
     set status = case when status = 'pending' then 'authorized' else status end,
         started_at = coalesce(started_at, p_paid_at),
         next_payment_date = greatest(coalesce(next_payment_date, v_end), v_end),
         updated_at = now()
   where id = v_sub.id;
  return true;
end;
$$;

-- 6. Bônus de Shards: quando vence o crédito p_parcela (1 a 12) de um pagamento. A mesma regra de
--    src/lib/battlepass/bonus.ts: um crédito a cada 30 dias a partir do começo do período; o pagamento coberto pela
--    garantia (pago até 7 dias depois do primeiro pagamento da pessoa) não vence antes de ela acabar.
create or replace function public.battlepass_bonus_vencimento(p_payment_id uuid, p_parcela integer)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p.period_start is null or p_parcela is null or p_parcela < 1
      or p_parcela > (case p.plano when 'anual' then 12 else 1 end) then null
    when f.primeiro is not null and p.paid_at <= f.primeiro + interval '7 days'
      then greatest(p.period_start + (p_parcela - 1) * interval '30 days', f.primeiro + interval '7 days')
    else p.period_start + (p_parcela - 1) * interval '30 days'
  end
    from public.subscription_payments p
   cross join lateral (
     select min(x.paid_at) as primeiro
       from public.subscription_payments x
      where x.user_id = p.user_id and x.is_test = p.is_test and x.paid_at is not null
        and x.status in ('pago', 'reembolso_pedido', 'reembolsado')
   ) f
   where p.id = p_payment_id;
$$;

-- 7. Credita os créditos vencidos de um pagamento pela conceder_progresso (origem battlepass, chave
--    <pagamento>:<parcela>), uma vez cada, sem XP. Só pagamento pago de Battlepass: o reembolsado, o de devolução
--    pedida e o em revisão não creditam. Um minuto depois do vencimento: o pedido de reembolso que começou antes do fim
--    da garantia nunca cruza com o crédito (os dois travam o mesmo pagamento). O valor vem do servidor
--    (BATTLEPASS.bonusShards), a mesma configuração que a tela mostra. Devolve quantos creditou agora.
create or replace function public.battlepass_bonus_creditar(p_payment_id uuid, p_shards integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay public.subscription_payments%rowtype;
  v_total integer;
  v_parcela integer;
  v_vence timestamptz;
  v_res jsonb;
  v_dados integer := 0;
begin
  if p_shards is null or p_shards < 1 or p_shards > 100000 then
    raise exception 'battlepass_bonus_creditar: bônus inválido (%)', p_shards;
  end if;
  select p.* into v_pay
    from public.subscription_payments p
    join public.subscriptions s on s.id = p.subscription_id and s.tier = 'battlepass'
   where p.id = p_payment_id
     for update of p;
  if not found or v_pay.status <> 'pago' or v_pay.period_start is null then
    return 0;
  end if;
  v_total := case v_pay.plano when 'anual' then 12 else 1 end;
  for v_parcela in 1 .. v_total loop
    v_vence := public.battlepass_bonus_vencimento(v_pay.id, v_parcela);
    exit when v_vence is null or v_vence > now() - interval '1 minute';
    v_res := public.conceder_progresso(
      v_pay.user_id, 0, p_shards, 'battlepass', v_pay.id || ':' || v_parcela,
      case when v_total > 1 then 'Plano anual, ' || v_parcela || ' de ' || v_total else 'Plano mensal' end);
    if (v_res->>'concedido')::boolean then
      v_dados := v_dados + 1;
    end if;
  end loop;
  return v_dados;
end;
$$;

-- 8. Rodada do cron do site (tarefa battlepass-bonus): os pagamentos com crédito vencido e ainda fora do extrato, do
--    vencimento mais antigo para o mais novo, até o limite. Idempotente: cada chave existe uma vez só no extrato.
create or replace function public.battlepass_bonus_rodada(p_is_test boolean, p_shards integer, p_limite integer default 20)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_pagamentos integer := 0;
  v_creditos integer := 0;
begin
  for r in
    select p.id
      from public.subscription_payments p
      join public.subscriptions s on s.id = p.subscription_id and s.tier = 'battlepass'
     cross join lateral generate_series(1, case p.plano when 'anual' then 12 else 1 end) as g(parcela)
     where p.is_test = p_is_test and p.status = 'pago' and p.period_start is not null and p.period_start <= now()
       and not exists (
         select 1 from public.progresso_extrato e
          where e.origem = 'battlepass' and e.chave = p.id || ':' || g.parcela)
     group by p.id
    having min(public.battlepass_bonus_vencimento(p.id, g.parcela)) <= now() - interval '1 minute'
     order by min(public.battlepass_bonus_vencimento(p.id, g.parcela))
     limit greatest(1, least(coalesce(p_limite, 20), 100))
  loop
    v_pagamentos := v_pagamentos + 1;
    v_creditos := v_creditos + public.battlepass_bonus_creditar(r.id, p_shards);
  end loop;
  return jsonb_build_object('pagamentos', v_pagamentos, 'creditos', v_creditos);
end;
$$;

-- 9. Só o servidor (service role) chama.
revoke all on function public.progresso_regras() from public, anon, authenticated;
revoke all on function public.battlepass_pix_confirmar(uuid, text, integer, jsonb) from public, anon, authenticated;
revoke all on function public.battlepass_cartao_cobranca(uuid, text, text, integer, timestamptz, timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.battlepass_bonus_vencimento(uuid, integer) from public, anon, authenticated;
revoke all on function public.battlepass_bonus_creditar(uuid, integer) from public, anon, authenticated;
revoke all on function public.battlepass_bonus_rodada(boolean, integer, integer) from public, anon, authenticated;
grant execute on function public.progresso_regras() to service_role;
grant execute on function public.battlepass_pix_confirmar(uuid, text, integer, jsonb) to service_role;
grant execute on function public.battlepass_cartao_cobranca(uuid, text, text, integer, timestamptz, timestamptz, jsonb) to service_role;
grant execute on function public.battlepass_bonus_vencimento(uuid, integer) to service_role;
grant execute on function public.battlepass_bonus_creditar(uuid, integer) to service_role;
grant execute on function public.battlepass_bonus_rodada(boolean, integer, integer) to service_role;
