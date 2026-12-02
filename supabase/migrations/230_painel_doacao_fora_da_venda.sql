-- 230: doação convertida em partidas não é venda. O Pix de fora da loja com origem "doacao" (migration 213),
-- a doação da live que o PPA converte em saldo de partidas, sai da receita, dos pedidos pagos, dos
-- compradores, do caminho visita-pedido-pago e de cada serviço no painel, e aparece à parte (doacoes e
-- doacoes_cents). Na auditoria, a pessoa leva o que doou à parte do que pagou, e cada pedido diz se é doação.
-- Pedido do PPA de 02/12/2026: "não misture donate convertido em compra com compra de verdade". O resto das
-- duas funções é o da 208. Teste: scripts/seguranca/admin-painel.sql (itens V12, A3b e A7).

create or replace function public.admin_painel_vendas(p_desde timestamptz, p_ate timestamptz, p_teste boolean default false)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with todos as (
    select o.id, o.status, o.created_at, o.paid_at, o.quantity, o.product_id, o.user_id, o.buyer_name,
           coalesce(o.paid_amount_cents, o.amount_cents) as valor,
           public.admin_comprador_chave(o.user_id, o.buyer_email) as comprador,
           (o.payment_method = 'pix_fora' and coalesce(o.details->>'origem', '') = 'doacao') as doacao
      from public.store_orders o
     where o.is_test = p_teste
       and not exists (select 1 from public.profiles pf where pf.id = o.user_id and pf.is_admin)
  ),
  pedidos as (select * from todos where not doacao),
  doacoes as (select * from todos where doacao and status = 'pago' and paid_at >= p_desde and paid_at < p_ate),
  janela as (select p_desde - (p_ate - p_desde) as antes),
  pagos as (select * from pedidos where status = 'pago' and paid_at >= p_desde and paid_at < p_ate),
  pagos_antes as (
    select pedidos.* from pedidos, janela where status = 'pago' and paid_at >= janela.antes and paid_at < p_desde
  ),
  primeira as (
    select comprador, min(paid_at) as em from pedidos
     where status in ('pago', 'reembolsado') and paid_at is not null group by comprador
  ),
  visitas as (
    select v.created_at from public.site_visits v, janela
     where v.is_test = p_teste and v.created_at >= janela.antes and v.created_at < p_ate
  ),
  dias as (
    select d::date as dia
      from generate_series((p_desde at time zone 'America/Sao_Paulo')::date,
                           ((p_ate - interval '1 microsecond') at time zone 'America/Sao_Paulo')::date,
                           interval '1 day') d
  ),
  receita_dia as (
    select (paid_at at time zone 'America/Sao_Paulo')::date as dia, sum(valor) as receita, count(*) as pedidos
      from pagos group by 1
  ),
  visitas_dia as (
    select (created_at at time zone 'America/Sao_Paulo')::date as dia, count(*) as visitas
      from visitas where created_at >= p_desde group by 1
  ),
  produtos as (
    select p.id, p.slug, p.title, p.display_order from public.store_products p
     where (p.active and not p.is_test) or exists (select 1 from pagos where pagos.product_id = p.id)
  )
  select jsonb_build_object(
    'receita_cents', coalesce((select sum(valor) from pagos), 0),
    'pedidos_pagos', (select count(*) from pagos),
    'compradores', (select count(distinct comprador) from pagos),
    'compradores_novos', (select count(distinct pg.comprador) from pagos pg join primeira pr using (comprador) where pr.em >= p_desde),
    'reembolsados', (select count(*) from pedidos where status = 'reembolsado' and paid_at >= p_desde and paid_at < p_ate),
    'reembolsado_cents', coalesce((select sum(valor) from pedidos where status = 'reembolsado' and paid_at >= p_desde and paid_at < p_ate), 0),
    'doacoes', (select count(*) from doacoes),
    'doacoes_cents', coalesce((select sum(valor) from doacoes), 0),
    'anterior', jsonb_build_object(
      'receita_cents', coalesce((select sum(valor) from pagos_antes), 0),
      'pedidos_pagos', (select count(*) from pagos_antes),
      'compradores', (select count(distinct comprador) from pagos_antes),
      'visitas', (select count(*) from visitas where created_at < p_desde)
    ),
    'funil', (
      select jsonb_build_object(
        'visitas', (select count(*) from visitas where created_at >= p_desde),
        'pedidos', count(*),
        'pagos', count(*) filter (where status in ('pago', 'reembolsado')),
        'expirados', count(*) filter (where status = 'expirado'),
        'expirado_cents', coalesce(sum(valor) filter (where status = 'expirado'), 0),
        'pendentes', count(*) filter (where status = 'pendente'),
        'cancelados', count(*) filter (where status = 'cancelado')
      )
      from pedidos where created_at >= p_desde and created_at < p_ate
    ),
    'por_dia', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'dia', d.dia, 'receita_cents', coalesce(r.receita, 0), 'pedidos', coalesce(r.pedidos, 0), 'visitas', coalesce(v.visitas, 0)
             ) order by d.dia), '[]'::jsonb)
        from dias d left join receita_dia r on r.dia = d.dia left join visitas_dia v on v.dia = d.dia
    ),
    'por_servico', (
      select coalesce(jsonb_agg(s order by s.receita_cents desc, s.ordem), '[]'::jsonb)
        from (
          select pr.slug, pr.title as titulo, pr.display_order as ordem, count(pg.id) as pedidos,
                 coalesce(sum(pg.quantity), 0) as unidades, coalesce(sum(pg.valor), 0) as receita_cents
            from produtos pr left join pagos pg on pg.product_id = pr.id
           group by pr.id, pr.slug, pr.title, pr.display_order
        ) s
    ),
    'top_compradores', (
      select coalesce(jsonb_agg(t order by t.receita_cents desc, t.ultima desc), '[]'::jsonb)
        from (
          select comprador as chave, (array_agg(user_id order by paid_at desc))[1] as user_id,
                 (array_agg(buyer_name order by paid_at desc))[1] as nome,
                 sum(valor) as receita_cents, count(*) as pedidos, max(paid_at) as ultima
            from pagos group by comprador
           order by sum(valor) desc, max(paid_at) desc
           limit 5
        ) t
    )
  );
$$;

create or replace function public.admin_compradores(p_teste boolean default false)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with pedidos as (
    select o.id, o.created_at, o.paid_at, o.product_title, o.variant_label, o.quantity, o.payment_method,
           o.status, o.mp_payment_id, o.notified_at, o.fulfilled_at, o.utm_source, o.referrer_host,
           o.buyer_name, o.buyer_email, o.buyer_whatsapp, o.user_id, p.live_seat,
           coalesce(o.paid_amount_cents, o.amount_cents) as valor,
           -- Partidas que a compra creditou na fila (a vaga do dia antiga virou 2); sem reserva, a quantidade.
           coalesce((select sum(b.seats) from public.store_bookings b where b.order_id = o.id and b.source = 'pedido'), o.quantity) as partidas,
           public.admin_comprador_chave(o.user_id, o.buyer_email) as chave,
           (o.payment_method = 'pix_fora' and coalesce(o.details->>'origem', '') = 'doacao') as doacao
      from public.store_orders o join public.store_products p on p.id = o.product_id
     where o.is_test = p_teste
  ),
  reservas as (
    select b.user_id, sum(greatest(b.seats - b.matches_played, 0)) filter (where b.queue_state not in ('concluido', 'removido')) as saldo
      from public.store_bookings b
     where b.is_test = p_teste and b.kind = 'live' and b.user_id is not null and b.queue_state is not null
     group by b.user_id
  ),
  jogou as (
    select pp.user_id, count(*) as partidas, max(pp.played_at) as ultima
      from public.party_participacoes pp
     where pp.is_test = p_teste and pp.kind = 'jogou' and pp.booking_id is not null
     group by pp.user_id
  ),
  pessoas as (
    select chave from pedidos
    union
    select user_id::text from reservas
  )
  select coalesce(jsonb_agg(c order by c.ultima_atividade desc nulls last, c.chave), '[]'::jsonb)
    from (
      select pe.chave,
             case when pe.chave like 'email:%' then null else pe.chave end as user_id,
             coalesce((select pf.is_admin from public.profiles pf where pf.id::text = pe.chave), false) as admin,
             ult.buyer_name as nome, ult.buyer_email as email, ult.buyer_whatsapp as whatsapp,
             coalesce(agg.pago_cents, 0) as pago_cents,
             coalesce(agg.doado_cents, 0) as doado_cents,
             coalesce(agg.reembolsado_cents, 0) as reembolsado_cents,
             coalesce(agg.pedidos_pagos, 0) as pedidos_pagos,
             coalesce(agg.doacoes, 0) as doacoes,
             coalesce(agg.pedidos, 0) as pedidos,
             agg.primeira_compra, agg.ultima_compra,
             coalesce(agg.partidas_compradas, 0) as partidas_compradas,
             coalesce(agg.partidas_doacao, 0) as partidas_doacao,
             coalesce(j.partidas, 0) as partidas_jogadas, j.ultima as ultima_partida,
             coalesce(r.saldo, 0) as saldo,
             greatest(agg.ultimo_pedido, j.ultima) as ultima_atividade,
             coalesce(agg.lista, '[]'::jsonb) as lista
        from pessoas pe
        left join lateral (
          select sum(pd.valor) filter (where pd.status = 'pago' and not pd.doacao) as pago_cents,
                 sum(pd.valor) filter (where pd.status = 'pago' and pd.doacao) as doado_cents,
                 sum(pd.valor) filter (where pd.status = 'reembolsado') as reembolsado_cents,
                 count(*) filter (where pd.status = 'pago' and not pd.doacao) as pedidos_pagos,
                 count(*) filter (where pd.status = 'pago' and pd.doacao) as doacoes,
                 count(*) as pedidos,
                 min(pd.paid_at) filter (where pd.status in ('pago', 'reembolsado') and not pd.doacao) as primeira_compra,
                 max(pd.paid_at) filter (where pd.status in ('pago', 'reembolsado') and not pd.doacao) as ultima_compra,
                 max(pd.created_at) as ultimo_pedido,
                 sum(pd.partidas) filter (where pd.status = 'pago' and pd.live_seat = 'party' and not pd.doacao) as partidas_compradas,
                 sum(pd.partidas) filter (where pd.status = 'pago' and pd.live_seat = 'party' and pd.doacao) as partidas_doacao,
                 jsonb_agg(jsonb_build_object(
                   'id', pd.id, 'criado_em', pd.created_at, 'pago_em', pd.paid_at, 'produto', pd.product_title,
                   'opcao', pd.variant_label, 'quantidade', pd.quantity, 'valor_cents', pd.valor,
                   'metodo', pd.payment_method, 'status', pd.status, 'mp_id', pd.mp_payment_id,
                   'avisado', pd.notified_at is not null, 'entregue_em', pd.fulfilled_at,
                   'utm_source', pd.utm_source, 'referrer_host', pd.referrer_host, 'doacao', pd.doacao
                 ) order by pd.created_at desc) as lista
            from pedidos pd where pd.chave = pe.chave
        ) agg on true
        left join lateral (
          select pd.buyer_name, pd.buyer_email, pd.buyer_whatsapp from pedidos pd
           where pd.chave = pe.chave order by pd.created_at desc limit 1
        ) ult on true
        left join jogou j on j.user_id::text = pe.chave
        left join reservas r on r.user_id::text = pe.chave
    ) c;
$$;

revoke all on function public.admin_painel_vendas(timestamptz, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.admin_compradores(boolean) from public, anon, authenticated;
grant execute on function public.admin_painel_vendas(timestamptz, timestamptz, boolean) to service_role;
grant execute on function public.admin_compradores(boolean) to service_role;
