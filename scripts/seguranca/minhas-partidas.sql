-- Teste de regressão de Minhas partidas e do Relatório FORMULADOTA (migration 227): ranked_partidas e o bucket
-- ranked-partidas só o servidor lê e grava; minhas_partidas, minhas_partidas_conta e relatorios_partida, cada um lê só
-- as suas linhas e ninguém grava pelo navegador; o banco recusa dado torto e um segundo relatório grátis; a chave nasce
-- desligada. Termina SEMPRE num erro proposital (RESULTADO: ...), então a transação inteira volta e nada fica gravado.
-- "servidor grava", "servidor grava e lê o arquivo", "dono lê" e "guardado certo aceito" são os controles positivos:
-- sem a migration eles falham e o resultado sai vermelho.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/minhas-partidas.sql 4 10
do $$
declare
  dono uuid;
  outro uuid;
  rotulo text;
  quem uuid;
  n int;
  m int;
  r text[] := '{}';
  -- IDs e nomes que nenhuma partida real usa.
  teste constant bigint := 1;
  balde constant text := 'ranked-partidas';
  arquivo constant text := '1.json.gz';
  rel constant jsonb := '{"versao": 1}';
begin
  select id into dono from public.profiles p where not coalesce(p.is_admin, false) order by id limit 1;
  select id into outro from public.profiles p where p.is_admin order by id limit 1;
  if dono is null or outro is null then raise exception 'RESULTADO: sem jogador ou admin de teste'; end if;

  select count(*) into n from pg_class
   where oid in (to_regclass('public.ranked_partidas'), to_regclass('public.minhas_partidas'),
                 to_regclass('public.minhas_partidas_conta'), to_regclass('public.relatorios_partida'))
     and relrowsecurity;
  r := array_append(r, 'RLS ligada nas 4 tabelas=' || case when n = 4 then 'ok' else 'FALHOU' end);
  select count(*) into n from storage.buckets where id = balde and not public;
  r := array_append(r, 'bucket privado=' || case when n = 1 then 'ok' else 'FALHOU' end);
  select count(*) into n from public.feature_flags where key = 'minhas_partidas' and not enabled;
  r := array_append(r, 'chave nasce desligada=' || case when n = 1 then 'ok' else 'FALHOU' end);
  -- A trava do Supabase contra apagar direto no storage vale fora do teste; aqui quem decide é a RLS.
  perform set_config('storage.allow_delete_query', 'true', true);

  -- O servidor (service role: o cron e as ações da página) grava as quatro tabelas e guarda o arquivo.
  set local role service_role;
  begin
    insert into public.ranked_partidas (dota_match_id, start_time, duration_s, storage_path, gzip_bytes, fetched_at, parsed, checked_at)
    values (teste, now(), 3000, '1.json.gz', 70000, now(), true, now());
    insert into public.minhas_partidas (user_id, dota_match_id, account_id, player_slot, hero_id, vitoria, inicio, duracao_s, posicao, funcao, nota, analisada)
    values (dono, teste, 1667196039, 0, 34, true, now(), 3000, 1, 'core', 0.7, true);
    insert into public.minhas_partidas_conta (user_id, account_id, listed_at) values (dono, 1667196039, now());
    insert into public.relatorios_partida (user_id, dota_match_id, fonte, versao, completo, gratis, relatorio)
    values (dono, teste, 'ranked', 1, true, true, rel);
    update public.minhas_partidas set nota = 0.8 where user_id = dono and dota_match_id = teste;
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

  -- O dono lê as suas linhas (menos ranked_partidas e o arquivo, que só o servidor lê); o outro, nada do dono.
  foreach quem in array array[dono, outro] loop
    rotulo := case when quem = dono then 'dono' else 'outro' end;
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', quem, 'role', 'authenticated')::text, true);
    begin
      select (select count(*) from public.minhas_partidas where dota_match_id = teste)
           + (select count(*) from public.minhas_partidas_conta where user_id = dono)
           + (select count(*) from public.relatorios_partida where dota_match_id = teste) into n;
      r := array_append(r, rotulo || ' lê=' || case when n = (case when quem = dono then 3 else 0 end) then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' lê=FALHOU');
    end;
    reset role;
  end loop;

  -- Visitante, dono e outro: não leem ranked_partidas nem o arquivo, e não gravam, alteram nem apagam nada.
  foreach rotulo in array array['visitante', 'dono', 'outro'] loop
    if rotulo = 'visitante' then
      set local role anon;
    else
      set local role authenticated;
      perform set_config('request.jwt.claims',
        json_build_object('sub', case when rotulo = 'dono' then dono else outro end, 'role', 'authenticated')::text, true);
    end if;
    begin
      select count(*) into n from public.ranked_partidas;
      r := array_append(r, rotulo || ' não lê ranked_partidas=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não lê ranked_partidas=ok');
    end;
    begin
      select count(*) into n from storage.objects where bucket_id = balde;
      r := array_append(r, rotulo || ' não vê arquivo=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não vê arquivo=ok');
    end;
    begin
      insert into public.ranked_partidas (dota_match_id) values (2);
      r := array_append(r, rotulo || ' não grava ranked_partidas=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não grava ranked_partidas=ok');
    end;
    begin
      insert into public.minhas_partidas (user_id, dota_match_id, account_id, player_slot, hero_id, inicio, duracao_s)
      values (coalesce((select auth.uid()), dono), teste, 5, 0, 1, now(), 100);
      r := array_append(r, rotulo || ' não grava minhas_partidas=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não grava minhas_partidas=ok');
    end;
    begin
      insert into public.relatorios_partida (user_id, dota_match_id, fonte, versao, completo, relatorio)
      values (coalesce((select auth.uid()), dono), 3, 'liga', 1, true, rel);
      r := array_append(r, rotulo || ' não grava relatório=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não grava relatório=ok');
    end;
    begin
      insert into public.minhas_partidas_conta (user_id, account_id) values (coalesce((select auth.uid()), dono), 5);
      r := array_append(r, rotulo || ' não grava conta=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não grava conta=ok');
    end;
    begin
      update public.minhas_partidas set nota = 0 where dota_match_id = teste;
      get diagnostics n = row_count;
      update public.relatorios_partida set gratis = false where dota_match_id = teste;
      get diagnostics m = row_count;
      r := array_append(r, rotulo || ' não altera=' || case when n = 0 and m = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não altera=ok');
    end;
    begin
      delete from public.relatorios_partida where dota_match_id = teste;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não apaga relatório=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não apaga relatório=ok');
    end;
    begin
      insert into storage.objects (bucket_id, name) values (balde, '2.json.gz');
      r := array_append(r, rotulo || ' não guarda arquivo=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não guarda arquivo=ok');
    end;
    reset role;
  end loop;

  -- O relatório continua grátis e com a nota do servidor (ninguém de fora mexeu).
  begin
    select count(*) into n from public.relatorios_partida r2 join public.minhas_partidas mp using (user_id, dota_match_id)
     where r2.dota_match_id = teste and r2.gratis and abs(mp.nota - 0.8) < 0.001;
    r := array_append(r, 'nada mudou por fora=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'nada mudou por fora=FALHOU');
  end;

  -- O banco recusa dado torto, venha de onde vier.
  begin
    insert into public.ranked_partidas (dota_match_id) values (0);
    r := array_append(r, 'ID zero recusado=FALHOU');
  exception when check_violation then r := array_append(r, 'ID zero recusado=ok');
    when others then r := array_append(r, 'ID zero recusado=FALHOU');
  end;
  begin
    insert into public.ranked_partidas (dota_match_id, storage_path, gzip_bytes, fetched_at) values (4, 'outro.json.gz', 10, now());
    r := array_append(r, 'arquivo com outro nome recusado=FALHOU');
  exception when check_violation then r := array_append(r, 'arquivo com outro nome recusado=ok');
    when others then r := array_append(r, 'arquivo com outro nome recusado=FALHOU');
  end;
  begin
    insert into public.ranked_partidas (dota_match_id, parsed) values (5, true);
    r := array_append(r, 'analisada sem arquivo recusada=FALHOU');
  exception when check_violation then r := array_append(r, 'analisada sem arquivo recusada=ok');
    when others then r := array_append(r, 'analisada sem arquivo recusada=FALHOU');
  end;
  begin
    update public.minhas_partidas set posicao = 6 where user_id = dono and dota_match_id = teste;
    r := array_append(r, 'posição 6 recusada=FALHOU');
  exception when check_violation then r := array_append(r, 'posição 6 recusada=ok');
    when others then r := array_append(r, 'posição 6 recusada=FALHOU');
  end;
  begin
    update public.minhas_partidas set nota = 1.5 where user_id = dono and dota_match_id = teste;
    r := array_append(r, 'nota acima de 1 recusada=FALHOU');
  exception when check_violation then r := array_append(r, 'nota acima de 1 recusada=ok');
    when others then r := array_append(r, 'nota acima de 1 recusada=FALHOU');
  end;
  begin
    insert into public.relatorios_partida (user_id, dota_match_id, fonte, versao, completo, gratis, relatorio)
    values (dono, 6, 'liga', 1, true, true, rel);
    r := array_append(r, 'segundo grátis recusado=FALHOU');
  exception when unique_violation then r := array_append(r, 'segundo grátis recusado=ok');
    when others then r := array_append(r, 'segundo grátis recusado=FALHOU');
  end;
  begin
    insert into public.relatorios_partida (user_id, dota_match_id, fonte, versao, completo, relatorio)
    values (dono, 7, 'liga', 1, true, '[1, 2]');
    r := array_append(r, 'relatório que não é objeto recusado=FALHOU');
  exception when check_violation then r := array_append(r, 'relatório que não é objeto recusado=ok');
    when others then r := array_append(r, 'relatório que não é objeto recusado=FALHOU');
  end;
  begin
    insert into public.relatorios_partida (user_id, dota_match_id, fonte, versao, completo, relatorio)
    values (dono, 8, 'turbo', 1, true, rel);
    r := array_append(r, 'fonte desconhecida recusada=FALHOU');
  exception when check_violation then r := array_append(r, 'fonte desconhecida recusada=ok');
    when others then r := array_append(r, 'fonte desconhecida recusada=FALHOU');
  end;
  begin
    insert into public.relatorios_partida (user_id, dota_match_id, fonte, versao, completo, relatorio)
    values (dono, 9, 'liga', 1, true, rel);
    r := array_append(r, 'guardado certo aceito=ok');
  exception when others then
    r := array_append(r, 'guardado certo aceito=FALHOU');
  end;

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
