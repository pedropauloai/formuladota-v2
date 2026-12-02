-- 300: conversa global do chat de baixo (spec em docs/comunicacao/chat-global.md). Todo o site lê; só quem está
-- logado escreve, e a escrita passa por uma função só da chave de serviço, que confere a conta, o silêncio, o ritmo
-- (uma a cada 3 s) e a repetição dentro de uma trava por pessoa, no relógio do banco. A lista de palavras (a da
-- conduta_palavras) o servidor confere antes de chamar. A mensagem nova e a apagada vão aos navegadores pelo Broadcast
-- do Realtime num canal privado (chat-global; chat-global-teste no servidor do e2e): qualquer um ouve, ninguém publica
-- pelo navegador, e vai só o público (id, autor, nick, foto, texto e hora). Chave chat_global, desligada.

-- 1. A chave e a linha do teste local.
insert into public.feature_flags (key, enabled, label) values
  ('chat_global', false, 'Chat global: a conversa de todo o site no chat de baixo'),
  ('chat_global_e2e', false, 'Chat global, linha do teste local (nunca ligar em produção)')
on conflict (key) do nothing;

-- 2. Mensagens: 30 dias e no máximo as 5.000 mais novas de cada ambiente (o cron do site apaga o resto).
create table if not exists public.chat_global_mensagens (
  id bigint generated always as identity primary key,
  autor_id uuid not null references public.profiles(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 300),
  -- O texto normalizado, para a regra da repetição; nunca sai do banco.
  chave text not null check (char_length(chave) <= 300),
  is_test boolean not null default false,
  criada_em timestamptz not null default now()
);
create index if not exists chat_global_mensagens_ambiente on public.chat_global_mensagens (is_test, id desc);
create index if not exists chat_global_mensagens_autor on public.chat_global_mensagens (autor_id, id desc);
create index if not exists chat_global_mensagens_data on public.chat_global_mensagens (criada_em);

-- 3. Silêncio no global: 1 hora, 1 dia, 7 dias ou para sempre (ate nulo). Tirar o silêncio marca a linha; nada se apaga.
create table if not exists public.chat_global_silencios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  duracao text not null check (duracao in ('1h', '1d', '7d', 'sempre')),
  ate timestamptz,
  motivo text not null default '' check (char_length(motivo) <= 300),
  mensagem_id bigint,
  criado_por uuid references public.profiles(id) on delete set null,
  criado_em timestamptz not null default now(),
  revogado_em timestamptz,
  revogado_por uuid references public.profiles(id) on delete set null,
  is_test boolean not null default false,
  check ((duracao = 'sempre') = (ate is null))
);
create index if not exists chat_global_silencios_vigentes on public.chat_global_silencios (user_id) where revogado_em is null;

-- 4. Denúncia de mensagem, com a cópia do texto (a mensagem pode ser apagada depois); uma por pessoa e mensagem.
create table if not exists public.chat_global_denuncias (
  id uuid primary key default gen_random_uuid(),
  mensagem_id bigint not null,
  autor_id uuid references public.profiles(id) on delete set null,
  denunciante_id uuid references public.profiles(id) on delete set null,
  texto text not null,
  motivo text not null check (motivo in ('assedio', 'conteudo_sexual', 'menor_em_risco', 'ameaca', 'discriminacao', 'spam', 'outro')),
  detalhes text not null default '' check (char_length(detalhes) <= 500),
  status text not null default 'aberta' check (status in ('aberta', 'resolvida', 'descartada')),
  resolvida_por uuid references public.profiles(id) on delete set null,
  resolvida_em timestamptz,
  is_test boolean not null default false,
  criada_em timestamptz not null default now(),
  unique (mensagem_id, denunciante_id)
);
create index if not exists chat_global_denuncias_abertas on public.chat_global_denuncias (is_test, criada_em desc) where status = 'aberta';

-- 5. Registro da moderação: cada ação do admin (apagar, com a cópia do texto; silenciar; tirar o silêncio; descartar
-- denúncia) e a mensagem barrada pela lista de palavras (só os termos achados, no máximo uma linha por pessoa a cada minuto).
create table if not exists public.chat_global_moderacao (
  id bigint generated always as identity primary key,
  acao text not null check (acao in ('apagar', 'silenciar', 'remover_silencio', 'descartar_denuncia', 'palavra_bloqueada')),
  admin_id uuid references public.profiles(id) on delete set null,
  alvo_id uuid references public.profiles(id) on delete set null,
  mensagem_id bigint,
  texto text,
  detalhe jsonb not null default '{}'::jsonb,
  is_test boolean not null default false,
  criada_em timestamptz not null default now()
);
create index if not exists chat_global_moderacao_recentes on public.chat_global_moderacao (is_test, id desc);
create index if not exists chat_global_moderacao_bloqueios on public.chat_global_moderacao (alvo_id, criada_em desc) where acao = 'palavra_bloqueada';

-- 6. RLS: o navegador não escreve em nenhuma; o admin lê as quatro; o resto passa pela chave de serviço no servidor.
alter table public.chat_global_mensagens enable row level security;
alter table public.chat_global_silencios enable row level security;
alter table public.chat_global_denuncias enable row level security;
alter table public.chat_global_moderacao enable row level security;
revoke all on public.chat_global_mensagens, public.chat_global_silencios, public.chat_global_denuncias, public.chat_global_moderacao
  from anon, authenticated;
grant select on public.chat_global_mensagens, public.chat_global_silencios, public.chat_global_denuncias, public.chat_global_moderacao
  to authenticated;
drop policy if exists chat_global_mensagens_admin on public.chat_global_mensagens;
create policy chat_global_mensagens_admin on public.chat_global_mensagens for select to authenticated using ((select public.is_admin()));
drop policy if exists chat_global_silencios_admin on public.chat_global_silencios;
create policy chat_global_silencios_admin on public.chat_global_silencios for select to authenticated using ((select public.is_admin()));
drop policy if exists chat_global_denuncias_admin on public.chat_global_denuncias;
create policy chat_global_denuncias_admin on public.chat_global_denuncias for select to authenticated using ((select public.is_admin()));
drop policy if exists chat_global_moderacao_admin on public.chat_global_moderacao;
create policy chat_global_moderacao_admin on public.chat_global_moderacao for select to authenticated using ((select public.is_admin()));

-- 7. O canal privado do Broadcast: visitante e logado ouvem os dois tópicos do chat global; não há política de escrita,
-- então nenhum navegador publica neles (só o banco, pelas funções abaixo, com a chave de serviço).
drop policy if exists chat_global_ouvir on realtime.messages;
create policy chat_global_ouvir on realtime.messages for select to anon, authenticated
  using ((select realtime.topic()) in ('chat-global', 'chat-global-teste') and realtime.messages.extension = 'broadcast');

-- 8. Funções. Todas só da chave de serviço: o servidor confere a sessão (e o admin) antes de chamar.

create or replace function public._chat_global_topico(p_is_test boolean)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when coalesce(p_is_test, false) then 'chat-global-teste' else 'chat-global' end;
$$;

-- A linha pública de uma mensagem, com a identidade do site (o nick do perfil, a persona da Steam se faltar; a foto da
-- Steam primeiro), a mesma da lista pública da /liga (260). É o que a leitura e o Broadcast entregam, e nada mais.
create or replace function public._chat_global_linha(m public.chat_global_mensagens)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', m.id,
    'autorId', m.autor_id,
    'nick', coalesce(nullif(btrim(p.username), ''), nullif(btrim(s.persona), ''), 'Jogador'),
    'foto', coalesce(nullif(s.avatar_url, ''), nullif(p.avatar_url, '')),
    'texto', m.texto,
    'em', m.criada_em)
  from (select 1) as um
  left join public.profiles p on p.id = m.autor_id
  left join public.steam_links s on s.user_id = m.autor_id;
$$;

-- Mandar: a conta (existe, não banida nem suspensa), o silêncio, o ritmo de uma a cada 3 s e a repetição (a mesma chave
-- da última mensagem da pessoa em até 5 minutos), nessa ordem, dentro de uma trava por pessoa: dois pedidos colados
-- esperam um pelo outro. Grava e publica a linha pública no Broadcast na mesma transação.
create or replace function public.chat_global_enviar(p_autor uuid, p_texto text, p_chave text, p_is_test boolean)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_texto text := btrim(coalesce(p_texto, ''));
  v_agora timestamptz;
  v_perfil record;
  v_ate timestamptz;
  v_sempre boolean;
  v_ultima record;
  v_msg public.chat_global_mensagens;
  v_linha jsonb;
begin
  if char_length(v_texto) < 1 or char_length(v_texto) > 300 then
    return jsonb_build_object('ok', false, 'motivo', 'tamanho');
  end if;
  select pr.behavior_status, pr.suspended_until into v_perfil from public.profiles pr where pr.id = p_autor;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'sem_conta');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('chat_global:' || p_autor::text, 0));
  v_agora := clock_timestamp();
  if v_perfil.behavior_status = 'banned'
     or (v_perfil.behavior_status = 'suspended' and v_perfil.suspended_until > v_agora) then
    return jsonb_build_object('ok', false, 'motivo', 'conta_bloqueada');
  end if;
  select bool_or(s.ate is null), max(s.ate) into v_sempre, v_ate
    from public.chat_global_silencios s
   where s.user_id = p_autor and s.revogado_em is null and (s.ate is null or s.ate > v_agora);
  if v_sempre is not null then
    return jsonb_build_object('ok', false, 'motivo', 'silenciado', 'ate', case when v_sempre then null else v_ate end);
  end if;
  select m.criada_em, m.chave into v_ultima
    from public.chat_global_mensagens m where m.autor_id = p_autor order by m.id desc limit 1;
  if found and v_ultima.criada_em > v_agora - interval '3 seconds' then
    return jsonb_build_object('ok', false, 'motivo', 'ritmo',
      'espera_ms', ceil(extract(epoch from (v_ultima.criada_em + interval '3 seconds' - v_agora)) * 1000)::int);
  end if;
  if found and v_ultima.chave = coalesce(p_chave, '') and v_ultima.criada_em > v_agora - interval '5 minutes' then
    return jsonb_build_object('ok', false, 'motivo', 'repetida');
  end if;
  insert into public.chat_global_mensagens (autor_id, texto, chave, is_test, criada_em)
  values (p_autor, v_texto, left(coalesce(p_chave, ''), 300), coalesce(p_is_test, false), v_agora)
  returning * into v_msg;
  v_linha := public._chat_global_linha(v_msg);
  perform realtime.send(v_linha, 'mensagem', public._chat_global_topico(v_msg.is_test), true);
  return jsonb_build_object('ok', true, 'linha', v_linha);
end;
$$;

-- As últimas mensagens do ambiente (até 100), da mais velha para a mais nova, só com a linha pública.
create or replace function public.chat_global_recentes(p_is_test boolean, p_limite integer default 50)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(public._chat_global_linha(x.m) order by (x.m).id), '[]'::jsonb)
  from (
    select m from public.chat_global_mensagens m
     where m.is_test = coalesce(p_is_test, false)
     order by m.id desc
     limit least(greatest(coalesce(p_limite, 50), 1), 100)
  ) x;
$$;

create or replace function public._chat_global_admin(p_admin uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_admin is null or not exists (select 1 from public.profiles p where p.id = p_admin and p.is_admin) then
    raise exception 'chat_global_so_admin';
  end if;
end;
$$;

-- O admin apaga: a mensagem sai, a cópia do texto fica no registro, as denúncias dela viram resolvidas e os navegadores
-- tiram a linha na hora (evento "apagada", só com o id).
create or replace function public.chat_global_apagar(p_admin uuid, p_mensagem bigint, p_motivo text)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_msg public.chat_global_mensagens;
begin
  perform public._chat_global_admin(p_admin);
  delete from public.chat_global_mensagens where id = p_mensagem returning * into v_msg;
  if not found then
    return false;
  end if;
  insert into public.chat_global_moderacao (acao, admin_id, alvo_id, mensagem_id, texto, detalhe, is_test)
  values ('apagar', p_admin, v_msg.autor_id, v_msg.id, v_msg.texto,
          jsonb_build_object('motivo', left(btrim(coalesce(p_motivo, '')), 300), 'escrita_em', v_msg.criada_em), v_msg.is_test);
  update public.chat_global_denuncias
     set status = 'resolvida', resolvida_por = p_admin, resolvida_em = clock_timestamp()
   where mensagem_id = v_msg.id and status = 'aberta';
  perform realtime.send(jsonb_build_object('id', v_msg.id), 'apagada', public._chat_global_topico(v_msg.is_test), true);
  return true;
end;
$$;

-- O admin silencia no global por 1 hora, 1 dia, 7 dias ou para sempre, no relógio do banco. O silêncio vigente da
-- pessoa dá lugar ao novo; as denúncias abertas contra ela viram resolvidas; com p_apagar, a mensagem sai junto. Admin
-- não é silenciado.
create or replace function public.chat_global_silenciar(
  p_admin uuid, p_user uuid, p_duracao text, p_motivo text, p_mensagem bigint, p_apagar boolean, p_is_test boolean
)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_agora timestamptz := clock_timestamp();
  v_ate timestamptz;
  v_id uuid;
  v_teste boolean := coalesce(p_is_test, false);
begin
  perform public._chat_global_admin(p_admin);
  if p_duracao is null or p_duracao not in ('1h', '1d', '7d', 'sempre') then
    raise exception 'chat_global_duracao';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user) then
    return jsonb_build_object('ok', false, 'motivo', 'sem_conta');
  end if;
  if p_user = p_admin or exists (select 1 from public.profiles p where p.id = p_user and p.is_admin) then
    return jsonb_build_object('ok', false, 'motivo', 'alvo_admin');
  end if;
  -- A mensagem de referência, se ainda existe, é da própria pessoa: o silêncio nunca apaga a mensagem de outro.
  if p_mensagem is not null and exists (select 1 from public.chat_global_mensagens m where m.id = p_mensagem and m.autor_id <> p_user) then
    return jsonb_build_object('ok', false, 'motivo', 'mensagem_de_outro');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('chat_global:' || p_user::text, 0));
  v_ate := case p_duracao
    when '1h' then v_agora + interval '1 hour'
    when '1d' then v_agora + interval '1 day'
    when '7d' then v_agora + interval '7 days'
  end;
  update public.chat_global_silencios set revogado_em = v_agora, revogado_por = p_admin
   where user_id = p_user and revogado_em is null and (ate is null or ate > v_agora);
  insert into public.chat_global_silencios (user_id, duracao, ate, motivo, mensagem_id, criado_por, criado_em, is_test)
  values (p_user, p_duracao, v_ate, left(btrim(coalesce(p_motivo, '')), 300), p_mensagem, p_admin, v_agora, v_teste)
  returning id into v_id;
  insert into public.chat_global_moderacao (acao, admin_id, alvo_id, mensagem_id, detalhe, is_test)
  values ('silenciar', p_admin, p_user, p_mensagem,
          jsonb_build_object('duracao', p_duracao, 'ate', v_ate, 'motivo', left(btrim(coalesce(p_motivo, '')), 300), 'silencio_id', v_id),
          v_teste);
  update public.chat_global_denuncias
     set status = 'resolvida', resolvida_por = p_admin, resolvida_em = v_agora
   where autor_id = p_user and status = 'aberta' and is_test = v_teste;
  if coalesce(p_apagar, false) and p_mensagem is not null then
    perform public.chat_global_apagar(p_admin, p_mensagem, p_motivo);
  end if;
  return jsonb_build_object('ok', true, 'id', v_id, 'ate', v_ate);
end;
$$;

-- O admin tira o silêncio antes do prazo: a linha fica marcada, com quem tirou.
create or replace function public.chat_global_remover_silencio(p_admin uuid, p_silencio uuid)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_linha public.chat_global_silencios;
begin
  perform public._chat_global_admin(p_admin);
  update public.chat_global_silencios set revogado_em = clock_timestamp(), revogado_por = p_admin
   where id = p_silencio and revogado_em is null
   returning * into v_linha;
  if not found then
    return false;
  end if;
  insert into public.chat_global_moderacao (acao, admin_id, alvo_id, detalhe, is_test)
  values ('remover_silencio', p_admin, v_linha.user_id,
          jsonb_build_object('silencio_id', v_linha.id, 'duracao', v_linha.duracao, 'ate', v_linha.ate), v_linha.is_test);
  return true;
end;
$$;

-- Denunciar: quem escreveu não se denuncia, uma denúncia por pessoa e mensagem, até 5 por pessoa por hora.
create or replace function public.chat_global_denunciar(p_denunciante uuid, p_mensagem bigint, p_motivo text, p_detalhes text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_msg public.chat_global_mensagens;
begin
  select * into v_msg from public.chat_global_mensagens where id = p_mensagem;
  if not found then
    return 'mensagem_inexistente';
  end if;
  if v_msg.autor_id = p_denunciante then
    return 'propria';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('chat_global_denuncia:' || p_denunciante::text, 0));
  if exists (select 1 from public.chat_global_denuncias d where d.mensagem_id = p_mensagem and d.denunciante_id = p_denunciante) then
    return 'ja_denunciou';
  end if;
  if (select count(*) from public.chat_global_denuncias d
       where d.denunciante_id = p_denunciante and d.criada_em > clock_timestamp() - interval '1 hour') >= 5 then
    return 'denuncias_demais';
  end if;
  insert into public.chat_global_denuncias (mensagem_id, autor_id, denunciante_id, texto, motivo, detalhes, is_test)
  values (v_msg.id, v_msg.autor_id, p_denunciante, v_msg.texto, p_motivo, left(btrim(coalesce(p_detalhes, '')), 500), v_msg.is_test);
  return 'ok';
end;
$$;

create or replace function public.chat_global_descartar_denuncia(p_admin uuid, p_denuncia uuid)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_linha public.chat_global_denuncias;
begin
  perform public._chat_global_admin(p_admin);
  update public.chat_global_denuncias
     set status = 'descartada', resolvida_por = p_admin, resolvida_em = clock_timestamp()
   where id = p_denuncia and status = 'aberta'
   returning * into v_linha;
  if not found then
    return false;
  end if;
  insert into public.chat_global_moderacao (acao, admin_id, alvo_id, mensagem_id, texto, detalhe, is_test)
  values ('descartar_denuncia', p_admin, v_linha.autor_id, v_linha.mensagem_id, v_linha.texto,
          jsonb_build_object('denuncia_id', v_linha.id, 'motivo', v_linha.motivo), v_linha.is_test);
  return true;
end;
$$;

-- A mensagem barrada pela lista de palavras fica no registro com os termos achados (sem o texto), no máximo uma linha por
-- pessoa a cada minuto, para quem insiste não encher o banco. Devolve se gravou.
create or replace function public.chat_global_registrar_bloqueio(p_autor uuid, p_termos text[], p_is_test boolean)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('chat_global_bloqueio:' || p_autor::text, 0));
  if exists (select 1 from public.chat_global_moderacao m
              where m.alvo_id = p_autor and m.acao = 'palavra_bloqueada' and m.criada_em > clock_timestamp() - interval '1 minute') then
    return false;
  end if;
  insert into public.chat_global_moderacao (acao, alvo_id, detalhe, is_test)
  values ('palavra_bloqueada', p_autor, jsonb_build_object('termos', to_jsonb(coalesce(p_termos[1:10], '{}'::text[]))), coalesce(p_is_test, false));
  return true;
end;
$$;

-- A guarda (cron do site): mensagens com mais de 30 dias e, em cada ambiente, as que passam das 5.000 mais novas; o
-- registro das barradas pela lista, com mais de 30 dias. As ações do admin e as denúncias ficam.
create or replace function public.chat_global_limpar()
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_antigas integer;
  v_excesso integer := 0;
  v_bloqueios integer;
  v_corte bigint;
  v_n integer;
  v_ambiente boolean;
begin
  delete from public.chat_global_mensagens where criada_em < now() - interval '30 days';
  get diagnostics v_antigas = row_count;
  foreach v_ambiente in array array[false, true] loop
    select m.id into v_corte from public.chat_global_mensagens m
     where m.is_test = v_ambiente order by m.id desc offset 4999 limit 1;
    if v_corte is not null then
      delete from public.chat_global_mensagens where is_test = v_ambiente and id < v_corte;
      get diagnostics v_n = row_count;
      v_excesso := v_excesso + v_n;
    end if;
  end loop;
  delete from public.chat_global_moderacao where acao = 'palavra_bloqueada' and criada_em < now() - interval '30 days';
  get diagnostics v_bloqueios = row_count;
  return jsonb_build_object('antigas', v_antigas, 'excesso', v_excesso, 'bloqueios', v_bloqueios);
end;
$$;

revoke all on function public._chat_global_topico(boolean) from public, anon, authenticated;
revoke all on function public._chat_global_linha(public.chat_global_mensagens) from public, anon, authenticated;
revoke all on function public._chat_global_admin(uuid) from public, anon, authenticated;
revoke all on function public.chat_global_enviar(uuid, text, text, boolean) from public, anon, authenticated;
revoke all on function public.chat_global_recentes(boolean, integer) from public, anon, authenticated;
revoke all on function public.chat_global_apagar(uuid, bigint, text) from public, anon, authenticated;
revoke all on function public.chat_global_silenciar(uuid, uuid, text, text, bigint, boolean, boolean) from public, anon, authenticated;
revoke all on function public.chat_global_remover_silencio(uuid, uuid) from public, anon, authenticated;
revoke all on function public.chat_global_denunciar(uuid, bigint, text, text) from public, anon, authenticated;
revoke all on function public.chat_global_descartar_denuncia(uuid, uuid) from public, anon, authenticated;
revoke all on function public.chat_global_registrar_bloqueio(uuid, text[], boolean) from public, anon, authenticated;
revoke all on function public.chat_global_limpar() from public, anon, authenticated;
grant execute on function public._chat_global_topico(boolean) to service_role;
grant execute on function public._chat_global_linha(public.chat_global_mensagens) to service_role;
grant execute on function public._chat_global_admin(uuid) to service_role;
grant execute on function public.chat_global_enviar(uuid, text, text, boolean) to service_role;
grant execute on function public.chat_global_recentes(boolean, integer) to service_role;
grant execute on function public.chat_global_apagar(uuid, bigint, text) to service_role;
grant execute on function public.chat_global_silenciar(uuid, uuid, text, text, bigint, boolean, boolean) to service_role;
grant execute on function public.chat_global_remover_silencio(uuid, uuid) to service_role;
grant execute on function public.chat_global_denunciar(uuid, bigint, text, text) to service_role;
grant execute on function public.chat_global_descartar_denuncia(uuid, uuid) to service_role;
grant execute on function public.chat_global_registrar_bloqueio(uuid, text[], boolean) to service_role;
grant execute on function public.chat_global_limpar() to service_role;
