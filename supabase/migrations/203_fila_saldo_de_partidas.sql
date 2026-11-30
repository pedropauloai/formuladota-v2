-- 203_fila_saldo_de_partidas.sql: a vaga na party volta a ser por partida, agora como saldo que acumula e
-- não expira (decisão do PPA em 30/11/2026: "faz muito mais sentido a gente vender a vaga por partida
-- mesmo... A pessoa também pode acumular saldo"; "ela vai ter o saldo lá para sempre"). R$ 15 a partida e,
-- a partir de 10 no mesmo pedido, R$ 12 cada. Quem tem saldo reveza o lugar como a vaga do dia; a compra
-- não ocupa a lotação da live; sair da fila guarda o saldo (estado "pausado") e a pessoa volta quando
-- quiser; o Battlepass deixa de dar a party (fica para as salas). Base: as funções em produção depois das
-- migrations 174 a 179, 192 e 194. Spec: docs/loja/fila-da-party.md (decisão 27).

-- 1. Fora da fila com saldo: a compra continua da pessoa e volta para a fila quando ela quiser.
alter table public.store_bookings drop constraint if exists store_bookings_queue_state_check;
alter table public.store_bookings add constraint store_bookings_queue_state_check
  check (queue_state is null or queue_state in ('aguardando', 'na_party', 'pausado', 'concluido', 'removido'));

-- 2. Preço por volume: a partir de volume_min unidades no mesmo pedido, cada uma sai por volume_price_cents.
alter table public.store_products add column if not exists volume_min integer;
alter table public.store_products add column if not exists volume_price_cents integer;
alter table public.store_products drop constraint if exists store_products_volume_check;
alter table public.store_products add constraint store_products_volume_check
  check ((volume_min is null and volume_price_cents is null) or (volume_min >= 2 and volume_price_cents > 0));

-- 3. A vaga na party vende partidas: R$ 15 cada e, a partir de 10, R$ 12 cada; até 20 por compra (o teto do catálogo).
update public.store_products set
  party_mode = 'partidas',
  price_unit = 'por partida',
  max_quantity = 20,
  volume_min = 10,
  volume_price_cents = 1200,
  summary = 'Partidas com o PPA na party da live, com a partida transmitida no canal. O saldo é seu e não expira.',
  description_md = $md$Você joga no mesmo time do PPA durante a live, e a partida vai ao ar no canal do FORMULADOTA pela visão dele.

- R$ 15 a partida; a partir de 10 partidas, R$ 12 cada.
- O saldo não expira: jogue quando o PPA estiver ao vivo.
- Cada partida jogada, vitória ou derrota, desconta uma do saldo.$md$,
  delivery_md = $md$- Compre na página da party, com Pix ou cartão.
- Na sua vez, o PPA convida você pelo ID do Dota.$md$
where slug = 'vaga-na-party';

update public.store_product_variants v set label = 'Partida', price_cents = 1500
  from public.store_products p
 where p.id = v.product_id and p.slug = 'vaga-na-party';

-- 4. A vaga do dia paga (ou com Pix pendente) que ainda não jogou vira 2 partidas: R$ 30 de saldo pelos R$ 25.
update public.store_bookings set modo = 'partidas', seats = 2, updated_at = now()
 where modo = 'dia' and source = 'pedido' and matches_played = 0
   and (queue_state in ('aguardando', 'na_party') or (queue_state is null and status = 'reservado'));

-- 5. Pagou: entra na fila, e o saldo que a pessoa tinha guardado fora da fila volta junto (comprar é
--    querer jogar). Cancelamento ou reembolso tira da fila também quem está pausado.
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
    if new.user_id is not null then
      update public.store_bookings set queue_state = 'aguardando', queued_at = clock_timestamp(), updated_at = now()
       where user_id = new.user_id and is_test = new.is_test and queue_state = 'pausado' and seats > matches_played;
    end if;
  elsif new.status = 'cancelado' and new.queue_state in ('aguardando', 'na_party', 'pausado') then
    new.queue_state := 'removido';
    new.queue_exit := 'cancelado';
    new.finished_at := now();
  end if;
  return new;
end;
$$;

-- 6. Partida terminou: igual à 194 e, antes do revezamento, quem acabou o saldo de uma compra e tem
--    outra com saldo esperando continua na party por ela (o revezamento decide se fica).
create or replace function public.party_fila_partida_terminou(
  p_live_id uuid, p_expected_count integer,
  p_dota_match_id bigint default null, p_played_at timestamptz default null, p_confirmed uuid[] default null
) returns integer
language plpgsql
set search_path = public
as $$
declare
  v_live public.store_live_sessions%rowtype;
  v_row record;
  v_at timestamptz := coalesce(p_played_at, now());
  v_count integer := 0;
  v_done uuid[] := '{}';
begin
  select * into v_live from public.store_live_sessions where id = p_live_id for update;
  if not found or v_live.status <> 'ao_vivo' then
    return 0;
  end if;
  -- O painel mostrava outro número: esta partida já foi marcada (segundo toque ou repetição).
  if v_live.match_count <> p_expected_count then
    return -1;
  end if;
  update public.store_live_sessions set match_count = match_count + 1 where id = p_live_id;
  for v_row in select id, user_id from public.store_bookings where queue_state = 'na_party' and is_test = v_live.is_test loop
    if v_row.user_id is not null then
      insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, confirmed, live_session_id, booking_id, is_test)
      values (v_row.user_id, 'jogou', p_dota_match_id, v_at, coalesce(v_row.user_id = any (p_confirmed), false), p_live_id, v_row.id, v_live.is_test)
      on conflict do nothing;
    end if;
    if public.party_fila_jogou(v_row.id) = 'concluido' and v_row.user_id is not null then
      v_done := array_append(v_done, v_row.user_id);
    end if;
    v_count := v_count + 1;
  end loop;
  if p_dota_match_id is not null and p_confirmed is not null then
    insert into public.party_participacoes (user_id, kind, dota_match_id, played_at, confirmed, live_session_id, is_test)
    select u.id, 'jogou', p_dota_match_id, v_at, true, p_live_id, v_live.is_test
      from unnest(p_confirmed) as u(id)
     where exists (select 1 from public.profiles pr where pr.id = u.id)
    on conflict do nothing;
  end if;
  update public.store_bookings set queue_state = 'na_party', called_at = now(), updated_at = now()
   where id in (
     select distinct on (b.user_id) b.id
       from public.store_bookings b
      where b.user_id = any (v_done) and b.is_test = v_live.is_test and b.queue_state = 'aguardando'
        and b.modo = 'partidas' and b.seats > b.matches_played
      order by b.user_id, b.queued_at, b.id);
  perform public.party_fila_revezar(p_live_id);
  return v_count;
end;
$$;

-- 7. Revezamento depois da partida: todo mundo da party cede o lugar a quem espera; fica primeiro quem
--    jogou menos partidas nesta live, e o empate vai para quem entrou antes na fila.
create or replace function public.party_fila_revezar(p_live_id uuid)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_live public.store_live_sessions%rowtype;
  v_waiting integer;
  v_keep integer;
  v_out integer;
begin
  select * into v_live from public.store_live_sessions where id = p_live_id;
  if not found then
    return 0;
  end if;
  select count(distinct coalesce(b.user_id::text, b.id::text)) into v_waiting
    from public.store_bookings b
    join public.store_live_sessions l on l.id = b.live_session_id
   where b.queue_state = 'aguardando' and b.is_test = v_live.is_test and l.starts_at <= v_live.starts_at
     and (b.user_id is null or not exists (
       select 1 from public.store_bookings b2
        where b2.queue_state = 'na_party' and b2.is_test = v_live.is_test and b2.user_id = b.user_id));
  v_keep := greatest(0, v_live.seats_per_match - v_waiting);
  with party as (
    select b.id, row_number() over (
             order by (select count(*) from public.party_participacoes pp
                        where pp.live_session_id = p_live_id and pp.user_id = b.user_id and pp.kind = 'jogou'),
                      b.queued_at, b.id) as n
      from public.store_bookings b
     where b.queue_state = 'na_party' and b.is_test = v_live.is_test
  )
  update public.store_bookings b
     set queue_state = 'aguardando', called_at = null, updated_at = now()
    from party
   where b.id = party.id and party.n > v_keep;
  get diagnostics v_out = row_count;
  return v_out;
end;
$$;

-- 8. Lotação: só a vaga do dia antiga ainda conta; o saldo por partida vende sempre.
create or replace function public.party_fila_ocupacao(p_live_id uuid)
returns integer
language sql
stable
set search_path = public
as $$
  select coalesce(sum(case when b.matches_played = 0 then 1 else 0 end), 0)::integer
    from public.store_bookings b
    join public.store_products p on p.id = b.product_id and p.live_seat = 'party'
    join public.store_live_sessions l on l.id = b.live_session_id
    join public.store_live_sessions cur on cur.id = p_live_id
   where b.kind = 'live' and b.is_test = cur.is_test and b.source = 'pedido' and b.modo = 'dia'
     and (l.starts_at <= cur.starts_at or cur.status = 'fila')
     and (b.queue_state in ('aguardando', 'na_party')
          or (b.status = 'reservado' and (b.hold_until is null or b.hold_until >= now())
              and (b.live_session_id = cur.id or l.status = 'fila' or cur.status = 'fila')));
$$;

-- 9. Reserva: a compra por partida vende sempre, de 1 a 20 partidas; a vaga do dia segue a lotação.
create or replace function public.store_reservar_fila(
  p_order_id uuid, p_product_id uuid, p_seats integer, p_hold_until timestamptz, p_is_test boolean
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_live public.store_live_sessions%rowtype;
  v_mode text;
  v_id uuid;
begin
  select party_mode into v_mode from public.store_products where id = p_product_id and live_seat = 'party';
  if v_mode is null or p_seats is null or p_seats < 1 or p_seats > 20 or (v_mode = 'dia' and p_seats <> 1) then
    return null;
  end if;
  select * into v_live from public.store_live_sessions where id = public.party_fila_live_atual(p_is_test) for update;
  if not found or v_live.status not in ('ao_vivo', 'marcada', 'fila') or (v_live.status = 'marcada' and v_live.starts_at <= now()) then
    return null;
  end if;
  if v_mode = 'dia' and public.party_fila_ocupacao(v_live.id) + p_seats > v_live.party_seats then
    return null;
  end if;
  insert into public.store_bookings (order_id, product_id, kind, starts_at, ends_at, live_session_id, seats, modo, status, hold_until, is_test)
  values (p_order_id, p_product_id, 'live', v_live.starts_at, v_live.ends_at, v_live.id, p_seats, v_mode,
          case when p_hold_until is null then 'confirmado' else 'reservado' end, p_hold_until, p_is_test)
  returning id into v_id;
  return v_id;
end;
$$;

-- 10. Sair da fila (a própria pessoa, enquanto espera): o saldo por partida fica guardado ("pausado")
--     e volta com party_fila_voltar; a vaga do dia antiga sai como antes.
create or replace function public.party_fila_sair(p_booking_id uuid, p_user_id uuid)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_row public.store_bookings%rowtype;
begin
  select * into v_row from public.store_bookings
   where id = p_booking_id and user_id = p_user_id and queue_state = 'aguardando';
  if not found then
    return false;
  end if;
  if v_row.modo = 'partidas' then
    update public.store_bookings set queue_state = 'pausado', called_at = null, updated_at = now()
     where user_id = p_user_id and is_test = v_row.is_test and modo = 'partidas' and queue_state = 'aguardando';
    return true;
  end if;
  update public.store_bookings
     set queue_state = 'removido', queue_exit = 'saiu', finished_at = now(), updated_at = now()
   where id = p_booking_id;
  return true;
end;
$$;

-- 11. Voltar para a fila: as compras pausadas com saldo entram no fim da fila de agora.
create or replace function public.party_fila_voltar(p_user_id uuid, p_is_test boolean)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.store_bookings
     set queue_state = 'aguardando', queued_at = clock_timestamp(), called_at = null, updated_at = now()
   where user_id = p_user_id and is_test = p_is_test and queue_state = 'pausado' and seats > matches_played;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 12. Tirar da fila (o PPA): o saldo por partida fica guardado com a pessoa; a vaga do dia antiga sai.
create or replace function public.party_fila_remover(p_booking_id uuid)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_row public.store_bookings%rowtype;
begin
  select * into v_row from public.store_bookings where id = p_booking_id and queue_state in ('aguardando', 'na_party');
  if not found then
    return false;
  end if;
  if v_row.modo = 'partidas' and v_row.user_id is not null then
    update public.store_bookings set queue_state = 'pausado', called_at = null, updated_at = now()
     where user_id = v_row.user_id and is_test = v_row.is_test and modo = 'partidas' and queue_state in ('aguardando', 'na_party');
    return true;
  end if;
  update public.store_bookings
     set queue_state = 'removido', queue_exit = 'tirado', finished_at = now(), updated_at = now()
   where id = p_booking_id;
  return true;
end;
$$;

-- 13. Mais ou menos partidas, também com a compra pausada: cada compra vai até 20 (o teto da reserva), e o
--     saldo da pessoa é a soma das compras.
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
   where id = p_booking_id and modo = 'partidas' and queue_state in ('aguardando', 'na_party', 'pausado')
     and seats + p_delta between matches_played + 1 and 20
  returning seats into v_seats;
  return v_seats;
end;
$$;

-- 14. O Battlepass não dá mais a party (decisão do PPA em 30/11/2026: fica para as salas).
create or replace function public.party_fila_entrar_battlepass(p_user_id uuid, p_is_test boolean)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  return null;
end;
$$;

-- 15. Só o servidor (service role) mexe na fila.
revoke all on function public.party_fila_partida_terminou(uuid, integer, bigint, timestamptz, uuid[]) from public, anon, authenticated;
revoke all on function public.party_fila_revezar(uuid) from public, anon, authenticated;
revoke all on function public.party_fila_ocupacao(uuid) from public, anon, authenticated;
revoke all on function public.store_reservar_fila(uuid, uuid, integer, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.party_fila_sair(uuid, uuid) from public, anon, authenticated;
revoke all on function public.party_fila_voltar(uuid, boolean) from public, anon, authenticated;
revoke all on function public.party_fila_remover(uuid) from public, anon, authenticated;
revoke all on function public.party_fila_ajustar_partidas(uuid, integer) from public, anon, authenticated;
revoke all on function public.party_fila_entrar_battlepass(uuid, boolean) from public, anon, authenticated;
grant execute on function public.party_fila_partida_terminou(uuid, integer, bigint, timestamptz, uuid[]) to service_role;
grant execute on function public.party_fila_revezar(uuid) to service_role;
grant execute on function public.party_fila_ocupacao(uuid) to service_role;
grant execute on function public.store_reservar_fila(uuid, uuid, integer, timestamptz, boolean) to service_role;
grant execute on function public.party_fila_sair(uuid, uuid) to service_role;
grant execute on function public.party_fila_voltar(uuid, boolean) to service_role;
grant execute on function public.party_fila_remover(uuid) to service_role;
grant execute on function public.party_fila_ajustar_partidas(uuid, integer) to service_role;
grant execute on function public.party_fila_entrar_battlepass(uuid, boolean) to service_role;
