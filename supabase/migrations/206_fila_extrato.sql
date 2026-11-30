-- 206_fila_extrato.sql: o extrato do saldo de partidas. O PPA, em 30/11/2026: "E o extrato, acho que pode
-- ser interessante sim". Quem comprou vê na /party, e o PPA nos detalhes da pessoa na mesa, cada compra,
-- cortesia, partida jogada e mudança de saldo, com a data. As compras (store_orders), as partidas
-- (party_participacoes) e as mudanças do PPA (store_saldo_ajustes, migration 204) já ficam gravadas;
-- faltava a cortesia, que passa a entrar no mesmo histórico, com a quantidade e quem deu.
-- Spec: docs/loja/fila-da-party.md (decisão 30). Teste: scripts/seguranca/fila-da-party.sql (casos EX).

-- 1. O histórico diz por que o saldo mudou: o PPA mudou o número (ajuste) ou deu partidas (cortesia).
alter table public.store_saldo_ajustes add column if not exists motivo text not null default 'ajuste';
alter table public.store_saldo_ajustes drop constraint if exists store_saldo_ajustes_motivo_check;
alter table public.store_saldo_ajustes add constraint store_saldo_ajustes_motivo_check check (motivo in ('ajuste', 'cortesia'));

-- 2. Cortesia (migration 178) com quem deu e o registro no histórico: o saldo da pessoa antes e depois. O
--    resto é igual: exige Steam vinculada, de 1 a 20 partidas, e dar de novo soma na mesma entrada.
drop function if exists public.party_fila_adicionar_cortesia(uuid, integer, boolean);
create or replace function public.party_fila_adicionar_cortesia(p_user_id uuid, p_matches integer, p_is_test boolean, p_admin_id uuid default null)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_live public.store_live_sessions%rowtype;
  v_product uuid;
  v_id uuid;
  v_antes integer;
begin
  if p_matches is null or p_matches < 1 or p_matches > 20 then
    return null;
  end if;
  if not exists (select 1 from public.steam_links where user_id = p_user_id) then
    return null;
  end if;
  select id into v_id from public.store_bookings
   where user_id = p_user_id and is_test = p_is_test and source = 'cortesia' and queue_state in ('aguardando', 'na_party')
   for update;
  select coalesce(sum(seats - matches_played), 0) into v_antes from public.store_bookings
   where user_id = p_user_id and is_test = p_is_test and modo = 'partidas' and queue_state in ('aguardando', 'na_party');
  if v_id is not null then
    update public.store_bookings set seats = seats + p_matches, updated_at = now()
     where id = v_id and seats + p_matches <= 20;
    if not found then
      return null;
    end if;
  else
    select id into v_product from public.store_products where slug = 'vaga-na-party' and live_seat = 'party' limit 1;
    select * into v_live from public.store_live_sessions where id = public.party_fila_live_atual(p_is_test);
    if v_product is null or not found then
      return null;
    end if;
    -- Confirmada na hora: o gatilho store_bookings_entra_na_fila põe na fila.
    insert into public.store_bookings (order_id, user_id, source, product_id, kind, starts_at, ends_at, live_session_id, seats, status, is_test)
    values (null, p_user_id, 'cortesia', v_product, 'live', v_live.starts_at, v_live.ends_at, v_live.id, p_matches, 'confirmado', p_is_test)
    returning id into v_id;
  end if;
  insert into public.store_saldo_ajustes (user_id, booking_id, admin_id, saldo_antes, saldo_depois, motivo, is_test)
  values (p_user_id, v_id, p_admin_id, v_antes, v_antes + p_matches, 'cortesia', p_is_test);
  return v_id;
exception when unique_violation then
  return null;
end;
$$;

revoke all on function public.party_fila_adicionar_cortesia(uuid, integer, boolean, uuid) from public, anon, authenticated;
grant execute on function public.party_fila_adicionar_cortesia(uuid, integer, boolean, uuid) to service_role;
