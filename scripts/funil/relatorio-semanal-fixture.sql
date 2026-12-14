-- Somente para banco descartável. Inclui as restrições que importam para a medição.
create table public.site_pageviews (
  session_id text not null,
  path text not null,
  is_test boolean not null default false,
  created_at timestamptz not null,
  primary key (session_id, path)
);

insert into public.site_pageviews values
  ('sessao1', '/', false, '2026-01-01 00:00+00'),
  ('sessao1', '/meta/tinker', false, '2026-01-01 00:01+00'),
  ('sessao1', '/meta/dazzle', false, '2026-01-01 00:02+00'),
  ('sessao1', '/minhas-partidas', false, '2026-01-01 00:03+00'),
  ('sessao1', '/me?tab=conta', false, '2026-01-01 00:04+00'),
  ('sessao1', '/minhas-partidas/relatorio-aberto', false, '2026-01-01 00:05+00'),
  ('sessao2', '/meta/tinker', false, '2026-01-01 00:10+00'), -- abre direto, sem demonstração
  ('sessao2', '/minhas-partidas/relatorio-aberto', false, '2026-01-01 00:11+00'),
  ('sessao3', '/minhas-partidas', false, '2026-01-01 00:20+00'), -- ordem invertida
  ('sessao3', '/meta/dazzle', false, '2026-01-01 00:21+00'),
  ('sessao3', '/me?tab=historico', false, '2026-01-01 00:22+00'), -- Histórico antigo
  ('sessao3', '/minhas-partidas/123', false, '2026-01-01 00:23+00'), -- URL privada não é sinal de abertura
  ('sessao4', '/', true, '2026-01-01 00:00+00'),
  ('sessao4', '/minhas-partidas/relatorio-aberto', true, '2026-01-01 00:01+00'),
  ('sessao5', '/meta', false, '2026-01-01 00:10+00'), -- índice de heróis não é ficha
  ('sessao5', '/minhas-partidas/relatorio-aberto', false, '2026-01-01 00:11+00'),
  ('sessao6', '/meta/tinker', false, '2025-12-31 23:59+00'),
  ('sessao6', '/minhas-partidas', false, '2026-01-01 00:20+00'),
  ('sessao7', '/', false, '2026-01-07 23:59+00'),
  ('sessao7', '/minhas-partidas/relatorio-aberto', false, '2026-01-08 00:00+00'), -- fim exclusivo
  ('sessao8', '/', false, '2026-01-01 00:15+00'),
  ('sessao8', '/minhas-partidas/relatorio-aberto', false, '2026-01-01 00:15+00'), -- empate não prova ordem
  ('sessao9', '/meta/tinker/outra', false, '2026-01-01 00:15+00');
