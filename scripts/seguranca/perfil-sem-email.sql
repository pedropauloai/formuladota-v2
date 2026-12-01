-- Teste de regressão: o e-mail do perfil não é legível por visitante nem por usuário comum (migration 216),
-- nem no perfil do treinador ativo, que a regra de leitura abre inteiro. O resto do perfil continua legível,
-- e o servidor (service role) lê o e-mail. Termina SEMPRE num erro proposital (RESULTADO: ...), então a
-- transação inteira volta. PASSA quando todos os itens dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/perfil-sem-email.sql 4 10
do $$
declare
  n int;
  coach uuid;
  comum uuid;
  r text[] := '{}';
begin
  select profile_id into coach from public.coaches where ativo order by profile_id limit 1;
  select id into comum from public.profiles p where not coalesce(p.is_admin, false) and p.id is distinct from coach order by id limit 1;
  if coach is null or comum is null then raise exception 'RESULTADO: sem treinador ativo ou usuário comum para testar'; end if;

  -- Visitante: nenhum e-mail sai, nem o do treinador ativo.
  set local role anon;
  begin
    execute 'select count(*) from public.profiles where email is not null' into n;
    r := array_append(r, 'visitante sem e-mail=FALHOU(' || n || ')');
  exception when insufficient_privilege then
    r := array_append(r, 'visitante sem e-mail=ok');
  end;
  -- Controle positivo: o visitante continua lendo o nome do treinador ativo.
  select count(*) into n from public.profiles where id = coach and username is not null;
  r := array_append(r, 'visitante lê o nome do treinador=' || case when n = 1 then 'ok' else 'FALHOU' end);

  -- Usuário comum logado: não lê o e-mail do treinador, mas lê o perfil dele.
  set local role service_role;
  perform set_config('request.jwt.claims', json_build_object('sub', comum, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    execute 'select count(*) from public.profiles where id = $1 and email is not null' into n using coach;
    r := array_append(r, 'usuário sem e-mail do treinador=FALHOU(' || n || ')');
  exception when insufficient_privilege then
    r := array_append(r, 'usuário sem e-mail do treinador=ok');
  end;
  select count(*) into n from public.profiles where id = coach;
  r := array_append(r, 'usuário lê o perfil do treinador=' || case when n = 1 then 'ok' else 'FALHOU' end);

  -- O servidor (service role) lê o e-mail.
  set local role service_role;
  select count(*) into n from public.profiles where email is not null;
  r := array_append(r, 'servidor lê o e-mail=' || case when n > 0 then 'ok' else 'FALHOU' end);

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
