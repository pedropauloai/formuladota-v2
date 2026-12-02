-- 222_lobbies_seguranca.sql: fecha o que a auditoria dos lobbies (01/12/2026) achou aberto antes de eles voltarem.
-- 1. A senha da sala saía para qualquer visitante, pela API e pela página da partida.
-- 2. O criador de uma sala da fila (o primeiro jogador sorteado) renomeava, trocava o modo, passava a liderança e
--    apagava a sala depois de formada.
-- 3. Qualquer logado entrava no elenco de qualquer sala, inclusive uma da fila já em jogo (e levava o XP do fim),
--    e mudava a própria linha de sala e de time.
-- 4. A linha da fila aceitava o MMR de fila, o status "casado" e a sala casada gravados pelo próprio jogador.
-- 5. A função que aplica MMR aceitava qualquer resultado vindo da sessão do treinador.
-- Aplicar depois do deploy do site que lê a senha pela senha_da_sala e aplica o MMR pela chave de serviço: o site
-- antigo pede a coluna da senha e quebraria a página da partida.
-- Teste: scripts/seguranca/lobbies.sql.

-- Sala manual aberta: esperando gente e sem proposta da fila apontando para ela. Definer porque a policy roda com
-- o privilégio de quem grava, e match_proposals só é lida pelos membros da proposta.
create or replace function public.sala_manual_aberta(p_lobby uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.lobbies l
    where l.id = p_lobby
      and l.status in ('pending', 'open')
      and not exists (select 1 from public.match_proposals mp where mp.lobby_id = l.id)
  );
$$;

-- Vaga válida numa sala manual aberta: espectador sem posição, time com posição de 0 até a metade da sala menos 1.
create or replace function public.vaga_de_sala_valida(p_lobby uuid, p_team text, p_slot smallint)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.sala_manual_aberta(p_lobby)
    and exists (
      select 1
      from public.lobbies l
      where l.id = p_lobby
        and (
          (p_team = 'spectator' and p_slot is null)
          or (p_team in ('radiant', 'dire') and p_slot is not null and p_slot >= 0 and p_slot < l.max_players / 2)
        )
    );
$$;

-- A senha só para quem criou a sala, para quem está no elenco (time ou espectador) e para o admin.
create or replace function public.senha_da_sala(p_lobby uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select l.password
  from public.lobbies l
  where l.id = p_lobby
    and (
      l.created_by = (select auth.uid())
      or public.is_admin()
      or exists (
        select 1 from public.lobby_players lp
        where lp.lobby_id = l.id and lp.user_id = (select auth.uid())
      )
    );
$$;

revoke all on function public.sala_manual_aberta(uuid) from public, anon;
revoke all on function public.vaga_de_sala_valida(uuid, text, smallint) from public, anon;
revoke all on function public.senha_da_sala(uuid) from public, anon;
grant execute on function public.sala_manual_aberta(uuid) to authenticated;
grant execute on function public.vaga_de_sala_valida(uuid, text, smallint) to authenticated;
grant execute on function public.senha_da_sala(uuid) to authenticated;

-- 1. Leitura das salas: todas as colunas menos a senha. Coluna nova em lobbies precisa de grant de leitura para
--    anon e authenticated, como em profiles (216) e user_levels (219).
revoke select on public.lobbies from anon, authenticated;
grant select (
  id, name, game_mode, status, steam_lobby_id, dota_match_id, created_by, max_players, mmr_target_min,
  mmr_target_max, created_at, started_at, ended_at, bot_error, bot_account_name, tier, league_id, region,
  server_steam_id, live_stats, live_stats_at, formed_discord_posted_at, result_discord_posted_at,
  iluminados_voice_id, temidos_voice_id
) on public.lobbies to anon, authenticated;

-- 2. O criador mexe só na sala manual aberta; a sala da fila é do servidor. O admin continua podendo tudo.
drop policy if exists "admin and creator manage lobby" on public.lobbies;
create policy "admin and creator manage lobby" on public.lobbies
  for update to authenticated
  using ((select public.is_admin()) or ((select auth.uid()) = created_by and public.sala_manual_aberta(id)))
  with check ((select public.is_admin()) or public.sala_manual_aberta(id));

drop policy if exists "creator or admin deletes lobby" on public.lobbies;
create policy "creator or admin deletes lobby" on public.lobbies
  for delete to authenticated
  using ((select public.is_admin()) or ((select auth.uid()) = created_by and public.sala_manual_aberta(id)));

revoke delete on public.lobbies from anon;

-- 3. Elenco: entrar, trocar de vaga e sair só em sala manual aberta, numa vaga válida. Da linha, o jogador grava
--    só o time e a posição; a sala da fila monta o elenco pelo servidor (confirm_match_proposal).
revoke insert, update, delete on public.lobby_players from anon;
revoke insert, update on public.lobby_players from authenticated;
grant insert (lobby_id, user_id, team, slot) on public.lobby_players to authenticated;
grant update (team, slot) on public.lobby_players to authenticated;

drop policy if exists "join lobby level6 or permission" on public.lobby_players;
create policy "join lobby level6 or permission" on public.lobby_players
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.is_user_active((select auth.uid()))
    and (
      (not public.quiz_enabled())
      or exists (
        select 1 from public.user_levels ul
        where ul.user_id = (select auth.uid()) and ul.current_level >= 6
      )
      or public.available_match_permissions((select auth.uid())) >= 1
    )
    and public.vaga_de_sala_valida(lobby_id, team, slot)
  );

drop policy if exists "users update own lobby slot" on public.lobby_players;
create policy "users update own lobby slot" on public.lobby_players
  for update to authenticated
  using ((select auth.uid()) = user_id and public.sala_manual_aberta(lobby_id))
  with check ((select auth.uid()) = user_id and public.vaga_de_sala_valida(lobby_id, team, slot));

drop policy if exists "users leave own lobby" on public.lobby_players;
create policy "users leave own lobby" on public.lobby_players
  for delete to authenticated
  using ((select public.is_admin()) or ((select auth.uid()) = user_id and public.sala_manual_aberta(lobby_id)));

-- 4. Fila: a linha nasce esperando, com MMR e região pelos gatilhos. Depois o jogador grava só o status (para
--    cancelado), o sinal de vida e as funções. Casar, propor e apagar é das funções do servidor.
revoke insert, update, delete on public.match_queue from anon, authenticated;
grant insert (user_id, roles, game_mode, game_modes, status) on public.match_queue to authenticated;
grant update (status, last_heartbeat, roles) on public.match_queue to authenticated;

drop policy if exists queue_insert_self on public.match_queue;
create policy queue_insert_self on public.match_queue
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'waiting'
    and (
      (not public.quiz_enabled())
      or public.has_accepted_doctrine((select auth.uid()))
      or public.available_match_permissions((select auth.uid())) >= 1
      or coalesce((select p.is_tester from public.profiles p where p.id = (select auth.uid())), false)
    )
  );

drop policy if exists queue_update_self on public.match_queue;
create policy queue_update_self on public.match_queue
  for update to authenticated
  using ((select auth.uid()) = user_id and status = 'waiting')
  with check ((select auth.uid()) = user_id and status in ('waiting', 'cancelled'));

drop policy if exists queue_delete_self on public.match_queue;

-- 5. MMR só pelo servidor: o cron da finalização e o enriquecimento do admin, que valida o treinador no código.
revoke execute on function public.apply_match_mmr(uuid, integer, jsonb, integer, integer, uuid)
  from public, anon, authenticated;
grant execute on function public.apply_match_mmr(uuid, integer, jsonb, integer, integer, uuid) to service_role;
