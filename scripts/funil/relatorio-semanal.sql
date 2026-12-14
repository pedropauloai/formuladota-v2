-- psql -X -v ON_ERROR_STOP=1 -v inicio='data completa com fuso' -f scripts/funil/relatorio-semanal.sql
-- Saída: somente totais por ponto de partida, sem registros de sessão.
begin read only;
set local statement_timeout = '12s';

with parametros as (
  select :'inicio'::timestamptz as inicio
), janela as (
  select inicio, inicio + interval '168 hours' as fim from parametros
), eventos as (
  select v.session_id, v.path, v.created_at
  from public.site_pageviews v cross join janela j
  where j.fim <= now()
    and v.is_test is false
    and v.created_at >= j.inicio and v.created_at < j.fim
    and (v.path in ('/', '/minhas-partidas', '/me?tab=conta', '/minhas-partidas/relatorio-aberto')
      or v.path ~ '^/meta/[a-z0-9_-]+$')
), sessao as (
  select
    min(created_at) filter (where path = '/') as home,
    min(created_at) filter (where path like '/meta/%') as ficha,
    min(created_at) filter (where path = '/minhas-partidas') as demonstracao,
    min(created_at) filter (where path = '/me?tab=conta') as historico,
    min(created_at) filter (where path = '/minhas-partidas/relatorio-aberto') as aberto
  from eventos
  group by session_id
), por_origem as (
  select o.origem, o.origem_em, s.demonstracao, s.historico, s.aberto
  from sessao s cross join lateral (values ('home', s.home), ('ficha_meta', s.ficha)) o(origem, origem_em)
  where o.origem_em is not null
)
select j.inicio, j.fim, j.fim <= now() as janela_completa, origem.nome as origem,
  case when j.fim <= now() then count(p.origem_em) end as sessoes_na_origem,
  case when j.fim <= now() then count(*) filter (where p.demonstracao > p.origem_em) end as demonstracao_depois,
  case when j.fim <= now() then count(*) filter (where p.historico > p.origem_em) end as historico_depois,
  case when j.fim <= now() then count(*) filter (where p.aberto > p.origem_em) end as relatorio_depois,
  case when j.fim <= now() then count(*) filter (where p.aberto > p.demonstracao and p.demonstracao > p.origem_em) end as via_demonstracao
from janela j cross join (values ('home'), ('ficha_meta')) origem(nome)
left join por_origem p on p.origem = origem.nome
group by j.inicio, j.fim, origem.nome
order by origem.nome;
commit;
