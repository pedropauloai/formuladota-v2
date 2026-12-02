-- 310_garantia_por_assinatura.sql: a garantia de 7 dias do Battlepass vale a cada assinatura nova, e não uma vez por
-- pessoa (pedido do PPA em 02/12/2026: o mínimo da lei do consumidor, o art. 49 do CDC, a cada contratação). Assinatura
-- nova (a contratação) é o pagamento feito quando a pessoa não tinha o Battlepass pago valendo: a primeira vez, ou a
-- volta depois de vencer, de cancelar ou do reembolso pela garantia. A renovação do cartão e o Pix pago com o
-- Battlepass valendo continuam a mesma assinatura e não abrem garantia nova. Contra o abuso, o bônus de Shards e a
-- análise na live começam no 8º dia de cada assinatura nova, quando a garantia acaba. A mesma regra de
-- src/lib/battlepass/contract.ts. Spec: docs/battlepass/spec.md ("Garantia a cada assinatura nova"). Testes:
-- scripts/seguranca/battlepass.sql, battlepass-anual.sql e analise-na-live.sql.
-- Compatível com o código no ar: nenhuma tabela muda, as funções trocadas mantêm a assinatura e o retorno, e a nova só
-- acrescenta. O código no ar só pede o reembolso a quem a regra antiga (o primeiro pagamento da vida) dava a garantia,
-- e nesse caso as duas regras dão o mesmo; o resultado novo do pedido da análise ('carencia') chega a ele como
-- inválido, e a análise na live está desligada em produção (chave minhas_partidas).

-- 1. O pagamento que começou a contratação que vale em p_agora: a última que começou até ali. Contam os pagamentos que
--    viraram dinheiro (o pago e o devolvido), na ordem da hora do pagamento e, no empate, do id. Um pagamento continua
--    a contratação de outro, pago antes dele, quando foi pago com o período do outro valendo (até o fim do período, ou
--    até a hora do pedido de reembolso pela garantia, que encerra o acesso) ou quando é a cobrança seguinte da mesma
--    assinatura no cartão (a nova tentativa do Mercado Pago pode cair depois do fim do período). Sem pagamento (o
--    Battlepass criado à mão), nenhuma linha.
create or replace function public.battlepass_contratacao(p_user_id uuid, p_is_test boolean, p_agora timestamptz default now())
returns table (id uuid, paid_at timestamptz, status text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.paid_at, p.status
    from public.subscription_payments p
   where p.user_id = p_user_id and p.is_test = p_is_test and p.paid_at is not null and p.paid_at <= p_agora
     and p.status in ('pago', 'reembolso_pedido', 'reembolsado')
     and not exists (
       select 1
         from public.subscription_payments q
        where q.user_id = p.user_id and q.is_test = p.is_test and q.paid_at is not null
          and q.status in ('pago', 'reembolso_pedido', 'reembolsado')
          and (q.paid_at, q.id) < (p.paid_at, p.id)
          and (p.paid_at < least(coalesce(q.period_end, q.paid_at), coalesce(q.refund_requested_at, 'infinity'))
               or (p.method = 'cartao' and q.method = 'cartao' and q.subscription_id = p.subscription_id)))
   order by p.paid_at desc, p.id desc
   limit 1;
$$;

-- 2. Garantia de 7 dias, a cada assinatura nova: até 7 dias depois do pagamento que começou a contratação atual, devolve
--    tudo o que foi pago nesse prazo, encerra o acesso na hora e para a renovação. Sem garantia (devolve null) quando a
--    contratação atual já teve o reembolso pedido ou os 7 dias passaram. Trava os pagamentos da pessoa: dois pedidos ao
--    mesmo tempo não passam juntos, e o crédito do bônus (que trava o pagamento) nunca cruza com o pedido. A mesma regra
--    de refundablePayments (src/lib/battlepass/state.ts).
create or replace function public.battlepass_pedir_reembolso(p_user_id uuid, p_is_test boolean)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inicio record;
  v_total integer;
begin
  perform 1 from public.subscription_payments
   where user_id = p_user_id and is_test = p_is_test
     for update;
  select c.id, c.paid_at, c.status into v_inicio
    from public.battlepass_contratacao(p_user_id, p_is_test, now()) c;
  if v_inicio.id is null or v_inicio.status <> 'pago' or now() > v_inicio.paid_at + interval '7 days' then
    return null;
  end if;
  with marcados as (
    update public.subscription_payments
       set status = 'reembolso_pedido', refund_requested_at = now(), updated_at = now()
     where user_id = p_user_id and is_test = p_is_test and status = 'pago'
       and paid_at >= v_inicio.paid_at and paid_at <= v_inicio.paid_at + interval '7 days'
    returning coalesce(paid_amount_cents, amount_cents) as valor
  )
  select coalesce(sum(valor), 0)::integer into v_total from marcados;
  update public.subscription_payments set status = 'cancelado', updated_at = now()
   where user_id = p_user_id and is_test = p_is_test and status = 'pendente';
  update public.subscriptions
     set status = 'cancelled', cancelled_at = now(), next_payment_date = now(), updated_at = now()
   where user_id = p_user_id and is_test = p_is_test and tier = 'battlepass'
     and status in ('pending', 'authorized', 'paused', 'cancelled')
     and (next_payment_date is null or next_payment_date > now());
  return v_total;
end;
$$;

-- 3. Bônus de Shards: quando vence o crédito p_parcela (1 a 12) de um pagamento. Um crédito a cada 30 dias a partir do
--    começo do período; o pagamento coberto pela garantia da contratação dele (pago até 7 dias depois do pagamento que
--    a começou) não vence antes de ela acabar, no 8º dia. A mesma regra de bonusSchedule (src/lib/battlepass/bonus.ts).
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
    when c.paid_at is not null and p.paid_at <= c.paid_at + interval '7 days'
      then greatest(p.period_start + (p_parcela - 1) * interval '30 days', c.paid_at + interval '7 days')
    else p.period_start + (p_parcela - 1) * interval '30 days'
  end
    from public.subscription_payments p
    left join lateral public.battlepass_contratacao(p.user_id, p.is_test, p.paid_at) c on true
   where p.id = p_payment_id;
$$;

-- 4. O pedido da análise na live (a 280 com a carência). A pessoa vem da sessão (o servidor passa o id de quem está
--    logado); o banco confere o Battlepass ativo, a carência da assinatura nova (o pedido abre no 8º dia, quando a
--    garantia acaba, e a recusa diz quando: libera_em), que a partida é dela (ranked importada em minhas_partidas ou
--    lobby do site em match_players), o pedido na fila e a janela já usada, nessa ordem, a mesma de situacaoDoPedido
--    (src/lib/analise/live.ts). Uma trava por pessoa: dois toques ao mesmo tempo não passam juntos pelas conferências;
--    os índices únicos seguram de qualquer jeito. Devolve {resultado, id, janela_fim} ou {resultado, libera_em}.
create or replace function public.analise_live_pedir(
  p_user_id uuid, p_dota_match_id bigint, p_nota text, p_rank_tier smallint, p_is_test boolean
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nota text := nullif(btrim(regexp_replace(coalesce(p_nota, ''), '\s+', ' ', 'g')), '');
  v_libera timestamptz;
  v_fonte text;
  v_heroi integer;
  v_vitoria boolean;
  v_janela record;
  v_id uuid;
  v_indice text;
begin
  if p_user_id is null or p_dota_match_id is null or p_dota_match_id <= 0 or p_is_test is null
     or char_length(coalesce(v_nota, '')) > 140 then
    return jsonb_build_object('resultado', 'invalido');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('analise_live:' || p_user_id::text, 0));
  if not public.battlepass_ativo(p_user_id, p_is_test) then
    return jsonb_build_object('resultado', 'sem_battlepass');
  end if;
  select c.paid_at + interval '7 days' into v_libera
    from public.battlepass_contratacao(p_user_id, p_is_test, now()) c;
  if v_libera is not null and now() <= v_libera then
    return jsonb_build_object('resultado', 'carencia', 'libera_em', v_libera);
  end if;
  select m.hero_id, m.vitoria into v_heroi, v_vitoria
    from public.minhas_partidas m
   where m.user_id = p_user_id and m.dota_match_id = p_dota_match_id;
  if found then
    v_fonte := 'ranked';
  else
    select mp.hero_id, mp.is_winner into v_heroi, v_vitoria
      from public.match_players mp
      join public.match_details md on md.match_id = mp.match_id
     where mp.user_id = p_user_id and md.dota_match_id = p_dota_match_id::text
     limit 1;
    if found then
      v_fonte := 'liga';
    end if;
  end if;
  if v_fonte is null then
    return jsonb_build_object('resultado', 'partida_alheia');
  end if;
  if exists (select 1 from public.analise_live_pedidos
              where user_id = p_user_id and is_test = p_is_test and status = 'na_fila') then
    return jsonb_build_object('resultado', 'pedido_aberto');
  end if;
  select * into v_janela from public.analise_live_janela(p_user_id, p_is_test, now());
  if v_janela.inicio is null then
    return jsonb_build_object('resultado', 'sem_battlepass');
  end if;
  if exists (select 1 from public.analise_live_pedidos
              where user_id = p_user_id and is_test = p_is_test and status = 'analisada'
                and periodo_inicio = v_janela.inicio) then
    return jsonb_build_object('resultado', 'periodo_usado', 'janela_fim', v_janela.fim);
  end if;
  begin
    insert into public.analise_live_pedidos (
      user_id, dota_match_id, fonte, heroi_id, vitoria, rank_tier, nota, periodo_inicio, periodo_fim, is_test)
    values (
      p_user_id, p_dota_match_id, v_fonte, v_heroi, v_vitoria,
      case when p_rank_tier between 10 and 89 then p_rank_tier end,
      v_nota, v_janela.inicio, v_janela.fim, p_is_test)
    returning id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_indice = constraint_name;
    return jsonb_build_object('resultado', case when v_indice = 'analise_live_um_aberto' then 'pedido_aberto' else 'periodo_usado' end);
  end;
  return jsonb_build_object('resultado', 'ok', 'id', v_id, 'janela_fim', v_janela.fim);
end;
$$;

-- 5. Só o servidor (service role) chama.
revoke all on function public.battlepass_contratacao(uuid, boolean, timestamptz) from public, anon, authenticated;
revoke all on function public.battlepass_pedir_reembolso(uuid, boolean) from public, anon, authenticated;
revoke all on function public.battlepass_bonus_vencimento(uuid, integer) from public, anon, authenticated;
revoke all on function public.analise_live_pedir(uuid, bigint, text, smallint, boolean) from public, anon, authenticated;
grant execute on function public.battlepass_contratacao(uuid, boolean, timestamptz) to service_role;
grant execute on function public.battlepass_pedir_reembolso(uuid, boolean) to service_role;
grant execute on function public.battlepass_bonus_vencimento(uuid, integer) to service_role;
grant execute on function public.analise_live_pedir(uuid, bigint, text, smallint, boolean) to service_role;
