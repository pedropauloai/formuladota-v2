-- Teste de regressão da reprodução do STRATZ (migration 217): a tabela party_match_stratz todo mundo lê e
-- só o servidor grava; o bucket stratz-reproducao é privado (só o servidor lê e grava os arquivos); e a
-- tabela recusa estado torto. Termina SEMPRE num erro proposital (RESULTADO: ...), então a transação
-- inteira volta e nada fica gravado. "servidor grava", "servidor grava e lê o arquivo", "visitante lê" e
-- "guardada certa aceita" são os controles positivos: sem a migration eles falham e o resultado sai vermelho.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/reproducao-stratz.sql 4 10
do $$
declare
  u uuid;
  adm uuid;
  rotulo text;
  n int;
  r text[] := '{}';
  -- IDs e nomes que nenhuma partida real usa.
  teste constant bigint := 1;
  invasao constant bigint := 2;
  balde constant text := 'stratz-reproducao';
  arquivo constant text := '1.json.gz';
begin
  select id into u from public.profiles p where not coalesce(p.is_admin, false) order by id limit 1;
  select id into adm from public.profiles p where p.is_admin order by id limit 1;
  if u is null or adm is null then raise exception 'RESULTADO: sem jogador ou admin de teste'; end if;

  select count(*) into n from pg_class where oid = to_regclass('public.party_match_stratz') and relrowsecurity;
  r := array_append(r, 'RLS ligada=' || case when n = 1 then 'ok' else 'FALHOU' end);
  select count(*) into n from storage.buckets where id = balde and not public;
  r := array_append(r, 'bucket privado=' || case when n = 1 then 'ok' else 'FALHOU' end);
  -- A trava do Supabase contra apagar direto no storage vale fora do teste; aqui quem decide é a RLS.
  perform set_config('storage.allow_delete_query', 'true', true);

  -- O servidor (service role, o do cron) grava a tabela e guarda o arquivo.
  set local role service_role;
  begin
    insert into public.party_match_stratz (dota_match_id, attempts, checked_at) values (teste, 1, now());
    update public.party_match_stratz set last_error = 'teste' where dota_match_id = teste;
    get diagnostics n = row_count;
    r := array_append(r, 'servidor grava=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'servidor grava=FALHOU');
  end;
  begin
    insert into storage.objects (bucket_id, name) values (balde, arquivo);
    select count(*) into n from storage.objects where bucket_id = balde and name = arquivo;
    r := array_append(r, 'servidor grava e lê o arquivo=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'servidor grava e lê o arquivo=FALHOU');
  end;
  reset role;

  -- Visitante, pessoa logada e admin: leem a tabela e nada mais (nem o admin grava; só o cron grava).
  foreach rotulo in array array['visitante', 'logado', 'admin'] loop
    if rotulo = 'visitante' then
      set local role anon;
    else
      set local role authenticated;
      perform set_config('request.jwt.claims',
        json_build_object('sub', case when rotulo = 'admin' then adm else u end, 'role', 'authenticated')::text, true);
    end if;
    begin
      select count(*) into n from public.party_match_stratz where dota_match_id = teste;
      r := array_append(r, rotulo || ' lê=' || case when n = 1 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' lê=FALHOU');
    end;
    begin
      insert into public.party_match_stratz (dota_match_id) values (invasao);
      r := array_append(r, rotulo || ' não grava=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não grava=ok');
    end;
    begin
      update public.party_match_stratz set attempts = 0 where dota_match_id = teste;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não altera=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não altera=ok');
    end;
    begin
      delete from public.party_match_stratz where dota_match_id = teste;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não apaga=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não apaga=ok');
    end;
    begin
      select count(*) into n from storage.objects where bucket_id = balde;
      r := array_append(r, rotulo || ' não vê arquivo=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não vê arquivo=ok');
    end;
    begin
      insert into storage.objects (bucket_id, name) values (balde, '2.json.gz');
      r := array_append(r, rotulo || ' não guarda arquivo=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não guarda arquivo=ok');
    end;
    begin
      update storage.objects set name = '3.json.gz' where bucket_id = balde and name = arquivo;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não troca arquivo=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não troca arquivo=ok');
    end;
    begin
      delete from storage.objects where bucket_id = balde and name = arquivo;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não apaga arquivo=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não apaga arquivo=ok');
    end;
    reset role;
  end loop;

  -- A tabela aceita a partida guardada direito e recusa estado torto, venha de onde vier.
  begin
    insert into public.party_match_stratz
      (dota_match_id, fetched_at, storage_path, gzip_bytes, json_bytes, duration_seconds, positions, positions_total)
    values (11, now(), '11.json.gz', 130000, 800000, 3239, '[{"player_slot": 0, "hero_id": 34, "positions": 1054}]', 1054);
    r := array_append(r, 'guardada certa aceita=ok');
  exception when others then
    r := array_append(r, 'guardada certa aceita=FALHOU');
  end;
  begin
    insert into public.party_match_stratz (dota_match_id) values (0);
    r := array_append(r, 'ID zero recusado=FALHOU');
  exception
    when check_violation then r := array_append(r, 'ID zero recusado=ok');
    when others then r := array_append(r, 'ID zero recusado=FALHOU');
  end;
  begin
    insert into public.party_match_stratz (dota_match_id, fetched_at) values (3, now());
    r := array_append(r, 'guardada sem arquivo recusada=FALHOU');
  exception
    when check_violation then r := array_append(r, 'guardada sem arquivo recusada=ok');
    when others then r := array_append(r, 'guardada sem arquivo recusada=FALHOU');
  end;
  begin
    insert into public.party_match_stratz
      (dota_match_id, fetched_at, storage_path, gzip_bytes, json_bytes, duration_seconds, positions, positions_total)
    values (4, now(), '5.json.gz', 1, 1, 1, '[]', 0);
    r := array_append(r, 'arquivo de outra partida recusado=FALHOU');
  exception
    when check_violation then r := array_append(r, 'arquivo de outra partida recusado=ok');
    when others then r := array_append(r, 'arquivo de outra partida recusado=FALHOU');
  end;
  begin
    insert into public.party_match_stratz (dota_match_id, fetched_at, storage_path, gzip_bytes, json_bytes, duration_seconds)
    values (6, now(), '6.json.gz', 1, 1, 1);
    r := array_append(r, 'guardada sem resumo recusada=FALHOU');
  exception
    when check_violation then r := array_append(r, 'guardada sem resumo recusada=ok');
    when others then r := array_append(r, 'guardada sem resumo recusada=FALHOU');
  end;
  begin
    insert into public.party_match_stratz
      (dota_match_id, fetched_at, storage_path, gzip_bytes, json_bytes, duration_seconds, positions, positions_total, gave_up_at)
    values (7, now(), '7.json.gz', 1, 1, 1, '[]', 0, now());
    r := array_append(r, 'guardada e desistida recusada=FALHOU');
  exception
    when check_violation then r := array_append(r, 'guardada e desistida recusada=ok');
    when others then r := array_append(r, 'guardada e desistida recusada=FALHOU');
  end;
  begin
    insert into public.party_match_stratz (dota_match_id, attempts) values (8, -1);
    r := array_append(r, 'tentativas negativas recusadas=FALHOU');
  exception
    when check_violation then r := array_append(r, 'tentativas negativas recusadas=ok');
    when others then r := array_append(r, 'tentativas negativas recusadas=FALHOU');
  end;
  begin
    insert into public.party_match_stratz (dota_match_id, positions) values (9, '{"player_slot": 0}');
    r := array_append(r, 'resumo que não é lista recusado=FALHOU');
  exception
    when check_violation then r := array_append(r, 'resumo que não é lista recusado=ok');
    when others then r := array_append(r, 'resumo que não é lista recusado=FALHOU');
  end;
  begin
    insert into public.party_match_stratz (dota_match_id, last_error) values (10, repeat('x', 301));
    r := array_append(r, 'motivo longo recusado=FALHOU');
  exception
    when check_violation then r := array_append(r, 'motivo longo recusado=ok');
    when others then r := array_append(r, 'motivo longo recusado=FALHOU');
  end;

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
