-- Teste de regressão da função do histórico do perfil (migration 215, party_jogador_nas_partidas): devolve só
-- a linha da conta pedida em cada partida guardada, para qualquer visitante, e não quebra com dado torto.
-- Termina SEMPRE num erro proposital (RESULTADO: ...), então a transação inteira volta e nada fica gravado.
-- PASSA quando todos os itens do RESULTADO dizem "=ok"; cada "=FALHOU" é uma regressão.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/seguranca/historico-do-perfil.sql 4 10
do $$
declare
  n int;
  heroi int;
  abates int;
  radiant boolean;
  venceu boolean;
  itens int[];
  r text[] := '{}';
  -- IDs e contas que nenhuma partida real usa.
  partida constant bigint := 11;
  torta constant bigint := 12;
  conta constant bigint := 777;
  inimigo constant bigint := 888;
begin
  set local role service_role;
  insert into public.party_match_raw (dota_match_id, data) values
    (partida, jsonb_build_object('radiant_win', false, 'start_time', 1796000000, 'players', jsonb_build_array(
      jsonb_build_object('account_id', conta, 'player_slot', 0, 'isRadiant', true, 'hero_id', 34, 'kills', 17, 'deaths', 12,
        'assists', 10, 'gold_per_min', 677, 'last_hits', 442, 'denies', 4, 'net_worth', 28800, 'item_0', 1, 'item_neutral', 300),
      jsonb_build_object('account_id', inimigo, 'player_slot', 128, 'isRadiant', false, 'hero_id', 31, 'kills', 4)
    ))),
    (torta, jsonb_build_object('players', 'não é lista'));

  -- Qualquer visitante lê (controle positivo): a linha certa, com os itens vazios em 0.
  set local role anon;
  select f.hero_id, f.kills, f.do_radiant, f.radiant_win, f.itens into heroi, abates, radiant, venceu, itens
    from public.party_jogador_nas_partidas(jsonb_build_array(jsonb_build_object('partida', partida, 'conta', conta))) f;
  r := array_append(r, 'linha da conta pedida=' || case when heroi = 34 and abates = 17 and radiant and venceu = false then 'ok' else 'FALHOU' end);
  r := array_append(r, 'itens vazios em zero=' || case when itens = array[1, 0, 0, 0, 0, 0] then 'ok' else 'FALHOU' end);

  -- Só a conta pedida: o inimigo da mesma partida não vem junto.
  select count(*) into n from public.party_jogador_nas_partidas(jsonb_build_array(jsonb_build_object('partida', partida, 'conta', conta)));
  r := array_append(r, 'uma linha por par=' || case when n = 1 then 'ok' else 'FALHOU' end);
  select count(*) into n from public.party_jogador_nas_partidas(jsonb_build_array(jsonb_build_object('partida', partida, 'conta', 999)));
  r := array_append(r, 'conta fora da partida não devolve nada=' || case when n = 0 then 'ok' else 'FALHOU' end);
  select count(*) into n from public.party_jogador_nas_partidas(jsonb_build_array(jsonb_build_object('partida', 13, 'conta', conta)));
  r := array_append(r, 'partida sem placar não devolve nada=' || case when n = 0 then 'ok' else 'FALHOU' end);

  -- Dado torto não derruba a função.
  begin
    select count(*) into n from public.party_jogador_nas_partidas(jsonb_build_array(jsonb_build_object('partida', torta, 'conta', conta)));
    r := array_append(r, 'jogadores que não são lista=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'jogadores que não são lista=FALHOU');
  end;
  begin
    select count(*) into n from public.party_jogador_nas_partidas('"não é lista"'::jsonb);
    r := array_append(r, 'entrada que não é lista=' || case when n = 0 then 'ok' else 'FALHOU' end);
  exception when others then
    r := array_append(r, 'entrada que não é lista=FALHOU');
  end;

  -- A função só lê: o visitante continua sem gravar no placar.
  begin
    insert into public.party_match_raw (dota_match_id) values (14);
    r := array_append(r, 'visitante não grava=FALHOU');
  exception when insufficient_privilege then
    r := array_append(r, 'visitante não grava=ok');
  end;

  raise exception 'RESULTADO: %', array_to_string(r, ' ');
end $$;
