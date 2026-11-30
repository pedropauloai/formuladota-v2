-- 204_fila_mudar_saldo.sql: o PPA muda o saldo de partidas de uma pessoa de uma vez, para qualquer número
-- de 0 a 99 (pedido dele em 30/11/2026: "Eu preciso poder mudar o saldo de forma mais dinâmica, ao invés de
-- ficar tirando um por um"). Zero tira a pessoa da fila, coisa que o "Tirar da fila" não faz desde a 203
-- (ele guarda o saldo). Cada mudança fica registrada: antes, depois, quem mudou e quando.
-- Base: as funções da fila em produção depois da migration 203. Spec: docs/loja/fila-da-party.md
-- (decisão 28). Teste: scripts/seguranca/fila-da-party.sql (casos MS).

-- 1. A compra guarda mais partidas que o teto da venda quando o PPA dá a mais. A compra pela página
--    continua de 1 a 20: store_reservar_fila confere sozinha.
alter table public.store_bookings drop constraint if exists store_bookings_seats_check;
alter table public.store_bookings add constraint store_bookings_seats_check check (seats between 1 and 200);

-- 2. Histórico do saldo mudado pelo PPA. Só o servidor (service role) lê e grava.
create table if not exists public.store_saldo_ajustes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  booking_id uuid not null references public.store_bookings (id) on delete cascade,
  admin_id uuid references public.profiles (id) on delete set null,
  saldo_antes integer not null check (saldo_antes >= 0),
  saldo_depois integer not null check (saldo_depois >= 0),
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
comment on table public.store_saldo_ajustes is 'Saldo de partidas mudado pelo PPA na mesa da fila (migration 204).';
create index if not exists store_saldo_ajustes_pessoa on public.store_saldo_ajustes (user_id, is_test, created_at desc);
create index if not exists store_saldo_ajustes_compra on public.store_saldo_ajustes (booking_id);
create index if not exists store_saldo_ajustes_admin on public.store_saldo_ajustes (admin_id);
alter table public.store_saldo_ajustes enable row level security;
revoke all on table public.store_saldo_ajustes from anon, authenticated;

-- 3. Muda o saldo da pessoa dona de p_booking_id (a compra que a representa na mesa) para p_saldo.
--    O saldo é a soma das compras por partida da pessoa no mesmo estado da representante: na fila e na
--    party juntas, ou guardadas fora da fila (pausado).
--    - A mais entra na representante.
--    - A menos sai primeiro da representante, que fica com ao menos 1 enquanto o saldo novo passar de 0,
--      e depois das outras compras, da mais nova para a mais antiga. Assim, desfazer uma subida volta
--      exatamente ao que era, e a pessoa não perde o lugar na fila nem na party.
--    - A compra que fica sem saldo sai da fila ('removido', 'tirado'). Saldo 0 tira a pessoa da fila e
--      da party.
--    Devolve o saldo novo, ou null quando não muda nada: compra fora da fila, saldo fora de 0 a 99, ou
--    a representante passaria de 200 partidas.
create or replace function public.party_fila_mudar_saldo(p_booking_id uuid, p_saldo integer, p_admin_id uuid)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_lead public.store_bookings%rowtype;
  v_states text[];
  v_atual integer;
  v_falta integer;
  v_take integer;
  v_row record;
begin
  if p_saldo is null or p_saldo < 0 or p_saldo > 99 then
    return null;
  end if;
  select * into v_lead from public.store_bookings
   where id = p_booking_id and modo = 'partidas' and queue_state in ('aguardando', 'na_party', 'pausado')
   for update;
  if not found then
    return null;
  end if;
  v_states := case when v_lead.queue_state = 'pausado' then array['pausado'] else array['aguardando', 'na_party'] end;
  -- As outras compras da pessoa ficam travadas até o fim, para o saldo somado não mudar no meio.
  perform 1 from public.store_bookings
   where (id = v_lead.id or (v_lead.user_id is not null and user_id = v_lead.user_id))
     and is_test = v_lead.is_test and modo = 'partidas' and queue_state = any (v_states)
   for update;
  select coalesce(sum(seats - matches_played), 0) into v_atual from public.store_bookings
   where (id = v_lead.id or (v_lead.user_id is not null and user_id = v_lead.user_id))
     and is_test = v_lead.is_test and modo = 'partidas' and queue_state = any (v_states);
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
         and is_test = v_lead.is_test and modo = 'partidas' and queue_state = any (v_states)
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

-- 4. Só o servidor (service role) muda o saldo, chamado pela mesa depois de conferir que é admin.
revoke all on function public.party_fila_mudar_saldo(uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.party_fila_mudar_saldo(uuid, integer, uuid) to service_role;
