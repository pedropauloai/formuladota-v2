-- 219_progresso_fechamento.sql: o saldo de Shards e os caminhos que fabricavam XP fecham para fora antes de
-- existir onde gastar Shards (XP vira Shards na subida de nível).
-- Aplicar logo depois do deploy do site que lê o próprio saldo pela meu_progresso (migration 218), concede o
-- XP do quiz pelo servidor e grava o estado da sala pelo servidor: o site antigo ainda faz as duas coisas com
-- a sessão do usuário.
-- Teste: scripts/seguranca/progressao.sql (itens 219).

-- 1. Ninguém cria nem altera a própria linha de user_levels. A linha nasce com o perfil (gatilho
--    init_user_levels_on_profile) ou na primeira concessão (conceder_progresso). Antes, o insert próprio
--    aceitava qualquer nível e qualquer saldo.
drop policy if exists user_levels_insert_self on public.user_levels;
revoke insert, update, delete, truncate on public.user_levels from anon, authenticated;

-- 2. O saldo de Shards sai da leitura de visitante e de usuário (o nível e o XP continuam públicos, como o
--    anel do avatar). Cada um vê o próprio saldo pela meu_progresso; o servidor (service role) lê tudo.
--    Coluna nova em user_levels precisa de grant de leitura para anon e authenticated, como em profiles (216).
revoke select (current_shards, total_shards_earned) on public.user_levels from anon, authenticated;
do $$
declare
  colunas text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
    into colunas
    from information_schema.columns
   where table_schema = 'public' and table_name = 'user_levels'
     and column_name not in ('current_shards', 'total_shards_earned');
  revoke select on public.user_levels from anon, authenticated;
  execute format('grant select (%s) on public.user_levels to anon, authenticated', colunas);
end $$;

-- 3. O XP do quiz passa pelo servidor, uma vez por pergunta (conceder_progresso com a chave da pergunta). A
--    função antiga, que qualquer pessoa logada chamava quantas vezes quisesse, fica só para o servidor.
revoke execute on function public.grant_doctrine_question_xp() from public, anon, authenticated;
grant execute on function public.grant_doctrine_question_xp() to service_role;

-- 4. Sala (lobbies): o estado, a senha, a partida do Dota e o que o bot grava mudam só pelo servidor e pelo bot
--    (service role), depois de o site conferir quem pede. Antes, quem criou a sala regravava qualquer coluna
--    dela: marcar "completed" dava 50 XP a cada jogador pelo gatilho trg_award_xp_match (e XP vira Shards), e
--    trocar o dota_match_id fazia o cron aplicar o MMR de outra partida. Criar sala pelo usuário continua
--    passando pela regra de assinatura (RLS), só com as colunas do formulário: o status nasce "pending".
revoke insert, update on public.lobbies from anon, authenticated;
grant insert (name, password, game_mode, created_by) on public.lobbies to authenticated;
grant update (name, game_mode, created_by) on public.lobbies to authenticated;

-- 5. Funções de simulação (seed_*) e de gatilho da fila fora do alcance de visitante e de quem está logado.
--    Nenhuma tela chama: as seed criam conta, PRO e fila falsos, e as de gatilho só servem ao gatilho.
revoke execute on function
  public.seed_fake_user(text, text),
  public.seed_fake_pro(text, text, text, integer, boolean, integer),
  public.seed_fake_queue(uuid, integer, text),
  public.set_queue_mmr(),
  public.set_queue_region()
from public, anon, authenticated;
grant execute on function
  public.seed_fake_user(text, text),
  public.seed_fake_pro(text, text, text, integer, boolean, integer),
  public.seed_fake_queue(uuid, integer, text),
  public.set_queue_mmr(),
  public.set_queue_region()
to service_role;
