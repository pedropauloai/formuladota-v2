-- License pairing is server-only. Neither raw pairing codes nor bearer tokens are stored.
create table public.overlay_device_codes (
  device_hash text primary key check (device_hash ~ '^[0-9a-f]{64}$'),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);
create index overlay_device_codes_expiry on public.overlay_device_codes(expires_at);
create unique index overlay_device_codes_approved_user on public.overlay_device_codes(user_id) where user_id is not null;

create table public.overlay_device_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null
);
alter table public.overlay_device_codes enable row level security;
alter table public.overlay_device_sessions enable row level security;
revoke all on public.overlay_device_codes, public.overlay_device_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.overlay_device_codes, public.overlay_device_sessions to service_role;

create function public.overlay_device_approve(p_code_hash text, p_user_id uuid)
returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  target_hash text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 7764));
  select device_hash into target_hash
  from public.overlay_device_codes
  where code_hash = p_code_hash and user_id is null and expires_at > pg_catalog.now()
  for update;
  if not found then return false; end if;

  delete from public.overlay_device_codes where user_id = p_user_id;
  update public.overlay_device_codes set user_id = p_user_id where device_hash = target_hash;
  return true;
end;
$$;

create function public.overlay_device_redeem(p_device_hash text, p_token_hash text)
returns text
language plpgsql security invoker set search_path = '' as $$
declare
  target_user uuid;
begin
  select user_id into target_user from public.overlay_device_codes
  where device_hash = p_device_hash and expires_at > pg_catalog.now();
  if not found then return 'expired'; end if;
  if target_user is null then return 'pending'; end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_user::text, 7764));
  -- Recheck after taking the account lock: concurrent/replaced polls must not issue a token.
  delete from public.overlay_device_codes
  where device_hash = p_device_hash and user_id = target_user and expires_at > pg_catalog.now();
  if not found then return 'expired'; end if;

  insert into public.overlay_device_sessions(user_id, token_hash, expires_at)
  values (target_user, p_token_hash, pg_catalog.now() + interval '30 days')
  on conflict (user_id) do update set token_hash=excluded.token_hash, expires_at=excluded.expires_at;
  return 'approved';
end;
$$;

revoke all on function public.overlay_device_approve(text,uuid) from public, anon, authenticated;
revoke all on function public.overlay_device_redeem(text,text) from public, anon, authenticated;
grant execute on function public.overlay_device_approve(text,uuid) to service_role;
grant execute on function public.overlay_device_redeem(text,text) to service_role;
