-- 224_loja_de_shards.sql: a loja de Shards (sprint 2a da progressão, spec docs/loja/shards.md).
-- Decisões do PPA ("Aprovo, pode seguir"): R$ 1 = 100 Shards; pacotes R$ 10 = 1.000, R$ 25 = 2.750 e R$ 50 = 6.000;
-- 1 partida na party = 1.500 Shards; cosméticos de 1.000 a 5.000 pela raridade; Shards não vencem nem se transferem;
-- lugar na fila nunca se vende; arrependimento em 7 dias só do pacote não usado.
-- Tudo passa pela conceder_progresso (218): o pacote pago credita, a troca e a devolução debitam, uma vez por
-- (origem, chave), e o extrato continua somando o saldo. A venda nasce desligada (chave loja_shards).
-- Teste: scripts/seguranca/shards.sql (e progressao.sql, fila-da-party.sql e funcoes-abertas.sql sem mudança).

-- 1. Catálogo: o pacote é uma opção da loja com os Shards que ela dá, e o pedido guarda os Shards vendidos.
alter table public.store_product_variants add column if not exists shards integer;
alter table public.store_product_variants drop constraint if exists store_product_variants_shards_check;
alter table public.store_product_variants add constraint store_product_variants_shards_check
  check (shards is null or shards between 100 and 100000);

alter table public.store_orders add column if not exists shards integer;
alter table public.store_orders drop constraint if exists store_orders_shards_check;
alter table public.store_orders add constraint store_orders_shards_check
  check (shards is null or shards between 100 and 100000);

-- Inativo de propósito: a vitrine /loja só mostra produto ativo. Quem liga a venda é a chave loja_shards, e o
-- servidor lê os pacotes com a chave de serviço.
insert into public.store_products (slug, kind, title, summary, requires_login, active, display_order, mode, price_unit, max_quantity, booking_mode)
values ('shards', 'digital', 'Shards', 'Pacotes de Shards do FORMULADOTA', true, false, 900, 'digital', '', 1, 'nenhum')
on conflict (slug) do nothing;

insert into public.store_product_variants (product_id, slug, label, price_cents, shards, active, display_order)
select p.id, v.slug, v.label, v.price_cents, v.shards, true, v.ordem
  from public.store_products p
 cross join (values
   ('pacote-1000', '1.000 Shards', 1000, 1000, 1),
   ('pacote-2750', '2.750 Shards', 2500, 2750, 2),
   ('pacote-6000', '6.000 Shards', 5000, 6000, 3)
 ) as v(slug, label, price_cents, shards, ordem)
 where p.slug = 'shards'
on conflict (product_id, slug) do nothing;

-- 2. A partida trocada por Shards vira reserva da fila sem pedido, como a cortesia.
alter table public.store_bookings drop constraint if exists store_bookings_source_check;
alter table public.store_bookings add constraint store_bookings_source_check
  check (source in ('pedido', 'battlepass', 'cortesia', 'shards'));
alter table public.store_bookings drop constraint if exists store_bookings_dono_check;
alter table public.store_bookings add constraint store_bookings_dono_check
  check ((source = 'pedido' and order_id is not null)
      or (source in ('battlepass', 'cortesia', 'shards') and order_id is null and user_id is not null));

-- 3. Origens novas do extrato: o pacote pago, a troca, a devolução e a devolução que não se completou.
alter table public.progresso_extrato drop constraint if exists progresso_extrato_origem_check;
alter table public.progresso_extrato add constraint progresso_extrato_origem_check check (origem in (
  'saldo_anterior', 'nivel', 'nivel_estorno', 'party', 'compra', 'reembolso', 'marco', 'quiz', 'legado',
  'pacote', 'pacote_devolvido', 'pacote_restituido', 'troca'
));

-- 4. A porta única aceita débito de Shards só na troca e na devolução, e nunca deixa o saldo abaixo de zero.
--    O resto é a 218 sem mudança.
create or replace function public.conceder_progresso(
  p_user_id uuid,
  p_xp integer,
  p_shards integer,
  p_origem text,
  p_chave text,
  p_descricao text,
  p_quando timestamptz default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quando timestamptz := coalesce(p_quando, now());
  v_xp_delta integer := coalesce(p_xp, 0);
  v_shards integer := coalesce(p_shards, 0);
  v_id bigint;
  v_nivel_antes integer;
  v_xp_antes integer;
  v_saldo_antes integer;
  v_xp integer;
  v_nivel integer;
  v_nivel_shards integer := 0;
  v_l integer;
  v_estado integer;
  v_ultimo integer;
  v_premio integer;
  v_seq integer;
  v_base integer;
begin
  if p_user_id is null or nullif(btrim(p_chave), '') is null or nullif(btrim(p_descricao), '') is null then
    raise exception 'conceder_progresso: faltam a pessoa, a chave ou a descrição';
  end if;
  if p_origem in ('saldo_anterior', 'nivel', 'nivel_estorno') then
    raise exception 'conceder_progresso: a origem % é escrita só pelo próprio extrato', p_origem;
  end if;
  if v_shards < 0 and p_origem not in ('troca', 'pacote_devolvido') then
    raise exception 'conceder_progresso: débito de Shards não entra por aqui';
  end if;
  if v_shards < 0 and v_xp_delta <> 0 then
    raise exception 'conceder_progresso: débito de Shards não mexe no XP';
  end if;
  if v_xp_delta = 0 and v_shards = 0 then
    raise exception 'conceder_progresso: nada a conceder';
  end if;

  -- A linha da pessoa fica travada até o fim: duas concessões ao mesmo tempo não pagam o mesmo nível nem gastam
  -- o mesmo Shard.
  insert into public.user_levels (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select current_level, total_xp_earned, current_shards into v_nivel_antes, v_xp_antes, v_saldo_antes
    from public.user_levels where user_id = p_user_id
     for update;

  insert into public.progresso_extrato (user_id, xp, shards, origem, chave, descricao, criado_em)
  values (p_user_id, v_xp_delta, v_shards, p_origem, p_chave, left(p_descricao, 200), v_quando)
  on conflict (origem, chave) do nothing
  returning id into v_id;
  if v_id is null then
    return jsonb_build_object('concedido', false, 'nivel', v_nivel_antes, 'nivel_antes', v_nivel_antes, 'subiu', false,
      'shards', v_saldo_antes);
  end if;
  if v_shards < 0 and v_saldo_antes + v_shards < 0 then
    raise exception 'shards_insuficientes: o saldo é % e o débito, %', v_saldo_antes, -v_shards;
  end if;

  -- Nunca abaixo de zero (o reembolso só tira o XP que a compra deu).
  v_xp := greatest(0, v_xp_antes + v_xp_delta);
  v_nivel := public.progresso_nivel_do_xp(v_xp);

  if v_nivel > v_nivel_antes then
    for v_l in v_nivel_antes + 1 .. v_nivel loop
      select count(*) filter (where e.origem = 'nivel') - count(*) filter (where e.origem = 'nivel_estorno')
        into v_estado
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l;
      continue when v_estado > 0;
      v_premio := case when p_origem = 'quiz' then 0
                       else coalesce((select t.shards_reward from public.level_thresholds t where t.level = v_l), 0) end;
      select count(*) + 1 into v_seq
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l and e.origem = 'nivel';
      insert into public.progresso_extrato (user_id, shards, origem, chave, descricao, nivel, criado_em)
      values (p_user_id, v_premio, 'nivel', p_user_id || ':' || v_l || ':' || v_seq, 'Nível ' || v_l, v_l, v_quando);
      v_nivel_shards := v_nivel_shards + v_premio;
    end loop;
  elsif v_nivel < v_nivel_antes then
    for v_l in v_nivel + 1 .. v_nivel_antes loop
      select count(*) filter (where e.origem = 'nivel') - count(*) filter (where e.origem = 'nivel_estorno')
        into v_estado
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l;
      continue when v_estado <= 0;
      select e.shards into v_ultimo
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l and e.origem = 'nivel'
       order by e.id desc
       limit 1;
      continue when coalesce(v_ultimo, 0) <= 0;
      select count(*) + 1 into v_seq
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l and e.origem = 'nivel_estorno';
      insert into public.progresso_extrato (user_id, shards, origem, chave, descricao, nivel, criado_em)
      values (p_user_id, -v_ultimo, 'nivel_estorno', p_user_id || ':' || v_l || ':' || v_seq, 'Nível ' || v_l, v_l, v_quando);
      v_nivel_shards := v_nivel_shards - v_ultimo;
    end loop;
  end if;

  -- current_xp segue a conta antiga da award_xp (o site lê o total).
  select t.total_xp - t.xp_required into v_base from public.level_thresholds t where t.level = v_nivel;
  update public.user_levels set
    current_level = v_nivel,
    current_xp = v_xp - coalesce(v_base, 0),
    total_xp_earned = v_xp,
    current_shards = current_shards + v_shards + v_nivel_shards,
    total_shards_earned = total_shards_earned + greatest(v_shards, 0) + v_nivel_shards,
    updated_at = now()
  where user_id = p_user_id;

  return jsonb_build_object(
    'concedido', true,
    'nivel', v_nivel,
    'nivel_antes', v_nivel_antes,
    'subiu', v_nivel > v_nivel_antes,
    'xp_total', v_xp,
    'shards', (select ul.current_shards from public.user_levels ul where ul.user_id = p_user_id)
  );
end;
$$;

revoke all on function public.conceder_progresso(uuid, integer, integer, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.conceder_progresso(uuid, integer, integer, text, text, text, timestamptz) to service_role;

-- 5. Número no formato da tela ("1.000"), para a descrição das linhas do extrato.
create or replace function public.shards_numero(p_valor integer)
returns text
language sql
immutable
set search_path = public
as $$
  select replace(to_char(p_valor, 'FM999,999,999'), ',', '.');
$$;

revoke all on function public.shards_numero(integer) from public, anon, authenticated;
grant execute on function public.shards_numero(integer) to service_role;

-- 6. O menor saldo de Shards de uma pessoa da linha p_desde_id em diante (inclusive), somando o extrato na ordem
--    em que as linhas entraram. É a régua do arrependimento: o pacote está intacto se o saldo nunca ficou abaixo
--    dele depois que ele entrou.
create or replace function public.shards_menor_saldo_desde(p_user_id uuid, p_desde_id bigint)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select min(s.saldo)::integer
    from (select e.id, sum(e.shards) over (order by e.id) as saldo
            from public.progresso_extrato e
           where e.user_id = p_user_id) s
   where s.id >= p_desde_id;
$$;

revoke all on function public.shards_menor_saldo_desde(uuid, bigint) from public, anon, authenticated;
grant execute on function public.shards_menor_saldo_desde(uuid, bigint) to service_role;

-- 7. Preço do cosmético pela raridade, só nos itens de mérito (os grátis todo mundo tem; os de plano são exclusivos).
--    A mesma tabela de src/lib/loja/shards/trocas.ts.
create or replace function public.shards_preco_do_cosmetico(p_raridade text, p_requisito jsonb)
returns integer
language sql
immutable
set search_path = public
as $$
  select case when coalesce(p_requisito->>'kind', 'free') <> 'merito' then null
              else case p_raridade
                     when 'comum' then 1000
                     when 'raro' then 2000
                     when 'epico' then 3000
                     when 'lendario' then 4000
                     when 'imortal' then 5000
                   end
         end;
$$;

revoke all on function public.shards_preco_do_cosmetico(text, jsonb) from public, anon, authenticated;
grant execute on function public.shards_preco_do_cosmetico(text, jsonb) to service_role;

-- 8. O nível já dá o cosmético? A mesma régua da equip_cosmetic (nível mínimo e faixa antiga pelo nível).
create or replace function public.shards_cumpre_merito(p_requisito jsonb, p_nivel integer)
returns boolean
language sql
immutable
set search_path = public
as $$
  select case coalesce(p_requisito->>'kind', 'free')
           when 'free' then true
           when 'merito' then
             coalesce(p_nivel, 1) >= coalesce(nullif(p_requisito->>'minLevel', '')::int, 1)
             and (p_requisito->>'tier' is null
                  or public.fd_tier_rank(public.fd_tier_for_level(coalesce(p_nivel, 1))) >= public.fd_tier_rank(p_requisito->>'tier'))
           else false
         end;
$$;

revoke all on function public.shards_cumpre_merito(jsonb, integer) from public, anon, authenticated;
grant execute on function public.shards_cumpre_merito(jsonb, integer) to service_role;

-- 9. Devolução ativa de um pacote: tentativas que tiraram os Shards menos as que devolveram. Chave "<pedido>:<n>".
create or replace function public.shards_devolucao_do_pacote(p_order_id uuid, out ativas integer, out tentativas integer)
language sql
stable
security definer
set search_path = public
as $$
  select (count(*) filter (where e.origem = 'pacote_devolvido') - count(*) filter (where e.origem = 'pacote_restituido'))::integer,
         (count(*) filter (where e.origem = 'pacote_devolvido'))::integer
    from public.progresso_extrato e
   where e.origem in ('pacote_devolvido', 'pacote_restituido')
     and e.chave like p_order_id::text || ':%';
$$;

revoke all on function public.shards_devolucao_do_pacote(uuid) from public, anon, authenticated;
grant execute on function public.shards_devolucao_do_pacote(uuid) to service_role;

-- 10. Estorno feito fora do site (painel do Mercado Pago, contestação no cartão): tira os Shards do pacote que
--     ainda estão no saldo, nunca abaixo de zero. Se a devolução pelo site já tirou, não faz nada.
create or replace function public.shards_estornar_pacote(p_order_id uuid, p_user_id uuid, p_shards integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ativas integer;
  v_tentativas integer;
  v_saldo integer;
  v_debito integer;
begin
  select d.ativas, d.tentativas into v_ativas, v_tentativas from public.shards_devolucao_do_pacote(p_order_id) d;
  if v_ativas > 0 then
    return 0;
  end if;
  if not exists (select 1 from public.progresso_extrato e where e.origem = 'pacote' and e.chave = p_order_id::text) then
    return 0;
  end if;
  insert into public.user_levels (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select current_shards into v_saldo from public.user_levels where user_id = p_user_id for update;
  v_debito := least(p_shards, greatest(v_saldo, 0));
  if v_debito <= 0 then
    return 0;
  end if;
  perform public.conceder_progresso(p_user_id, 0, -v_debito, 'pacote_devolvido', p_order_id::text || ':' || (v_tentativas + 1),
    'Estorno do pagamento: pacote de ' || public.shards_numero(p_shards) || ' Shards');
  return v_debito;
end;
$$;

revoke all on function public.shards_estornar_pacote(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.shards_estornar_pacote(uuid, uuid, integer) to service_role;

-- 11. O gatilho do pacote: pago credita (uma vez por pedido, origem "pacote"); reembolsado tira o que estiver no
--     saldo (estornar acima). Qualquer via que confirma o pagamento (webhook, conciliação, cartão, cron) passa
--     aqui. Falha no crédito desfaz a confirmação do pedido, e o Mercado Pago reenvia: dinheiro recebido nunca
--     fica sem Shards.
create or replace function public.progresso_do_pacote()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.shards is null or new.user_id is null then
    return new;
  end if;
  if new.status = 'pago' and (tg_op = 'INSERT' or old.status is distinct from 'pago') then
    perform public.conceder_progresso(new.user_id, 0, new.shards, 'pacote', new.id::text,
      'Pacote de ' || public.shards_numero(new.shards) || ' Shards', coalesce(new.paid_at, now()));
  elsif tg_op = 'UPDATE' and new.status = 'reembolsado' and old.status is distinct from 'reembolsado' then
    perform public.shards_estornar_pacote(new.id, new.user_id, new.shards);
  end if;
  return new;
end;
$$;

revoke all on function public.progresso_do_pacote() from public, anon, authenticated;
grant execute on function public.progresso_do_pacote() to service_role;

drop trigger if exists trg_progresso_do_pacote on public.store_orders;
create trigger trg_progresso_do_pacote
  after insert or update of status on public.store_orders
  for each row execute function public.progresso_do_pacote();

-- 12. Pacote de Shards não dá XP (XP mede o quanto a pessoa joga, e comprar moeda não é jogar). O resto da 220
--     sem mudança.
create or replace function public.progresso_da_compra()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes text;
  v_compra record;
begin
  if new.is_test or new.shards is not null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    v_antes := old.status;
  end if;
  begin
    if new.status = 'pago' and v_antes is distinct from 'pago' then
      if new.user_id is not null
         and floor(new.amount_cents / 100.0) >= 1
         and not exists (select 1 from public.profiles p where p.id = new.user_id and p.is_admin) then
        perform public.conceder_progresso(new.user_id, floor(new.amount_cents / 100.0)::integer, 0, 'compra', new.id::text,
          'Compra: ' || new.product_title, coalesce(new.paid_at, now()));
      end if;
    elsif new.status = 'reembolsado' and v_antes is not null and v_antes <> 'reembolsado' then
      select e.user_id, e.xp into v_compra
        from public.progresso_extrato e
       where e.origem = 'compra' and e.chave = new.id::text;
      if found and v_compra.xp > 0 then
        perform public.conceder_progresso(v_compra.user_id, -v_compra.xp, 0, 'reembolso', new.id::text,
          'Reembolso: ' || new.product_title);
      end if;
    end if;
  exception when others then
    raise warning 'progresso do pedido % falhou: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function public.progresso_da_compra() from public, anon, authenticated;
grant execute on function public.progresso_da_compra() to service_role;

create or replace function public.progresso_retroativo()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_res jsonb;
  v_partidas integer := 0;
  v_compras integer := 0;
  v_marcos integer := 0;
begin
  for r in
    select 'party' as origem, pp.id::text as chave, pp.user_id, 100 as xp, 200 as shards,
           'Partida com o PPA' as descricao, pp.played_at as quando
      from public.party_participacoes pp
     where pp.kind = 'jogou' and not pp.is_test
       and not exists (select 1 from public.profiles p where p.id = pp.user_id and p.is_admin)
    union all
    select 'compra', o.id::text, o.user_id, floor(o.amount_cents / 100.0)::integer, 0,
           'Compra: ' || o.product_title, coalesce(o.paid_at, o.created_at)
      from public.store_orders o
     where o.status = 'pago' and not o.is_test and o.user_id is not null and o.shards is null
       and floor(o.amount_cents / 100.0) >= 1
       and not exists (select 1 from public.profiles p where p.id = o.user_id and p.is_admin)
    order by quando, chave
  loop
    v_res := public.conceder_progresso(r.user_id, r.xp, r.shards, r.origem, r.chave, r.descricao, r.quando);
    if (v_res->>'concedido')::boolean then
      if r.origem = 'party' then v_partidas := v_partidas + 1; else v_compras := v_compras + 1; end if;
    end if;
  end loop;

  for r in
    select distinct pp.user_id
      from public.party_participacoes pp
     where pp.kind = 'jogou' and not pp.is_test
  loop
    v_marcos := v_marcos + public.progresso_marcos_da_party(r.user_id);
  end loop;

  return jsonb_build_object('partidas', v_partidas, 'compras', v_compras, 'marcos', v_marcos);
end;
$$;

revoke all on function public.progresso_retroativo() from public, anon, authenticated;
grant execute on function public.progresso_retroativo() to service_role;

-- 13. Troca por partida na party: 1.500 Shards viram 1 partida no saldo da fila, numa reserva sem pedido (origem
--     "shards"), na mesma transação. Pede a Steam vinculada, como a compra da partida (o convite vai por ela).
create or replace function public.shards_trocar_por_partida(p_user_id uuid, p_is_test boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_preco constant integer := 1500;
  v_product uuid;
  v_live public.store_live_sessions%rowtype;
  v_id uuid := gen_random_uuid();
  v_saldo integer;
  v_res jsonb;
begin
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'pessoa');
  end if;
  if not exists (select 1 from public.steam_links where user_id = p_user_id) then
    return jsonb_build_object('ok', false, 'motivo', 'steam');
  end if;
  select id into v_product from public.store_products where slug = 'vaga-na-party' and live_seat = 'party' limit 1;
  select * into v_live from public.store_live_sessions where id = public.party_fila_live_atual(coalesce(p_is_test, false));
  if v_product is null or v_live.id is null then
    return jsonb_build_object('ok', false, 'motivo', 'fila');
  end if;
  insert into public.user_levels (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select current_shards into v_saldo from public.user_levels where user_id = p_user_id for update;
  if v_saldo < v_preco then
    return jsonb_build_object('ok', false, 'motivo', 'saldo', 'saldo', v_saldo, 'preco', v_preco);
  end if;
  v_res := public.conceder_progresso(p_user_id, 0, -v_preco, 'troca', 'partida:' || v_id, 'Partida na party');
  -- Confirmada na hora: o gatilho store_bookings_entra_na_fila põe na fila.
  insert into public.store_bookings (id, order_id, user_id, source, product_id, kind, starts_at, ends_at, live_session_id, seats, status, is_test)
  values (v_id, null, p_user_id, 'shards', v_product, 'live', v_live.starts_at, v_live.ends_at, v_live.id, 1, 'confirmado', coalesce(p_is_test, false));
  return jsonb_build_object('ok', true, 'booking_id', v_id, 'saldo', (v_res->>'shards')::integer, 'preco', v_preco);
end;
$$;

revoke all on function public.shards_trocar_por_partida(uuid, boolean) from public, anon, authenticated;
grant execute on function public.shards_trocar_por_partida(uuid, boolean) to service_role;

-- 14. Troca por cosmético: o preço da raridade, o item entra na coleção da pessoa na mesma transação. Item que a
--     pessoa já tem (pelo nível ou por troca) não se troca; a chave do débito trava o mesmo item para sempre.
create or replace function public.shards_trocar_por_cosmetico(p_user_id uuid, p_cosmetic_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
  v_preco integer;
  v_nivel integer;
  v_saldo integer;
  v_res jsonb;
begin
  select id, name, rarity, requirement into v_item from public.cosmetics where id = p_cosmetic_id and active;
  if not found or p_user_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'item');
  end if;
  v_preco := public.shards_preco_do_cosmetico(v_item.rarity, v_item.requirement);
  if v_preco is null then
    return jsonb_build_object('ok', false, 'motivo', 'item');
  end if;
  insert into public.user_levels (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select current_level, current_shards into v_nivel, v_saldo from public.user_levels where user_id = p_user_id for update;
  if exists (select 1 from public.user_cosmetics uc where uc.user_id = p_user_id and uc.cosmetic_id = p_cosmetic_id)
     or public.shards_cumpre_merito(v_item.requirement, v_nivel) then
    return jsonb_build_object('ok', false, 'motivo', 'tem');
  end if;
  if v_saldo < v_preco then
    return jsonb_build_object('ok', false, 'motivo', 'saldo', 'saldo', v_saldo, 'preco', v_preco);
  end if;
  v_res := public.conceder_progresso(p_user_id, 0, -v_preco, 'troca', 'cosmetico:' || p_user_id || ':' || p_cosmetic_id,
    'Cosmético: ' || v_item.name);
  if not coalesce((v_res->>'concedido')::boolean, false) then
    return jsonb_build_object('ok', false, 'motivo', 'tem');
  end if;
  insert into public.user_cosmetics (user_id, cosmetic_id, acquired_via) values (p_user_id, p_cosmetic_id, 'shards');
  return jsonb_build_object('ok', true, 'saldo', (v_res->>'shards')::integer, 'preco', v_preco);
end;
$$;

revoke all on function public.shards_trocar_por_cosmetico(uuid, uuid) from public, anon, authenticated;
grant execute on function public.shards_trocar_por_cosmetico(uuid, uuid) to service_role;

-- 15. Arrependimento pelo site, passo 1: confere a regra (dono, pacote pago, 7 dias, nunca gasto) com a linha da
--     pessoa travada e segura os Shards (débito "pacote_devolvido", chave "<pedido>:<tentativa>"). O servidor pede
--     o estorno ao Mercado Pago com a chave de idempotência da mesma tentativa. Pedir de novo com a devolução em
--     andamento devolve a mesma tentativa, sem debitar de novo.
create or replace function public.shards_devolver_pacote(p_user_id uuid, p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped record;
  v_linha bigint;
  v_ativas integer;
  v_tentativas integer;
  v_menor integer;
  v_res jsonb;
begin
  select id, user_id, shards, status, paid_at, mp_payment_id, amount_cents, paid_amount_cents
    into v_ped
    from public.store_orders
   where id = p_order_id
     for update;
  if not found or p_user_id is null or v_ped.user_id is distinct from p_user_id or v_ped.shards is null then
    return jsonb_build_object('ok', false, 'motivo', 'pedido');
  end if;
  if v_ped.status = 'reembolsado' then
    return jsonb_build_object('ok', false, 'motivo', 'devolvido');
  end if;
  if v_ped.status <> 'pago' or v_ped.mp_payment_id is null or v_ped.paid_at is null then
    return jsonb_build_object('ok', false, 'motivo', 'status');
  end if;
  select d.ativas, d.tentativas into v_ativas, v_tentativas from public.shards_devolucao_do_pacote(p_order_id) d;
  if v_ativas > 0 then
    return jsonb_build_object('ok', true, 'retomada', true, 'tentativa', v_tentativas, 'mp_payment_id', v_ped.mp_payment_id,
      'valor_cents', coalesce(v_ped.paid_amount_cents, v_ped.amount_cents), 'shards', v_ped.shards);
  end if;
  if now() > v_ped.paid_at + interval '7 days' then
    return jsonb_build_object('ok', false, 'motivo', 'prazo');
  end if;
  select e.id into v_linha from public.progresso_extrato e where e.origem = 'pacote' and e.chave = p_order_id::text;
  if v_linha is null then
    return jsonb_build_object('ok', false, 'motivo', 'status');
  end if;
  insert into public.user_levels (user_id) values (p_user_id) on conflict (user_id) do nothing;
  perform 1 from public.user_levels where user_id = p_user_id for update;
  v_menor := public.shards_menor_saldo_desde(p_user_id, v_linha);
  if coalesce(v_menor, 0) < v_ped.shards then
    return jsonb_build_object('ok', false, 'motivo', 'gasto', 'menor_saldo', v_menor);
  end if;
  v_res := public.conceder_progresso(p_user_id, 0, -v_ped.shards, 'pacote_devolvido', p_order_id::text || ':' || (v_tentativas + 1),
    'Arrependimento: pacote de ' || public.shards_numero(v_ped.shards) || ' Shards');
  return jsonb_build_object('ok', true, 'retomada', false, 'tentativa', v_tentativas + 1, 'mp_payment_id', v_ped.mp_payment_id,
    'valor_cents', coalesce(v_ped.paid_amount_cents, v_ped.amount_cents), 'shards', v_ped.shards,
    'saldo', (v_res->>'shards')::integer);
end;
$$;

revoke all on function public.shards_devolver_pacote(uuid, uuid) from public, anon, authenticated;
grant execute on function public.shards_devolver_pacote(uuid, uuid) to service_role;

-- 16. Arrependimento, passo 2 quando o Mercado Pago recusa o estorno: os Shards daquela tentativa voltam (origem
--     "pacote_restituido", mesma chave), e a pessoa pode tentar de novo. Pedido já reembolsado não desfaz.
create or replace function public.shards_desfazer_devolucao(p_order_id uuid, p_tentativa integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ped record;
  v_chave text := p_order_id::text || ':' || p_tentativa;
  v_res jsonb;
begin
  select id, user_id, shards, status into v_ped from public.store_orders where id = p_order_id for update;
  if not found or v_ped.status <> 'pago' or v_ped.shards is null or v_ped.user_id is null then
    return false;
  end if;
  if not exists (select 1 from public.progresso_extrato e where e.origem = 'pacote_devolvido' and e.chave = v_chave) then
    return false;
  end if;
  v_res := public.conceder_progresso(v_ped.user_id, 0, v_ped.shards, 'pacote_restituido', v_chave,
    'Devolução não concluída: pacote de ' || public.shards_numero(v_ped.shards) || ' Shards');
  return coalesce((v_res->>'concedido')::boolean, false);
end;
$$;

revoke all on function public.shards_desfazer_devolucao(uuid, integer) from public, anon, authenticated;
grant execute on function public.shards_desfazer_devolucao(uuid, integer) to service_role;

-- 17. Os pacotes de quem está logado nos últimos 30 dias, com a régua do arrependimento já medida (o servidor lê
--     depois de conferir a sessão; a tela decide o botão pela mesma regra de src/lib/loja/shards/devolucao.ts).
create or replace function public.shards_compras_do_usuario(p_user_id uuid, p_is_test boolean)
returns table (
  order_id uuid,
  shards integer,
  valor_cents integer,
  metodo text,
  status text,
  pago_em timestamptz,
  menor_saldo integer,
  devolucao_ativa boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select o.id, o.shards, coalesce(o.paid_amount_cents, o.amount_cents), o.payment_method, o.status, o.paid_at,
         (select public.shards_menor_saldo_desde(o.user_id, e.id)
            from public.progresso_extrato e where e.origem = 'pacote' and e.chave = o.id::text),
         coalesce((select d.ativas > 0 from public.shards_devolucao_do_pacote(o.id) d), false)
    from public.store_orders o
   where o.user_id = p_user_id and o.shards is not null and o.is_test = coalesce(p_is_test, false)
     and o.status in ('pago', 'em_revisao', 'reembolsado') and o.paid_at > now() - interval '30 days'
   order by o.paid_at desc
   limit 20;
$$;

revoke all on function public.shards_compras_do_usuario(uuid, boolean) from public, anon, authenticated;
grant execute on function public.shards_compras_do_usuario(uuid, boolean) to service_role;

-- 18. Equipar aceita a posse também nos itens de mérito: o cosmético trocado por Shards é da pessoa para sempre.
--     O resto da 081 sem mudança.
create or replace function public.equip_cosmetic(p_cosmetic_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me        uuid := auth.uid();
  v_slot      text;
  v_req       jsonb;
  v_kind      text;
  v_owns      boolean;
  v_level     int;
  v_min_level int;
  v_need_tier text;
begin
  if v_me is null then raise exception 'não autenticado'; end if;

  select slot, requirement into v_slot, v_req
  from public.cosmetics where id = p_cosmetic_id and active;
  if v_slot is null then raise exception 'cosmético inexistente'; end if;

  v_kind := v_req->>'kind';
  select exists(select 1 from public.user_cosmetics
                where user_id = v_me and cosmetic_id = p_cosmetic_id) into v_owns;

  if v_kind = 'locked' then
    if not v_owns then raise exception 'cosmético não possuído'; end if;

  elsif v_kind = 'merito' and not v_owns then
    select coalesce(current_level, 1) into v_level
    from public.user_levels where user_id = v_me;
    if v_level is null then v_level := 1; end if;

    v_min_level := nullif(v_req->>'minLevel', '')::int;
    if v_min_level is not null and v_level < v_min_level then
      raise exception 'nível insuficiente pro cosmético';
    end if;

    v_need_tier := v_req->>'tier';
    if v_need_tier is not null
       and fd_tier_rank(fd_tier_for_level(v_level)) < fd_tier_rank(v_need_tier) then
      raise exception 'tier insuficiente pro cosmético';
    end if;
  end if;

  insert into public.user_equipped (user_id, slot, cosmetic_id)
  values (v_me, v_slot, p_cosmetic_id)
  on conflict (user_id, slot) do update
    set cosmetic_id = excluded.cosmetic_id, equipped_at = now();
end;
$$;

-- 19. A chave da venda nasce desligada: ligar é decisão do PPA.
insert into public.feature_flags (key, enabled, label)
values ('loja_shards', false, 'Loja de Shards: comprar pacotes e trocar Shards na /planos (ligar é decisão do PPA)')
on conflict (key) do nothing;
