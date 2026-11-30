-- 205_fila_eterna.sql: a fila é eterna. Decisão do PPA em 30/11/2026: "A pessoa que tiver saldo, ela nunca
-- tem que sumir da mesa, a não ser que ela não tenha saldo... A fila, ela é eterna, digamos assim, e a ordem
-- de prioridade é quem tá mais tempo sem jogar. E quem nunca jogou tem prioridade".
-- Quem tem saldo fica na fila até o saldo acabar: jogando, pelo zero do PPA no editor de saldo (migration
-- 204) ou com o pedido cancelado ou reembolsado. Saem o "Sair da fila" da página e o "Tirar da fila" da
-- mesa, e o estado "pausado" (fora da fila com saldo, migration 203) deixa de existir. A ordem da fila não
-- muda: ela já era essa (party_fila_chamar e orderEntries, migration 192).
-- Spec: docs/loja/fila-da-party.md (decisão 29). Teste: scripts/seguranca/fila-da-party.sql (casos FE).

-- 1. Quem estava fora da fila com saldo volta para ela. O lugar é o da última vez na party, como o de todos.
update public.store_bookings set queue_state = 'aguardando', called_at = null, updated_at = now()
 where queue_state = 'pausado';

-- 2. Sem o estado "pausado".
alter table public.store_bookings drop constraint if exists store_bookings_queue_state_check;
alter table public.store_bookings add constraint store_bookings_queue_state_check
  check (queue_state is null or queue_state in ('aguardando', 'na_party', 'concluido', 'removido'));

-- 3. Sem sair, voltar nem tirar da fila: a saída é o saldo acabar.
drop function if exists public.party_fila_sair(uuid, uuid);
drop function if exists public.party_fila_voltar(uuid, boolean);
drop function if exists public.party_fila_remover(uuid);

-- 4. Pagou: entra na fila. Cancelamento ou reembolso tira da fila. (Igual à 203, sem o saldo guardado.)
create or replace function public.store_bookings_entra_na_fila()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.kind = 'live' and new.status = 'confirmado' and new.queue_state is null
     and exists (select 1 from public.store_products p where p.id = new.product_id and p.live_seat = 'party') then
    new.queue_state := 'aguardando';
    new.queued_at := coalesce(new.queued_at, clock_timestamp());
  elsif new.status = 'cancelado' and new.queue_state in ('aguardando', 'na_party') then
    new.queue_state := 'removido';
    new.queue_exit := 'cancelado';
    new.finished_at := now();
  end if;
  return new;
end;
$$;

-- 5. Mais ou menos partidas numa compra (sem uso na mesa desde a 204; fica para os testes): só na fila ou na party.
create or replace function public.party_fila_ajustar_partidas(p_booking_id uuid, p_delta integer)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_seats integer;
begin
  update public.store_bookings
     set seats = seats + p_delta, updated_at = now()
   where id = p_booking_id and modo = 'partidas' and queue_state in ('aguardando', 'na_party')
     and seats + p_delta between matches_played + 1 and 20
  returning seats into v_seats;
  return v_seats;
end;
$$;

-- 6. Mudar o saldo de uma vez (migration 204), agora sem o grupo das compras guardadas: o saldo é a soma das
--    compras por partida da pessoa na fila e na party. O resto é igual à 204.
create or replace function public.party_fila_mudar_saldo(p_booking_id uuid, p_saldo integer, p_admin_id uuid)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_lead public.store_bookings%rowtype;
  v_atual integer;
  v_falta integer;
  v_take integer;
  v_row record;
begin
  if p_saldo is null or p_saldo < 0 or p_saldo > 99 then
    return null;
  end if;
  select * into v_lead from public.store_bookings
   where id = p_booking_id and modo = 'partidas' and queue_state in ('aguardando', 'na_party')
   for update;
  if not found then
    return null;
  end if;
  -- As outras compras da pessoa ficam travadas até o fim, para o saldo somado não mudar no meio.
  perform 1 from public.store_bookings
   where (id = v_lead.id or (v_lead.user_id is not null and user_id = v_lead.user_id))
     and is_test = v_lead.is_test and modo = 'partidas' and queue_state in ('aguardando', 'na_party')
   for update;
  select coalesce(sum(seats - matches_played), 0) into v_atual from public.store_bookings
   where (id = v_lead.id or (v_lead.user_id is not null and user_id = v_lead.user_id))
     and is_test = v_lead.is_test and modo = 'partidas' and queue_state in ('aguardando', 'na_party');
  if p_saldo = v_atual then
    return v_atual;
  end if;

  if p_saldo > v_atual then
    if v_lead.seats + (p_saldo - v_atual) > 200 then
      return null;
    end if;
    update public.store_bookings set seats = seats + (p_saldo - v_atual), updated_at = now() where id = v_lead.id;
  else
    v_falta := v_atual - p_saldo;
    for v_row in
      select id, seats - matches_played as saldo from public.store_bookings
       where (id = v_lead.id or (v_lead.user_id is not null and user_id = v_lead.user_id))
         and is_test = v_lead.is_test and modo = 'partidas' and queue_state in ('aguardando', 'na_party')
       order by (id = v_lead.id) desc, queued_at desc nulls last, created_at desc
    loop
      exit when v_falta = 0;
      v_take := least(v_falta, v_row.saldo - case when v_row.id = v_lead.id and p_saldo > 0 then 1 else 0 end);
      continue when v_take <= 0;
      if v_take = v_row.saldo then
        update public.store_bookings
           set queue_state = 'removido', queue_exit = 'tirado', finished_at = now(), called_at = null, updated_at = now()
         where id = v_row.id;
      else
        update public.store_bookings set seats = seats - v_take, updated_at = now() where id = v_row.id;
      end if;
      v_falta := v_falta - v_take;
    end loop;
  end if;

  insert into public.store_saldo_ajustes (user_id, booking_id, admin_id, saldo_antes, saldo_depois, is_test)
  values (v_lead.user_id, v_lead.id, p_admin_id, v_atual, p_saldo, v_lead.is_test);
  return p_saldo;
end;
$$;

revoke all on function public.party_fila_ajustar_partidas(uuid, integer) from public, anon, authenticated;
revoke all on function public.party_fila_mudar_saldo(uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.party_fila_ajustar_partidas(uuid, integer) to service_role;
grant execute on function public.party_fila_mudar_saldo(uuid, integer, uuid) to service_role;
