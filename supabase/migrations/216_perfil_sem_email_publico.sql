-- 216_perfil_sem_email_publico.sql: o e-mail do perfil deixa de ser legível por visitante e por usuário comum.
-- A regra de leitura dos perfis (migration 120) abre a linha inteira do treinador ativo para qualquer pessoa,
-- e com ela o e-mail, que qualquer visitante lia com a chave pública. Agora visitante e usuário logado leem
-- todas as colunas menos o e-mail; o servidor (service role) segue lendo tudo. O próprio e-mail cada um já
-- tem no login (auth.users). Coluna nova em profiles precisa de grant de leitura para anon e authenticated.
-- Teste: scripts/seguranca/perfil-sem-email.sql.

do $$
declare
  colunas text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into colunas
    from information_schema.columns
   where table_schema = 'public' and table_name = 'profiles' and column_name <> 'email';
  revoke select on public.profiles from anon, authenticated;
  execute format('grant select (%s) on public.profiles to anon, authenticated', colunas);
end $$;
