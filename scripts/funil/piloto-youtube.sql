-- Passe o instante real de publicação do link, com fuso. Só devolve agregados.
begin read only;
set local statement_timeout = '12s';

with janela as (
  select inicio, inicio + interval '168 hours' as fim
  from (select :'inicio'::timestamptz as inicio) p
), entradas as (
  select v.session_id, v.created_at
  from public.site_visits v cross join janela j
  where j.fim <= now() and v.created_at >= j.inicio and v.created_at < j.fim
    and v.is_test is false and v.path = '/minhas-partidas'
    and v.utm_source = 'youtube' and v.utm_medium = 'organic'
    and v.utm_campaign = 'relatorio_gratis' and v.utm_content = 'corrida_patrimonio'
), por_aba as (
  select e.session_id,
    bool_or(v.path = '/minhas-partidas/relatorio-aberto') as abriu,
    bool_or(v.path in ('/planos', '/plans', '/planes')) as viu_planos
  from entradas e cross join janela j
  left join public.site_pageviews v on v.session_id = e.session_id
    and v.is_test is false and v.created_at > e.created_at and v.created_at < j.fim
    and v.path in ('/minhas-partidas/relatorio-aberto', '/planos', '/plans', '/planes')
  group by e.session_id
)
select j.inicio, j.fim, j.fim <= now() as janela_completa,
  case when j.fim <= now() then count(a.session_id) end as sessoes_do_piloto,
  case when j.fim <= now() then count(*) filter (where a.abriu) end as abriram_relatorio,
  case when j.fim <= now() then count(*) filter (where a.viu_planos) end as chegaram_a_planos
from janela j left join por_aba a on true
group by j.inicio, j.fim;
commit;
