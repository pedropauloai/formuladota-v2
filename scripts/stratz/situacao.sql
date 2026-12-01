-- Situação da reprodução do STRATZ das partidas com a galera (só leitura): quantas partidas estão
-- registradas, quantas estão guardadas no bucket e, por partida, o fim, o estado, as tentativas, as
-- posições (no total e a do jogador com menos) e o tamanho do arquivo.
-- Rodar: node <scratchpad>/sql-com-tentativas.mjs nyvbfdsxjpiwgdroptdi scripts/stratz/situacao.sql 4 10
with partidas as (
  select dota_match_id, min(played_at) as fim
  from public.party_participacoes
  where not is_test and kind = 'jogou' and dota_match_id is not null
  group by dota_match_id
)
select json_build_object(
  'registradas', (select count(*) from partidas),
  'guardadas', (select count(*) from partidas p join public.party_match_stratz s using (dota_match_id) where s.fetched_at is not null),
  'arquivos_no_bucket', (select count(*) from storage.objects where bucket_id = 'stratz-reproducao'),
  'kb_no_bucket', (select round(coalesce(sum((metadata->>'size')::bigint), 0) / 1024.0) from storage.objects where bucket_id = 'stratz-reproducao'),
  'partidas', (
    select json_agg(json_build_object(
      'partida', p.dota_match_id,
      'fim', to_char(p.fim at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'),
      'estado', case
        when s.fetched_at is not null then 'guardada'
        when s.gave_up_at is not null then 'desistiu'
        when s.dota_match_id is null then 'nunca buscada'
        else 'tentando'
      end,
      'tentativas', coalesce(s.attempts, 0),
      'posicoes', s.positions_total,
      'menor_por_jogador', (select min((e ->> 'positions')::int) from jsonb_array_elements(s.positions) e),
      'kb_gzip', round(s.gzip_bytes / 1024.0),
      'motivo', s.last_error
    ) order by p.fim)
    from partidas p
    left join public.party_match_stratz s using (dota_match_id)
  )
) as situacao;
