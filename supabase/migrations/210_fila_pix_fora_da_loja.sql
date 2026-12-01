-- 210_fila_pix_fora_da_loja.sql: o Pix que chega fora da loja (LivePix, Pix direto) vira saldo de partidas. O
-- PPA, em 01/12/2026: "Às vezes também tem usuários que mandam um Pix fora da loja... E eu gostaria de poder
-- registrar esses Pix também, para contabilizar saldo de partidas para eles." O PPA registra na mesa da fila a
-- pessoa, o valor que recebeu, quantas partidas ele vale, de onde veio e quando. Vira um pedido pago com o jeito
-- de pagamento 'pix_fora' (entra na receita do painel, na auditoria e no extrato como compra) e a reserva entra
-- na fila como a de uma compra do site, sem aviso de venda (quem registrou foi o próprio PPA). Doação não é
-- compra: partida dada de graça segue pela cortesia.
-- Spec: docs/loja/fila-da-party.md (decisão 31). Teste: scripts/seguranca/fila-da-party.sql (casos PF).

alter table public.store_orders drop constraint if exists store_orders_payment_method_check;
alter table public.store_orders add constraint store_orders_payment_method_check
  check (payment_method in ('pix', 'cartao', 'pix_fora'));

-- Definer para ler o e-mail da conta (auth.users); só a chave de serviço executa, e quem registra tem de ser admin.
create or replace function public.party_fila_registrar_pix_fora(
  p_user_id uuid,
  p_amount_cents integer,
  p_matches integer,
  p_origem text,
  p_paid_at timestamptz,
  p_is_test boolean,
  p_admin_id uuid,
  p_observacao text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.store_products%rowtype;
  v_variant uuid;
  v_live public.store_live_sessions%rowtype;
  v_nome text;
  v_email text;
  v_steam text;
  v_details jsonb;
  v_order uuid;
begin
  if p_matches is null or p_matches < 1 or p_matches > 20 then
    return null;
  end if;
  if p_amount_cents is null or p_amount_cents < 1 or p_amount_cents > 500000 then
    return null;
  end if;
  if p_origem is null or p_origem not in ('livepix', 'pix', 'outro') then
    return null;
  end if;
  if p_paid_at is null or p_paid_at > now() + interval '5 minutes' or p_paid_at < now() - interval '60 days' then
    return null;
  end if;
  if p_admin_id is null or not exists (select 1 from public.profiles where id = p_admin_id and is_admin) then
    return null;
  end if;
  select username into v_nome from public.profiles where id = p_user_id;
  if not found then
    return null;
  end if;
  select * into v_product from public.store_products where slug = 'vaga-na-party' and live_seat = 'party' limit 1;
  if not found then
    return null;
  end if;
  select id into v_variant from public.store_product_variants where product_id = v_product.id and active order by price_cents limit 1;
  select * into v_live from public.store_live_sessions where id = public.party_fila_live_atual(p_is_test);
  if v_variant is null or v_live.id is null then
    return null;
  end if;

  v_nome := coalesce(nullif(btrim(left(v_nome, 120)), ''), 'Jogador');
  if char_length(v_nome) < 2 then
    v_nome := 'Jogador';
  end if;
  select email into v_email from auth.users where id = p_user_id;
  select steam_id_64 into v_steam from public.steam_links where user_id = p_user_id limit 1;
  v_details := jsonb_build_object('origem', p_origem, 'registrado_por', p_admin_id,
                                  'observacao', nullif(btrim(left(coalesce(p_observacao, ''), 300)), ''));
  if v_steam is not null then
    v_details := v_details || jsonb_build_object('steam', 'https://steamcommunity.com/profiles/' || v_steam,
                                                 'dota_id', (v_steam::bigint - 76561197960265728)::text);
  end if;

  insert into public.store_orders (product_id, variant_id, product_title, variant_label, amount_cents, paid_amount_cents,
    quantity, user_id, buyer_name, buyer_email, details, payment_method, status, paid_at, checked_at, notified_at, is_test)
  values (v_product.id, v_variant, v_product.title,
          case when p_matches = 1 then '1 partida' else p_matches || ' partidas' end,
          p_amount_cents, p_amount_cents, p_matches, p_user_id, v_nome,
          coalesce(nullif(v_email, ''), 'sem-email@formuladota.com.br'), v_details, 'pix_fora', 'pago',
          p_paid_at, now(), now(), p_is_test)
  returning id into v_order;

  -- Confirmada na hora: o gatilho store_bookings_entra_na_fila põe na fila, como a compra do site.
  insert into public.store_bookings (order_id, user_id, source, product_id, kind, starts_at, ends_at, live_session_id, seats, status, is_test)
  values (v_order, p_user_id, 'pedido', v_product.id, 'live', v_live.starts_at, v_live.ends_at, v_live.id, p_matches, 'confirmado', p_is_test);
  return v_order;
end;
$$;

revoke all on function public.party_fila_registrar_pix_fora(uuid, integer, integer, text, timestamptz, boolean, uuid, text) from public, anon, authenticated;
grant execute on function public.party_fila_registrar_pix_fora(uuid, integer, integer, text, timestamptz, boolean, uuid, text) to service_role;
