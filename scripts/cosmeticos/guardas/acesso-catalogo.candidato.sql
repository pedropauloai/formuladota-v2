-- CANDIDATO. Fora de supabase/migrations. Só PostgreSQL descartável.
begin;
do $$
begin
  if current_setting('lab.cosmeticos', true) is distinct from '1' then
    raise exception 'ensaio de cosméticos: execução fora do laboratório';
  end if;
end $$;

-- Preserva a possibilidade de troca dos itens conhecidos, não seu estado futuro.
-- Linhas novas, ainda que de mérito, não ganham preço até decisão explícita.
alter table public.cosmetics add column troca_shards boolean not null default false;
comment on column public.cosmetics.troca_shards is
  'Permissão de troca por Shards: só item ativo e de mérito, com autorização explícita.';

update public.cosmetics
set troca_shards = true
where active and requirement->>'kind' = 'merito' and slug in (
  'badge_doutrinado', 'badge_mistico',
  'bg_dota_03', 'bg_dota_04', 'bg_dota_05', 'bg_dota_06', 'bg_dota_07', 'bg_dota_08',
  'frame_brand', 'frame_gold', 'frame_mystic',
  'ring_fx_arcane', 'ring_fx_aurora', 'ring_fx_electric', 'ring_fx_ember', 'ring_fx_inferno', 'ring_fx_pulse',
  'ring_tier_aprendiz', 'ring_tier_as', 'ring_tier_lendario', 'ring_tier_mistico', 'ring_tier_novato', 'ring_tier_piloto',
  'smoke_ember', 'smoke_mystic', 'theme_css_dire', 'theme_css_immortal'
);

do $$
begin
  if exists (select 1 from public.cosmetics where active and requirement->>'kind' = 'merito' and not troca_shards) then
    raise exception 'cosmético legado fora da lista revisada; confirmar escopo sem alterar a oferta atual';
  end if;
  if exists (
    select 1 from public.user_equipped e join public.cosmetics c on c.id = e.cosmetic_id
    where not c.active
      and not exists (select 1 from public.user_cosmetics p where p.user_id = e.user_id and p.cosmetic_id = c.id)
  ) then
    raise exception 'equipamento legado inativo sem posse registrada; revisar a preservação antes da mudança';
  end if;
end $$;

-- A policy de visitante não precisa de acesso à tabela de posse. A segunda só vale logado.
alter policy "cosmetics public read" on public.cosmetics using (active);
create policy "cosmetics own inactive read" on public.cosmetics
for select to authenticated
using (not active and exists (
  select 1 from public.user_cosmetics p
  where p.cosmetic_id = cosmetics.id and p.user_id = (select auth.uid())
));

-- O perfil já é público. Retorna apenas o visual equipado, nunca catálogo inativo ou inventário.
-- Mantém a apresentação da peça arquivada possuída; protege contra vínculo inválido ao slot.
create function public.visual_cosmetico_equipado(p_user_id uuid)
returns table(slot text, asset_ref jsonb)
language sql stable security definer
set search_path = ''
as $$
  select e.slot, c.asset_ref
  from public.user_equipped e join public.cosmetics c on c.id = e.cosmetic_id and c.slot = e.slot
  where e.user_id = p_user_id
    and e.slot in ('ring','frame','smoke','badge','profile_theme')
    and (c.active or exists (
      select 1 from public.user_cosmetics p where p.user_id = e.user_id and p.cosmetic_id = c.id
    ));
$$;

revoke all on function public.visual_cosmetico_equipado(uuid) from public, anon, authenticated;
grant execute on function public.visual_cosmetico_equipado(uuid) to anon, authenticated;

-- Preço e transação da 224 preservados; a permissão vem antes do débito, nunca do cliente.
create or replace function public.shards_trocar_por_cosmetico(p_user_id uuid, p_cosmetic_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
  v_preco integer;
  v_nivel integer;
  v_saldo integer;
  v_res jsonb;
begin
  select id, name, rarity, requirement into v_item from public.cosmetics where id = p_cosmetic_id and active and troca_shards for share;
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

-- Equipagem da 224; novo caso: inativo somente com posse materializada.
create or replace function public.equip_cosmetic(p_cosmetic_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me        uuid := auth.uid();
  v_slot      text;
  v_active    boolean;
  v_req       jsonb;
  v_kind      text;
  v_owns      boolean;
  v_level     int;
  v_min_level int;
  v_need_tier text;
begin
  if v_me is null then raise exception 'não autenticado'; end if;

  select slot, active, requirement into v_slot, v_active, v_req
  from public.cosmetics where id = p_cosmetic_id for share;
  if v_slot is null then raise exception 'cosmético inexistente'; end if;

  v_kind := coalesce(v_req->>'kind', '');
  select exists(select 1 from public.user_cosmetics
                where user_id = v_me and cosmetic_id = p_cosmetic_id) into v_owns;

  if not v_active and not v_owns then raise exception 'cosmético inexistente'; end if;
  if not v_owns and v_kind not in ('free', 'merito') then raise exception 'cosmético não possuído'; end if;

  if v_kind = 'merito' and not v_owns then
    select coalesce(current_level, 1) into v_level
    from public.user_levels where user_id = v_me;
    if v_level is null then v_level := 1; end if;

    v_min_level := nullif(v_req->>'minLevel', '')::int;
    if v_min_level is not null and v_level < v_min_level then
      raise exception 'nível insuficiente pro cosmético';
    end if;

    v_need_tier := v_req->>'tier';
    if v_need_tier is not null
       and public.fd_tier_rank(public.fd_tier_for_level(v_level)) < public.fd_tier_rank(v_need_tier) then
      raise exception 'tier insuficiente pro cosmético';
    end if;
  end if;

  insert into public.user_equipped (user_id, slot, cosmetic_id)
  values (v_me, v_slot, p_cosmetic_id)
  on conflict (user_id, slot) do update
    set cosmetic_id = excluded.cosmetic_id, equipped_at = now();
end;
$$;
revoke all on function public.equip_cosmetic(uuid) from public, anon;
grant execute on function public.equip_cosmetic(uuid) to authenticated;
commit;
