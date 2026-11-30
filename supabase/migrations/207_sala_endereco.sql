-- 207_sala_endereco.sql: o link de cada canal da sala leva o nome dele. O PPA, em 30/11/2026: "O link da sala
-- de voz tá um código UUID muito grande. Teria como fazer ele ser um código um pouco mais... descritivo,
-- porque eu quero mandar esse link para as pessoas". Cada sala ganha um endereço feito do nome ("Party 1"
-- vira /sala/party-1). O código (UUID) continua valendo e leva ao endereço pelo nome. O endereço é único
-- entre as salas abertas de cada ambiente (produção e teste); a sala encerrada libera o dela. Renomear o
-- canal muda o endereço. Quem entra continua decidido pelas regras da sala, não pelo link.
-- Spec: docs/comunicacao/spec.md (R23). Teste: scripts/seguranca/sala-voz.sql (casos EN).

alter table public.voice_rooms add column if not exists slug text;

-- 1. O endereço a partir do nome: minúsculo, sem acento, hífen no lugar do que não é letra nem número, até
--    40 letras. Nome sem letra nem número vira "sala".
create or replace function public.voice_room_slug_base(p_title text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(nullif(trim(both '-' from left(regexp_replace(
           translate(lower(coalesce(p_title, '')), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny'),
           '[^a-z0-9]+', '-', 'g'), 40)), ''), 'sala');
$$;

-- 2. Toda sala nova, renomeada ou reaberta ganha o endereço; se outra sala aberta do mesmo ambiente já
--    usa, entra o número: party-1-2.
create or replace function public.voice_rooms_endereco()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_base text;
  v_slug text;
  v_n integer := 1;
begin
  if tg_op = 'UPDATE' and new.slug is not null and new.title is not distinct from old.title
     and not (old.status = 'encerrada' and new.status = 'aberta') then
    return new;
  end if;
  v_base := public.voice_room_slug_base(new.title);
  v_slug := v_base;
  while exists (select 1 from public.voice_rooms r
                 where r.slug = v_slug and r.is_test = new.is_test and r.status = 'aberta' and r.id <> new.id) loop
    v_n := v_n + 1;
    v_slug := rtrim(left(v_base, 36), '-') || '-' || v_n;
  end loop;
  new.slug := v_slug;
  return new;
end;
$$;

drop trigger if exists voice_rooms_endereco on public.voice_rooms;
create trigger voice_rooms_endereco
  before insert or update of title, status on public.voice_rooms
  for each row execute function public.voice_rooms_endereco();

-- 3. As salas que já existem ganham o endereço, as abertas primeiro e na ordem da lista: o primeiro canal
--    com um nome fica com o endereço sem número.
do $$
declare
  v_id uuid;
begin
  for v_id in
    select id from public.voice_rooms where slug is null
     order by (status = 'aberta') desc, coalesce(channel_position, 1000000), created_at
  loop
    update public.voice_rooms set title = title where id = v_id;
  end loop;
end $$;

alter table public.voice_rooms alter column slug set not null;
create unique index if not exists voice_rooms_endereco_unico on public.voice_rooms (slug, is_test) where status = 'aberta';

-- 4. A lista de canais (migration 200) leva o endereço de cada canal ('sl'). O resto é igual.
create or replace function public.voice_channel_list(p_is_test boolean)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with canais as (
    select r.id, r.kind, r.title, r.slug, r.channel_position, r.voice_mode, r.audience, r.owner_id, r.chat_open, r.max_members, r.created_at
      from public.voice_rooms r
     where r.channel_position is not null and r.status = 'aberta' and r.is_test = p_is_test and r.closes_at > now()
  ),
  online as (
    select m.room_id, m.user_id, m.role, m.muted,
           exists (select 1 from public.voice_room_sessions s
                     join public.voice_room_tracks t on t.session_id = s.id
                    where s.room_id = m.room_id and s.user_id = m.user_id and s.closed_at is null
                      and t.closed_at is null and t.tipo = 'tela') as tela,
           row_number() over (partition by m.room_id
                              order by case m.role when 'dono' then 0 when 'falante' then 1 else 2 end, m.created_at) as rn,
           count(*) over (partition by m.room_id) as n
      from public.voice_room_members m
      join canais c on c.id = m.room_id and c.kind <> 'texto'
     where m.status = 'ativo' and m.last_seen_at > now() - interval '30 seconds'
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', c.id, 'k', c.kind, 't', c.title, 'sl', c.slug, 'p', c.channel_position, 'v', c.voice_mode, 'a', c.audience,
      'o', c.owner_id, 'c', c.chat_open, 'x', c.max_members,
      'n', coalesce((select max(o.n) from online o where o.room_id = c.id), 0),
      'm', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'u', o.user_id, 'r', o.role, 'mu', o.muted, 's', nullif(o.tela, false),
               'nm', i.username, 'av', i.avatar_url, 'sp', sl.persona, 'sa', sl.avatar_url)) order by o.rn)
              from online o
              left join public.public_player_identities i on i.id = o.user_id
              left join public.steam_links sl on sl.user_id = o.user_id
             where o.room_id = c.id and o.rn <= 12)
    )) order by c.channel_position, c.created_at), '[]'::jsonb)
    from canais c;
$$;

-- 5. As salas privadas da pessoa (migration 198) também levam o endereço. O resto é igual.
create or replace function public.voice_private_rooms(p_user uuid, p_is_test boolean)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'k', r.kind, 't', r.title, 'sl', r.slug, 'o', r.owner_id,
      'n', (select count(*) from public.voice_room_members m
             where m.room_id = r.id and m.status = 'ativo' and m.last_seen_at > now() - interval '30 seconds'))
      order by r.created_at desc), '[]'::jsonb)
    from public.voice_rooms r
   where r.kind in ('mentoria', 'party') and r.status = 'aberta' and r.is_test = p_is_test and r.closes_at > now()
     and (
       r.owner_id = p_user
       or (
         not exists (select 1 from public.voice_bans b where b.owner_id = r.owner_id and b.user_id = p_user)
         and not exists (select 1 from public.voice_room_members x
                          where x.room_id = r.id and x.user_id = p_user and x.status = 'expulso')
         and (
           (r.kind = 'mentoria' and exists (select 1 from public.voice_room_members x
                                             where x.room_id = r.id and x.user_id = p_user and x.status = 'ativo'))
           or (r.kind = 'party' and exists (select 1 from public.store_bookings bk
                                             where bk.user_id = p_user and bk.is_test = r.is_test and bk.queue_state = 'na_party'))
         )
       )
     );
$$;

revoke all on function public.voice_room_slug_base(text) from public, anon, authenticated;
revoke all on function public.voice_rooms_endereco() from public, anon, authenticated;
revoke all on function public.voice_channel_list(boolean) from public, anon, authenticated;
revoke all on function public.voice_private_rooms(uuid, boolean) from public, anon, authenticated;
grant execute on function public.voice_room_slug_base(text) to service_role;
grant execute on function public.voice_channel_list(boolean) to service_role;
grant execute on function public.voice_private_rooms(uuid, boolean) to service_role;
