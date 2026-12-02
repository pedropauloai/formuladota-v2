-- 218_progresso_extrato.sql: o extrato de XP e Shards e a porta única de entrada do progresso.
-- Progressão nova (decisão do PPA em 01/12/2026): ficam na tela o Nível (XP), os Shards (a moeda, R$ 1 = 100
-- Shards) e a medalha da Valve. Cada crédito ou débito de XP e Shards vira uma linha do extrato com origem e
-- chave únicas, então a mesma chave concede uma vez só. A recompensa de subir de nível também é linha do
-- extrato, uma por (pessoa, nível): se um reembolso tira o XP que levou a pessoa ao nível, a recompensa volta
-- junto, e não sobra Shard de graça. Os saldos de hoje continuam: cada conta ganha a linha "saldo anterior"
-- com o XP e os Shards que já tinha, e os níveis que ela já alcançou nascem pagos (a escada antiga pagou),
-- sem crédito novo. Daqui em diante o extrato de cada conta soma o saldo dela.
-- Aditiva: o que está no ar segue funcionando. O fechamento de user_levels vem na 219; a economia (partida
-- na party, compra, marcos e o retroativo), na 220. Teste: scripts/seguranca/progressao.sql.

-- 1. O extrato: uma linha por crédito ou débito.
create table if not exists public.progresso_extrato (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  xp integer not null default 0,
  shards integer not null default 0,
  origem text not null,
  chave text not null,
  descricao text not null,
  -- Só nas linhas da recompensa de nível: o nível pago (ou estornado).
  nivel smallint,
  criado_em timestamptz not null default now(),
  constraint progresso_extrato_origem_check check (origem in (
    'saldo_anterior', 'nivel', 'nivel_estorno', 'party', 'compra', 'reembolso', 'marco', 'quiz', 'legado'
  )),
  constraint progresso_extrato_chave_check check (char_length(chave) between 1 and 200),
  constraint progresso_extrato_descricao_check check (char_length(descricao) between 1 and 200),
  constraint progresso_extrato_nivel_check check ((origem in ('nivel', 'nivel_estorno')) = (nivel is not null)),
  -- Linha sem valor só a do nível que nasce pago (o nível que a escada antiga ou o quiz já deram).
  constraint progresso_extrato_valor_check check (xp <> 0 or shards <> 0 or origem = 'nivel'),
  constraint progresso_extrato_chave_unica unique (origem, chave)
);
create index if not exists progresso_extrato_pessoa_idx on public.progresso_extrato (user_id, criado_em desc, id desc);
create index if not exists progresso_extrato_nivel_idx on public.progresso_extrato (user_id, nivel) where nivel is not null;

-- O dono lê as próprias linhas; ninguém grava pelo cliente (só a conceder_progresso, como dona da tabela).
alter table public.progresso_extrato enable row level security;
revoke all on public.progresso_extrato from public, anon, authenticated;
grant select on public.progresso_extrato to authenticated;
drop policy if exists progresso_extrato_le_o_proprio on public.progresso_extrato;
create policy progresso_extrato_le_o_proprio on public.progresso_extrato
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- 2. Nível de um total de XP: o maior nível cujo XP acumulado a pessoa alcançou (o nível 1 começa no zero).
create or replace function public.progresso_nivel_do_xp(p_xp integer)
returns integer
language sql
stable
set search_path = public
as $$
  select coalesce(max(t.level), 1)::integer
    from public.level_thresholds t
   where t.level >= 2 and t.total_xp <= coalesce(p_xp, 0);
$$;

revoke all on function public.progresso_nivel_do_xp(integer) from public, anon, authenticated;
grant execute on function public.progresso_nivel_do_xp(integer) to service_role;

-- 3. A porta única: concede XP e Shards uma vez por (origem, chave), sobe ou desce o nível pelo XP e acerta a
--    recompensa de cada nível cruzado. Só o servidor (service role) e os gatilhos chamam.
--    Recompensa de nível: o estado de (pessoa, nível) é o número de linhas "nivel" menos o de "nivel_estorno".
--    Subiu e o nível não está pago: paga shards_reward (o quiz, como antes, não paga: a linha nasce sem valor).
--    Desceu (reembolso) e o nível foi pago com Shards: estorna o mesmo valor. Nível que nasceu pago sem
--    crédito (escada antiga, quiz) nunca é estornado nem pago de novo.
create or replace function public.conceder_progresso(
  p_user_id uuid,
  p_xp integer,
  p_shards integer,
  p_origem text,
  p_chave text,
  p_descricao text,
  p_quando timestamptz default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quando timestamptz := coalesce(p_quando, now());
  v_xp_delta integer := coalesce(p_xp, 0);
  v_shards integer := coalesce(p_shards, 0);
  v_id bigint;
  v_nivel_antes integer;
  v_xp_antes integer;
  v_xp integer;
  v_nivel integer;
  v_nivel_shards integer := 0;
  v_l integer;
  v_estado integer;
  v_ultimo integer;
  v_premio integer;
  v_seq integer;
  v_base integer;
begin
  if p_user_id is null or nullif(btrim(p_chave), '') is null or nullif(btrim(p_descricao), '') is null then
    raise exception 'conceder_progresso: faltam a pessoa, a chave ou a descrição';
  end if;
  if p_origem in ('saldo_anterior', 'nivel', 'nivel_estorno') then
    raise exception 'conceder_progresso: a origem % é escrita só pelo próprio extrato', p_origem;
  end if;
  if v_shards < 0 then
    raise exception 'conceder_progresso: débito de Shards não entra por aqui';
  end if;
  if v_xp_delta = 0 and v_shards = 0 then
    raise exception 'conceder_progresso: nada a conceder';
  end if;

  -- A linha da pessoa fica travada até o fim: duas concessões ao mesmo tempo não pagam o mesmo nível.
  insert into public.user_levels (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select current_level, total_xp_earned into v_nivel_antes, v_xp_antes
    from public.user_levels where user_id = p_user_id
     for update;

  insert into public.progresso_extrato (user_id, xp, shards, origem, chave, descricao, criado_em)
  values (p_user_id, v_xp_delta, v_shards, p_origem, p_chave, left(p_descricao, 200), v_quando)
  on conflict (origem, chave) do nothing
  returning id into v_id;
  if v_id is null then
    return jsonb_build_object('concedido', false, 'nivel', v_nivel_antes, 'nivel_antes', v_nivel_antes, 'subiu', false);
  end if;

  -- Nunca abaixo de zero (o reembolso só tira o XP que a compra deu).
  v_xp := greatest(0, v_xp_antes + v_xp_delta);
  v_nivel := public.progresso_nivel_do_xp(v_xp);

  if v_nivel > v_nivel_antes then
    for v_l in v_nivel_antes + 1 .. v_nivel loop
      select count(*) filter (where e.origem = 'nivel') - count(*) filter (where e.origem = 'nivel_estorno')
        into v_estado
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l;
      continue when v_estado > 0;
      v_premio := case when p_origem = 'quiz' then 0
                       else coalesce((select t.shards_reward from public.level_thresholds t where t.level = v_l), 0) end;
      select count(*) + 1 into v_seq
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l and e.origem = 'nivel';
      insert into public.progresso_extrato (user_id, shards, origem, chave, descricao, nivel, criado_em)
      values (p_user_id, v_premio, 'nivel', p_user_id || ':' || v_l || ':' || v_seq, 'Nível ' || v_l, v_l, v_quando);
      v_nivel_shards := v_nivel_shards + v_premio;
    end loop;
  elsif v_nivel < v_nivel_antes then
    for v_l in v_nivel + 1 .. v_nivel_antes loop
      select count(*) filter (where e.origem = 'nivel') - count(*) filter (where e.origem = 'nivel_estorno')
        into v_estado
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l;
      continue when v_estado <= 0;
      select e.shards into v_ultimo
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l and e.origem = 'nivel'
       order by e.id desc
       limit 1;
      continue when coalesce(v_ultimo, 0) <= 0;
      select count(*) + 1 into v_seq
        from public.progresso_extrato e
       where e.user_id = p_user_id and e.nivel = v_l and e.origem = 'nivel_estorno';
      insert into public.progresso_extrato (user_id, shards, origem, chave, descricao, nivel, criado_em)
      values (p_user_id, -v_ultimo, 'nivel_estorno', p_user_id || ':' || v_l || ':' || v_seq, 'Nível ' || v_l, v_l, v_quando);
      v_nivel_shards := v_nivel_shards - v_ultimo;
    end loop;
  end if;

  -- current_xp segue a conta antiga da award_xp (o site lê o total).
  select t.total_xp - t.xp_required into v_base from public.level_thresholds t where t.level = v_nivel;
  update public.user_levels set
    current_level = v_nivel,
    current_xp = v_xp - coalesce(v_base, 0),
    total_xp_earned = v_xp,
    current_shards = current_shards + v_shards + v_nivel_shards,
    total_shards_earned = total_shards_earned + v_shards + v_nivel_shards,
    updated_at = now()
  where user_id = p_user_id;

  return jsonb_build_object(
    'concedido', true,
    'nivel', v_nivel,
    'nivel_antes', v_nivel_antes,
    'subiu', v_nivel > v_nivel_antes,
    'xp_total', v_xp,
    'shards', (select ul.current_shards from public.user_levels ul where ul.user_id = p_user_id)
  );
end;
$$;

revoke all on function public.conceder_progresso(uuid, integer, integer, text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.conceder_progresso(uuid, integer, integer, text, text, text, timestamptz) to service_role;

-- 4. O próprio progresso de quem está logado (nível, XP e Shards). O saldo de outra pessoa não sai daqui.
create or replace function public.meu_progresso()
returns table (nivel integer, xp_total integer, shards integer)
language sql
stable
security definer
set search_path = public
as $$
  select ul.current_level, ul.total_xp_earned, ul.current_shards
    from public.user_levels ul
   where ul.user_id = (select auth.uid());
$$;

revoke all on function public.meu_progresso() from public, anon;
grant execute on function public.meu_progresso() to authenticated, service_role;

-- 5. Os caminhos antigos de XP passam pela porta nova, para o extrato somar o saldo. award_xp (gatilhos das
--    salas, conquistas e torneios, hoje parados) vira "legado", uma vez por evento. O XP do quiz continua
--    sem a recompensa de nível; a função antiga sai do alcance do usuário na 219 (o site novo concede pelo
--    servidor, uma vez por pergunta).
create or replace function public.award_xp(
  p_user_id uuid,
  p_amount integer,
  p_source text,
  p_metadata jsonb default '{}'::jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(p_amount, 0) = 0 then
    return;
  end if;
  perform public.conceder_progresso(
    p_user_id, p_amount, 0, 'legado',
    coalesce(p_source, 'xp') || ':' || p_user_id || ':' || md5(coalesce(p_metadata, '{}'::jsonb)::text),
    case p_source
      when 'match_completed' then 'Partida concluída'
      when 'badge_earned' then 'Conquista'
      when 'tournament_register' then 'Inscrição em torneio'
      else 'XP'
    end
  );
end;
$$;

revoke all on function public.award_xp(uuid, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.award_xp(uuid, integer, text, jsonb) to service_role;

create or replace function public.grant_doctrine_question_xp()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_res jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  v_res := public.conceder_progresso(v_uid, 22, 0, 'quiz', v_uid || ':' || gen_random_uuid(), 'Pergunta do quiz');
  return jsonb_build_object(
    'level', (v_res->>'nivel')::integer,
    'total_xp', (v_res->>'xp_total')::integer,
    'leveled_up', coalesce((v_res->>'subiu')::boolean, false)
  );
end;
$$;

-- 6. Os saldos de hoje entram no extrato: o XP e os Shards que cada conta já tem, e cada nível que ela já
--    alcançou nasce pago, sem crédito novo (a escada antiga já pagou até ele).
insert into public.progresso_extrato (user_id, xp, shards, origem, chave, descricao, criado_em)
select ul.user_id, ul.total_xp_earned, ul.current_shards, 'saldo_anterior', ul.user_id::text,
       'Saldo de antes do extrato', coalesce(ul.updated_at, now())
  from public.user_levels ul
 where ul.total_xp_earned <> 0 or ul.current_shards <> 0
on conflict (origem, chave) do nothing;

insert into public.progresso_extrato (user_id, shards, origem, chave, descricao, nivel, criado_em)
select ul.user_id, 0, 'nivel', ul.user_id || ':' || l.nivel || ':1', 'Nível ' || l.nivel, l.nivel,
       coalesce(ul.updated_at, now())
  from public.user_levels ul
  cross join lateral generate_series(2, ul.current_level) as l(nivel)
 where ul.current_level >= 2
on conflict (origem, chave) do nothing;
