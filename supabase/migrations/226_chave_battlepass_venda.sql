-- 226: a venda do Battlepass ganha chave própria. Desde 02/12/2026 ele custa R$ 49,90 e vende a análise das partidas
-- (as ranked e as da liga, com o relatório do PPA), não mais só as salas; a chave liga quando essa análise estiver
-- pronta. A salas_manuais volta a cuidar só das salas criadas pelo jogador. Nasce desligada.
insert into public.feature_flags (key, enabled, label)
values ('battlepass_venda', false, 'Venda do Battlepass (liga com a análise das partidas pronta)')
on conflict (key) do nothing;

update public.feature_flags
set label = 'Salas montadas pelo jogador (precisa do bot criando sala manual)'
where key = 'salas_manuais';
