-- 270_sala_ausente.sql: o canal Ausente da sala de voz, o canal AFK do Discord. O PPA, em 02/12/2026: "Eu gostaria
-- que tivesse um canal de voz ausente e que tivesse uma detecção de 30 minutos sem captação de áudio, de mover a
-- pessoa automaticamente para o canal ausente". Um canal de voz fixo do servidor, no fim da árvore, em que ninguém
-- transmite nem recebe mídia. A contagem dos 30 minutos roda no navegador (só o momento da fala vira sinal, nada
-- é gravado) e o movimento passa pelo banco: voice_room_go_afk move só a própria pessoa e só para o Ausente.
-- Spec: docs/comunicacao/spec.md (R25). Teste: scripts/seguranca/sala-voz.sql (casos AU).

-- 1. A marca do Ausente e o formato fixo dele: canal de voz da árvore em modo palco (quem entra não fala), aberto
--    a todos e nunca encerrado. Um só por ambiente (produção e teste).
alter table public.voice_rooms add column if not exists is_afk boolean not null default false;
alter table public.voice_rooms drop constraint if exists voice_rooms_ausente_check;
alter table public.voice_rooms add constraint voice_rooms_ausente_check check (
  not is_afk or (kind = 'palco' and voice_mode = 'palco' and audience = 'todos' and channel_position is not null and status = 'aberta')
);
create unique index if not exists voice_rooms_ausente_unico on public.voice_rooms (is_test) where is_afk;

-- 2. O Ausente de produção nasce aqui, do dono dos canais (o PPA, o admin do site), na última posição da lista.
with dono as (
  select coalesce(
    (select r.owner_id from public.voice_rooms r
      where r.channel_position is not null and r.status = 'aberta' and not r.is_test
      order by r.created_at limit 1),
    (select p.id from public.profiles p where p.is_admin order by p.created_at limit 1)
  ) as id
)
insert into public.voice_rooms (kind, title, owner_id, max_members, voice_mode, audience, chat_open, closes_at, channel_position, is_test, is_afk)
select 'palco', 'Ausente', dono.id, 200, 'palco', 'todos', false, '2100-01-01T00:00:00Z', 100000, false, true
  from dono
 where dono.id is not null
   and not exists (select 1 from public.voice_rooms r where r.is_afk and not r.is_test);

insert into public.voice_room_members (room_id, user_id, role, joined_via)
select r.id, r.owner_id, 'dono', 'dono' from public.voice_rooms r where r.is_afk and not r.is_test
on conflict (room_id, user_id) do nothing;

-- 3. O contexto de uma pessoa numa sala (a 198) diz se a sala é o Ausente. O resto é igual.
create or replace function public.voice_room_access(p_room uuid, p_user uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_room public.voice_rooms;
begin
  select * into v_room from public.voice_rooms where id = p_room;
  if not found then
    return jsonb_build_object('room', null);
  end if;
  return jsonb_build_object(
    'room', jsonb_build_object('id', v_room.id, 'kind', v_room.kind, 'title', v_room.title, 'owner_id', v_room.owner_id,
              'status', v_room.status, 'closes_at', v_room.closes_at, 'max_members', v_room.max_members,
              'screen_policy', v_room.screen_policy, 'audience', v_room.audience, 'chat_open', v_room.chat_open,
              'is_test', v_room.is_test, 'voice_mode', v_room.voice_mode, 'channel_position', v_room.channel_position,
              'is_afk', v_room.is_afk),
    'settings', (select jsonb_build_object('cap_gb_30d', s.cap_gb_30d, 'video_max_kbps', s.video_max_kbps,
                   'palco_max_speakers', s.palco_max_speakers, 'party_screen_enabled', s.party_screen_enabled,
                   'usage_bytes_30d', s.usage_bytes_30d)
                   from public.voice_settings s where s.id = 1),
    'member', (select jsonb_build_object('role', m.role, 'status', m.status, 'muted', m.muted, 'force_muted', m.force_muted,
                 'hand_raised_at', m.hand_raised_at, 'last_seen_at', m.last_seen_at)
                 from public.voice_room_members m where m.room_id = p_room and m.user_id = p_user),
    'age_confirmed', exists (select 1 from public.user_age_confirmations c where c.user_id = p_user),
    'steam_linked', exists (select 1 from public.steam_links l where l.user_id = p_user),
    -- Mesma regra do middleware: banido, ou suspenso dentro do prazo; sem perfil, fecha.
    'account_blocked', coalesce((select p.behavior_status = 'banned'
                                   or (p.behavior_status = 'suspended' and coalesce(p.suspended_until > now(), false))
                                   from public.profiles p where p.id = p_user), true),
    'banned_by_owner', exists (select 1 from public.voice_bans b where b.owner_id = v_room.owner_id and b.user_id = p_user),
    'party_now', exists (select 1 from public.store_bookings bk
                          where bk.user_id = p_user and bk.is_test = v_room.is_test and bk.queue_state = 'na_party'),
    'battlepass', coalesce(public.battlepass_ativo(p_user, v_room.is_test), false),
    -- Lugares: quem está online agora (batimento nos últimos 30 s), sem contar a própria pessoa.
    'online_others', (select count(*) from public.voice_room_members m
                       where m.room_id = p_room and m.status = 'ativo' and m.user_id <> p_user
                         and m.last_seen_at > now() - interval '30 seconds'),
    'speakers', (select count(*) from public.voice_room_members m
                  where m.room_id = p_room and m.status = 'ativo' and m.role = 'falante')
  );
end;
$$;
revoke all on function public.voice_room_access(uuid, uuid) from public, anon, authenticated;
grant execute on function public.voice_room_access(uuid, uuid) to service_role;

-- 4. A lista de canais (a 207) marca o Ausente ('af') e só o traz a quem pede (p_ausente): o site publicado antes
--    deste código não sabe o que ele é, e o canal só aparece na árvore junto com o código que o trata.
drop function if exists public.voice_channel_list(boolean);
create or replace function public.voice_channel_list(p_is_test boolean, p_ausente boolean default false)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with canais as (
    select r.id, r.kind, r.title, r.slug, r.channel_position, r.voice_mode, r.audience, r.owner_id, r.chat_open, r.max_members,
           r.is_afk, r.created_at
      from public.voice_rooms r
     where r.channel_position is not null and r.status = 'aberta' and r.is_test = p_is_test and r.closes_at > now()
       and (p_ausente or not r.is_afk)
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
      'o', c.owner_id, 'c', c.chat_open, 'x', c.max_members, 'af', nullif(c.is_afk, false),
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
revoke all on function public.voice_channel_list(boolean, boolean) from public, anon, authenticated;
grant execute on function public.voice_channel_list(boolean, boolean) to service_role;

-- 5. A pessoa vai para o Ausente (R25), pedida pelo servidor depois dos 30 minutos sem voz: só a linha dela, só se
--    ela está agora (batimento nos últimos 30 s) num canal de voz da árvore, e só para o Ausente do mesmo ambiente.
--    O destino vai na linha dela no canal (moved_to, o caminho do R20): o estado comum leva por 60 s e o navegador
--    dela troca de canal sozinho. A mentoria e a party não têm lugar na lista e ficam de fora.
create or replace function public.voice_room_go_afk(p_room uuid, p_user uuid)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_origem public.voice_rooms;
  v_ausente uuid;
begin
  select * into v_origem from public.voice_rooms where id = p_room;
  if not found or v_origem.kind <> 'palco' or v_origem.channel_position is null or v_origem.is_afk
     or v_origem.status <> 'aberta' or v_origem.closes_at <= now() then
    return jsonb_build_object('ok', false, 'code', 'so_canal_de_voz');
  end if;
  select r.id into v_ausente from public.voice_rooms r
   where r.is_afk and r.is_test = v_origem.is_test and r.status = 'aberta' and r.closes_at > now();
  if v_ausente is null then
    return jsonb_build_object('ok', false, 'code', 'sem_ausente');
  end if;
  update public.voice_room_members m
     set moved_to = v_ausente, moved_at = now()
   where m.room_id = p_room and m.user_id = p_user and m.status = 'ativo'
     and m.last_seen_at > now() - interval '30 seconds';
  if not found then
    return jsonb_build_object('ok', false, 'code', 'fora_da_sala');
  end if;
  return jsonb_build_object('ok', true, 'ausente', v_ausente);
end;
$$;
revoke all on function public.voice_room_go_afk(uuid, uuid) from public, anon, authenticated;
grant execute on function public.voice_room_go_afk(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
