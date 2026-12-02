-- 220_progresso_economia.sql: o que dá XP e Shards no sprint 1 da progressão (decisões do PPA, 01/12/2026).
--   Partida jogada na party com o PPA (party_participacoes, "jogou", fora de teste, sem conta admin): 100 XP e
--   200 Shards, uma vez por participação. Primeira partida: +200 Shards; décima: +500, uma vez por conta.
--   Compra paga na loja (store_orders, fora de teste, sem conta admin): 1 XP por real inteiro, sem Shards.
--   Reembolso: o XP daquela compra sai, e a recompensa dos níveis que ele tinha dado volta junto.
--   Subir de nível: metade do XP do nível em Shards, arredondada para 50 (gravada abaixo, por nível).
-- Tudo passa pela conceder_progresso (218), uma vez por chave. O retroativo leva as partidas e as compras
-- que já existem pelo mesmo caminho e pode rodar de novo sem dar nada em dobro.
-- Teste: scripts/seguranca/progressao.sql (itens 220).

-- 1. Recompensa de cada nível em Shards. DECISÃO DO PPA (01/12/2026): metade do XP daquele nível, arredondada
--    para 50; somam 36.000 até o nível 30. Antes era a escada de 1.300 a 10.000 (105.700 até o 30), que vale
--    R$ 13 já no nível 2. Quem já está num nível recebeu pela escada antiga até ele (a 218 marcou esses
--    níveis como pagos). Para voltar à escada, basta não rodar esta instrução.
update public.level_thresholds set shards_reward = case level
    when 2 then 150 when 3 then 200 when 4 then 250 when 5 then 300 when 6 then 450
    when 7 then 500 when 8 then 550 when 9 then 600 when 10 then 650 when 11 then 700
    when 12 then 850 when 13 then 900 when 14 then 950 when 15 then 1000 when 16 then 1050
    when 17 then 1100 when 18 then 1250 when 19 then 1300 when 20 then 1350 when 21 then 1400
    when 22 then 1450 when 23 then 1500 when 24 then 1550 when 25 then 3400 when 26 then 2000
    when 27 then 2100 when 28 then 2200 when 29 then 2300 when 30 then 4000
  end
 where level between 2 and 30;

-- 2. Marcos das partidas com o PPA: a primeira e a décima, na data em que aconteceram. Devolve quantos deu agora.
create or replace function public.progresso_marcos_da_party(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_datas timestamptz[];
  v_dados integer := 0;
  v_res jsonb;
begin
  if exists (select 1 from public.profiles p where p.id = p_user_id and p.is_admin) then
    return 0;
  end if;
  select array_agg(pp.played_at order by pp.played_at, pp.id) into v_datas
    from public.party_participacoes pp
   where pp.user_id = p_user_id and pp.kind = 'jogou' and not pp.is_test;
  if coalesce(array_length(v_datas, 1), 0) >= 1 then
    v_res := public.conceder_progresso(p_user_id, 0, 200, 'marco', p_user_id || ':primeira_partida', 'Primeira partida com o PPA', v_datas[1]);
    v_dados := v_dados + (case when (v_res->>'concedido')::boolean then 1 else 0 end);
  end if;
  if coalesce(array_length(v_datas, 1), 0) >= 10 then
    v_res := public.conceder_progresso(p_user_id, 0, 500, 'marco', p_user_id || ':dez_partidas', '10 partidas com o PPA', v_datas[10]);
    v_dados := v_dados + (case when (v_res->>'concedido')::boolean then 1 else 0 end);
  end if;
  return v_dados;
end;
$$;

revoke all on function public.progresso_marcos_da_party(uuid) from public, anon, authenticated;
grant execute on function public.progresso_marcos_da_party(uuid) to service_role;

-- 3. Partida registrada pelo PPA no painel da fila: XP, Shards e marcos. Falha aqui nunca derruba o registro
--    da partida (vira aviso no log do banco).
create or replace function public.progresso_da_partida()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind <> 'jogou' or new.is_test then
    return new;
  end if;
  if exists (select 1 from public.profiles p where p.id = new.user_id and p.is_admin) then
    return new;
  end if;
  begin
    perform public.conceder_progresso(new.user_id, 100, 200, 'party', new.id::text, 'Partida com o PPA', new.played_at);
    perform public.progresso_marcos_da_party(new.user_id);
  exception when others then
    raise warning 'progresso da partida % falhou: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function public.progresso_da_partida() from public, anon, authenticated;
grant execute on function public.progresso_da_partida() to service_role;

drop trigger if exists trg_progresso_da_partida on public.party_participacoes;
create trigger trg_progresso_da_partida
  after insert or update of kind, is_test on public.party_participacoes
  for each row execute function public.progresso_da_partida();

-- 4. Compra paga e reembolso. O reembolso tira exatamente o XP que aquela compra deu (e, se a pessoa cair de
--    nível, a recompensa do nível volta junto). Falha aqui nunca derruba o pagamento do pedido.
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
  if new.is_test then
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

drop trigger if exists trg_progresso_da_compra on public.store_orders;
create trigger trg_progresso_da_compra
  after insert or update of status on public.store_orders
  for each row execute function public.progresso_da_compra();

-- 5. Retroativo: as partidas e as compras pagas de antes, em ordem de data (o nível sobe na hora certa), e os
--    marcos. Idempotente: rodar de novo não concede nada (cada chave já existe). Devolve o que deu agora.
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
     where o.status = 'pago' and not o.is_test and o.user_id is not null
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

select public.progresso_retroativo();
