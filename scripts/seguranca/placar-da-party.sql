-- Teste de regressão do cache do placar das partidas com a galera (migration 214, party_match_raw): todo
-- mundo lê, só o servidor grava, e a tabela recusa dado torto. Termina SEMPRE num erro proposital
-- (RESULTADO: ...), então a transação inteira volta e nada fica gravado.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql.mjs nyvbfdsxjpiwgdroptdi file scripts/seguranca/placar-da-party.sql
do $$
declare
  u uuid;
  adm uuid;
  quem uuid;
  rotulo text;
  n int;
  r text[] := '{}';
  -- IDs que nenhuma partida real usa.
  teste constant bigint := 1;
  invasao constant bigint := 2;
begin
  select id into u from public.profiles p where not coalesce(p.is_admin, false) order by id limit 1;
  select id into adm from public.profiles p where p.is_admin order by id limit 1;
  if u is null or adm is null then raise exception 'RESULTADO: sem jogador ou admin de teste'; end if;

  select count(*) into n from pg_class where oid = 'public.party_match_raw'::regclass and relrowsecurity;
  r := array_append(r, 'RLS ligada=' || case when n = 1 then 'ok' else 'FALHOU' end);

  -- O servidor (service role, o do cron) grava e altera.
  set local role service_role;
  begin
    insert into public.party_match_raw (dota_match_id, data, parsed) values (teste, '{"match_id": 1}', true);
    update public.party_match_raw set checked_at = now() where dota_match_id = teste;
    get diagnostics n = row_count;
    r := array_append(r, 'servidor grava=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'servidor grava=FALHOU');
  end;
  reset role;

  -- Visitante: lê o placar, não grava, não altera, não apaga.
  set local role anon;
  begin
    select count(*) into n from public.party_match_raw where dota_match_id = teste;
    r := array_append(r, 'visitante lê=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'visitante lê=FALHOU');
  end;
  begin
    insert into public.party_match_raw (dota_match_id) values (invasao);
    r := array_append(r, 'visitante não grava=FALHOU');
  exception when others then
    r := array_append(r, 'visitante não grava=ok');
  end;
  begin
    update public.party_match_raw set parsed = false where dota_match_id = teste;
    get diagnostics n = row_count;
    r := array_append(r, 'visitante não altera=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'visitante não altera=ok');
  end;
  begin
    delete from public.party_match_raw where dota_match_id = teste;
    get diagnostics n = row_count;
    r := array_append(r, 'visitante não apaga=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'visitante não apaga=ok');
  end;
  reset role;

  -- Pessoa logada e admin: leem, e nem o admin grava (só o cron grava).
  foreach quem in array array[u, adm] loop
    rotulo := case when quem = adm then 'admin' else 'logado' end;
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', quem, 'role', 'authenticated')::text, true);
    begin
      select count(*) into n from public.party_match_raw where dota_match_id = teste;
      r := array_append(r, rotulo || ' lê=' || case when n = 1 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' lê=FALHOU');
    end;
    begin
      insert into public.party_match_raw (dota_match_id) values (invasao);
      r := array_append(r, rotulo || ' não grava=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não grava=ok');
    end;
    begin
      update public.party_match_raw set data = '{"match_id": 2}' where dota_match_id = teste;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não altera=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não altera=ok');
    end;
    begin
      delete from public.party_match_raw where dota_match_id = teste;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não apaga=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não apaga=ok');
    end;
    reset role;
  end loop;

  -- A tabela recusa dado torto, venha de onde vier.
  begin
    insert into public.party_match_raw (dota_match_id) values (0);
    r := array_append(r, 'ID zero recusado=FALHOU');
  exception when check_violation then
    r := array_append(r, 'ID zero recusado=ok');
  end;
  begin
    insert into public.party_match_raw (dota_match_id, parsed) values (3, true);
    r := array_append(r, 'analisada sem dado recusada=FALHOU');
  exception when check_violation then
    r := array_append(r, 'analisada sem dado recusada=ok');
  end;
  begin
    insert into public.party_match_raw (dota_match_id, data) values (4, '[1, 2]');
    r := array_append(r, 'dado que não é objeto recusado=FALHOU');
  exception when check_violation then
    r := array_append(r, 'dado que não é objeto recusado=ok');
  end;
  begin
    insert into public.party_match_raw (dota_match_id, parse_requests) values (5, -1);
    r := array_append(r, 'pedidos negativos recusados=FALHOU');
  exception when check_violation then
    r := array_append(r, 'pedidos negativos recusados=ok');
  end;

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
