-- 223: as salas montadas pelo jogador (criar e entrar) e a venda do Battlepass, que é para elas, ganham chave própria,
-- separada da busca de partida (fila_competitiva). Ligar a busca quando o bot voltar não reabre a venda nem as salas
-- manuais, que dependem de o bot criar sala manual (hoje ele não tem o /lobby/create). Nasce desligada.
insert into public.feature_flags (key, enabled, label)
values ('salas_manuais', false, 'Salas montadas pelo jogador e venda do Battlepass (precisa do bot criando sala manual)')
on conflict (key) do nothing;
