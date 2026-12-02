-- 260_enquete_lista_publica.sql: a lista pública de quem quer jogar a liga (02/12/2026).
-- Quem vota Sim logado aparece com o nick e a foto na /liga e no card da enquete, mas só quem votou
-- depois de ver o aviso de que o nome fica público: o voto antigo não dizia isso e fica fora da lista.
-- O aceite mora na linha do voto (quando e qual aviso). Trocar a resposta ou tirar o nome apaga o
-- aceite; o banco recusa aceite em voto que não é Sim de conta. Spec: docs/enquete-liga.md.
-- Prova: scripts/seguranca/enquete-lista.sql (termina sempre no RESULTADO proposital).

alter table public.poll_votes
  add column if not exists lista_publica_em timestamptz,
  add column if not exists lista_publica_aviso text;

-- Aceite só em Sim de conta ('u:'), e sempre com a versão do aviso que a pessoa viu. A conta apagada
-- vira user_id null e a chave continua 'u:', então o check não trava a exclusão da conta.
alter table public.poll_votes drop constraint if exists poll_votes_lista_publica_check;
alter table public.poll_votes add constraint poll_votes_lista_publica_check check (
  (lista_publica_em is null) = (lista_publica_aviso is null)
  and (lista_publica_em is null or (answer = 'sim' and voter_key like 'u:%'))
  and (lista_publica_aviso is null or lista_publica_aviso ~ '^[a-z0-9-]{1,40}$')
);

-- A lista lê só os aceites, do mais recente para o mais antigo.
create index if not exists poll_votes_lista_publica_idx
  on public.poll_votes (poll_key, lista_publica_em desc)
  where lista_publica_em is not null;

-- Leitura pública da lista: só o nick e a foto, com a mesma regra de identidade do site
-- (src/lib/identity.ts: nome do perfil primeiro, foto da Steam primeiro). Conta apagada e banida
-- ficam fora. Security definer porque poll_votes não tem permissão para anon e authenticated.
create or replace function public.quem_quer_jogar(p_enquete text, p_limite integer default 100)
returns table (nick text, foto text)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(p.username), ''), nullif(btrim(s.persona), ''), 'Jogador') as nick,
         coalesce(nullif(s.avatar_url, ''), nullif(p.avatar_url, '')) as foto
    from public.poll_votes v
    join public.profiles p on p.id = v.user_id
    left join public.steam_links s on s.user_id = v.user_id
   where p_enquete ~ '^[a-z0-9_]{1,60}$'
     and v.poll_key = p_enquete
     and v.answer = 'sim'
     and v.lista_publica_em is not null
     and p.behavior_status is distinct from 'banned'
   order by v.lista_publica_em desc
   limit least(greatest(coalesce(p_limite, 100), 1), 200);
$$;

revoke all on function public.quem_quer_jogar(text, integer) from public, anon, authenticated;
grant execute on function public.quem_quer_jogar(text, integer) to anon, authenticated, service_role;
