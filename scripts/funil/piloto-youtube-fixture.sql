create table public.site_visits (
  session_id text primary key, created_at timestamptz not null, path text not null,
  utm_source text, utm_medium text, utm_campaign text, utm_content text, is_test boolean
);
create table public.site_pageviews (
  session_id text not null, created_at timestamptz not null, path text not null, is_test boolean,
  unique (session_id, path)
);
insert into public.site_visits
select id, instante::timestamptz, path, source, 'organic', 'relatorio_gratis', content, test
from (values
  ('ok_ambos', '2026-01-01 00:00+00','/minhas-partidas','youtube','corrida_patrimonio',false),
  ('apenas_plano', '2026-01-01 02:00+00','/minhas-partidas','youtube','corrida_patrimonio',false),
  ('nenhum', '2026-01-01 03:00+00','/minhas-partidas','youtube','corrida_patrimonio',false),
  ('fora_entrada', '2026-01-08 00:00+00','/minhas-partidas','youtube','corrida_patrimonio',false),
  ('outro_video', '2026-01-01 03:00+00','/minhas-partidas','youtube','outro',false),
  ('outra_origem', '2026-01-01 03:00+00','/minhas-partidas','discord','corrida_patrimonio',false),
  ('outra_pagina', '2026-01-01 03:00+00','/','youtube','corrida_patrimonio',false),
  ('sessao_teste', '2026-01-01 03:00+00','/minhas-partidas','youtube','corrida_patrimonio',true)
) as v(id, instante, path, source, content, test);
insert into public.site_pageviews values
  ('ok_ambos','2026-01-01 01:00+00','/minhas-partidas/relatorio-aberto',false),
  ('ok_ambos','2026-01-01 02:00+00','/planos',false),
  ('ok_ambos','2026-01-01 03:00+00','/planes',false),
  ('apenas_plano','2026-01-01 03:00+00','/plans',false),
  ('apenas_plano','2026-01-01 02:00+00','/minhas-partidas/relatorio-aberto',false),
  ('nenhum','2026-01-02 03:00+00','/minhas-partidas/relatorio-aberto',true),
  ('nenhum','2026-01-08 00:00+00','/planes',false),
  ('nenhum','2026-01-01 02:50+00','/planos',false),
  ('outra_origem','2026-01-01 04:00+00','/minhas-partidas/relatorio-aberto',false),
  ('outra_pagina','2026-01-01 04:00+00','/planos',false),
  ('sessao_teste','2026-01-01 04:00+00','/planos',false);
