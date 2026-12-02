-- Teste de regressão da ficha do herói no /meta (migration 221): dota_hero_week e dota_hero_recent todo mundo
-- lê e só o servidor grava; as tabelas recusam linha torta. Termina SEMPRE num erro proposital (RESULTADO: ...),
-- então a transação inteira volta e nada fica gravado. "servidor grava ..." e "... certa aceita" são os controles
-- positivos: sem a migration eles falham e o resultado sai vermelho.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/meta-ficha-do-heroi.sql 4 10
do $$
declare
  u uuid;
  adm uuid;
  rotulo text;
  n int;
  r text[] := '{}';
  -- Um herói que não existe (o maior id do jogo fica perto de 160) e uma quinta-feira.
  heroi constant smallint := 32000;
  semana constant date := '2026-11-26';
begin
  select id into u from public.profiles p where not coalesce(p.is_admin, false) order by id limit 1;
  select id into adm from public.profiles p where p.is_admin order by id limit 1;
  if u is null or adm is null then raise exception 'RESULTADO: sem jogador ou admin de teste'; end if;

  select count(*) into n from pg_class where oid in (to_regclass('public.dota_hero_week'), to_regclass('public.dota_hero_recent')) and relrowsecurity;
  r := array_append(r, 'RLS ligada nas duas=' || case when n = 2 then 'ok' else 'FALHOU' end);

  -- O servidor (service role, o do cron e da página) grava as duas tabelas.
  set local role service_role;
  begin
    insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind, sample, data, refreshed_at)
    values (heroi, 2, 'di', semana, 'build', 10, '{"v": 1}', now());
    update public.dota_hero_week set closed = true where hero_id = heroi;
    get diagnostics n = row_count;
    r := array_append(r, 'servidor grava a semana=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'servidor grava a semana=FALHOU');
  end;
  begin
    insert into public.dota_hero_recent (hero_id, position, matches, refreshed_at) values (heroi, 2, '[]', now());
    update public.dota_hero_recent set last_error = 'teste' where hero_id = heroi;
    get diagnostics n = row_count;
    r := array_append(r, 'servidor grava as recentes=' || case when n = 1 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'servidor grava as recentes=FALHOU');
  end;
  reset role;

  -- Visitante, pessoa logada e admin: leem e nada mais (nem o admin grava; só o servidor grava).
  foreach rotulo in array array['visitante', 'logado', 'admin'] loop
    if rotulo = 'visitante' then
      set local role anon;
    else
      set local role authenticated;
      perform set_config('request.jwt.claims',
        json_build_object('sub', case when rotulo = 'admin' then adm else u end, 'role', 'authenticated')::text, true);
    end if;
    begin
      select count(*) into n from public.dota_hero_week where hero_id = heroi;
      r := array_append(r, rotulo || ' lê a semana=' || case when n = 1 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' lê a semana=FALHOU');
    end;
    begin
      select count(*) into n from public.dota_hero_recent where hero_id = heroi;
      r := array_append(r, rotulo || ' lê as recentes=' || case when n = 1 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' lê as recentes=FALHOU');
    end;
    begin
      insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind) values (heroi, 3, 'di', semana, 'build');
      r := array_append(r, rotulo || ' não grava a semana=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não grava a semana=ok');
    end;
    begin
      update public.dota_hero_week set sample = 99 where hero_id = heroi;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não altera a semana=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não altera a semana=ok');
    end;
    begin
      delete from public.dota_hero_week where hero_id = heroi;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não apaga a semana=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não apaga a semana=ok');
    end;
    begin
      insert into public.dota_hero_recent (hero_id, position) values (heroi, 3);
      r := array_append(r, rotulo || ' não grava as recentes=FALHOU');
    exception when others then
      r := array_append(r, rotulo || ' não grava as recentes=ok');
    end;
    begin
      update public.dota_hero_recent set matches = '[{"id": 1}]' where hero_id = heroi;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não altera as recentes=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não altera as recentes=ok');
    end;
    begin
      delete from public.dota_hero_recent where hero_id = heroi;
      get diagnostics n = row_count;
      r := array_append(r, rotulo || ' não apaga as recentes=' || case when n = 0 then 'ok' else 'FALHOU' end);
    exception when others then
      r := array_append(r, rotulo || ' não apaga as recentes=ok');
    end;
    reset role;
  end loop;

  -- As tabelas aceitam a linha certa e recusam linha torta, venha de onde vier.
  begin
    insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind, sample, data, refreshed_at)
    values (heroi, 0, 'hg', semana, 'matchup', 500, '{"v": 1, "vs": [], "with": []}', now());
    r := array_append(r, 'confronto certo aceito=ok');
  exception when others then
    r := array_append(r, 'confronto certo aceito=FALHOU');
  end;
  begin
    insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind) values (heroi, 1, 'imm', semana, 'build');
    r := array_append(r, 'faixa fora dos pares recusada=FALHOU');
  exception
    when check_violation then r := array_append(r, 'faixa fora dos pares recusada=ok');
    when others then r := array_append(r, 'faixa fora dos pares recusada=FALHOU');
  end;
  begin
    insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind) values (heroi, 2, 'la', semana, 'matchup');
    r := array_append(r, 'confronto com função recusado=FALHOU');
  exception
    when check_violation then r := array_append(r, 'confronto com função recusado=ok');
    when others then r := array_append(r, 'confronto com função recusado=FALHOU');
  end;
  begin
    insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind) values (heroi, 0, 'la', semana, 'build');
    r := array_append(r, 'build sem função recusada=FALHOU');
  exception
    when check_violation then r := array_append(r, 'build sem função recusada=ok');
    when others then r := array_append(r, 'build sem função recusada=FALHOU');
  end;
  begin
    insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind) values (heroi, 1, 'la', '2026-11-25', 'build');
    r := array_append(r, 'semana fora da quinta recusada=FALHOU');
  exception
    when check_violation then r := array_append(r, 'semana fora da quinta recusada=ok');
    when others then r := array_append(r, 'semana fora da quinta recusada=FALHOU');
  end;
  begin
    insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind, data, refreshed_at)
    values (heroi, 1, 'ca', semana, 'build', '[1, 2]', now());
    r := array_append(r, 'dado que não é objeto recusado=FALHOU');
  exception
    when check_violation then r := array_append(r, 'dado que não é objeto recusado=ok');
    when others then r := array_append(r, 'dado que não é objeto recusado=FALHOU');
  end;
  begin
    insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind, data) values (heroi, 4, 'ca', semana, 'build', '{"v": 1}');
    r := array_append(r, 'dado sem data de busca recusado=FALHOU');
  exception
    when check_violation then r := array_append(r, 'dado sem data de busca recusado=ok');
    when others then r := array_append(r, 'dado sem data de busca recusado=FALHOU');
  end;
  begin
    insert into public.dota_hero_week (hero_id, position, bracket, week_start, kind, sample) values (heroi, 5, 'ca', semana, 'build', -1);
    r := array_append(r, 'amostra negativa recusada=FALHOU');
  exception
    when check_violation then r := array_append(r, 'amostra negativa recusada=ok');
    when others then r := array_append(r, 'amostra negativa recusada=FALHOU');
  end;
  begin
    insert into public.dota_hero_recent (hero_id, position, matches) values (heroi, 4, '{"id": 1}');
    r := array_append(r, 'recentes que não são lista recusadas=FALHOU');
  exception
    when check_violation then r := array_append(r, 'recentes que não são lista recusadas=ok');
    when others then r := array_append(r, 'recentes que não são lista recusadas=FALHOU');
  end;
  begin
    insert into public.dota_hero_recent (hero_id, position) values (heroi, 0);
    r := array_append(r, 'recentes sem função recusadas=FALHOU');
  exception
    when check_violation then r := array_append(r, 'recentes sem função recusadas=ok');
    when others then r := array_append(r, 'recentes sem função recusadas=FALHOU');
  end;
  begin
    insert into public.dota_hero_recent (hero_id, position, last_error) values (heroi, 5, repeat('x', 301));
    r := array_append(r, 'motivo longo recusado=FALHOU');
  exception
    when check_violation then r := array_append(r, 'motivo longo recusado=ok');
    when others then r := array_append(r, 'motivo longo recusado=FALHOU');
  end;

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
