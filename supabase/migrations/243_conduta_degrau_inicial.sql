-- 243_conduta_degrau_inicial.sql: na liga, o abandono de propósito e o AFK já começam na baixa prioridade (decisão do
-- PPA de 02/12/2026; spec em docs/conduta/spec.md, "Degraus"). O degrau inicial de cada saída que pune sozinha fica na
-- configuração, ajustável no /admin/conduta, e a gravação recusa punição automática abaixo dele. A escada continua
-- decidida pelo servidor (src/lib/conduta/degraus.ts). Teste: scripts/seguranca/conduta.sql.

-- 1. O degrau em que começa cada saída que pune sozinha: clique em abandonar e AFK no 2, queda não tolerada no 1.
alter table public.conduta_config
  add column if not exists degrau_inicial_abandono_clicado smallint not null default 2
    constraint conduta_config_inicial_clicado check (degrau_inicial_abandono_clicado between 1 and 10),
  add column if not exists degrau_inicial_afk smallint not null default 2
    constraint conduta_config_inicial_afk check (degrau_inicial_afk between 1 and 10),
  add column if not exists degrau_inicial_abandono_queda smallint not null default 1
    constraint conduta_config_inicial_queda check (degrau_inicial_abandono_queda between 1 and 10);

-- 2. A gravação (a da 240, mais a conferência do degrau inicial na punição automática).
create or replace function public._conduta_gravar_punicao(
  p_user uuid, p_lobby uuid, p_dota text, p_decisao jsonb, p_origem text, p_fonte text, p_detalhe jsonb,
  p_admin uuid, p_observacao text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cfg record;
  v_degrau record;
  v_punicao text := p_decisao->>'punicao';
  v_nivel smallint := nullif(p_decisao->>'degrau', '')::smallint;
  v_tolerancia boolean := coalesce((p_decisao->>'tolerancia')::boolean, false);
  v_inicial smallint;
  v_id uuid;
begin
  -- Uma decisão por jogador de cada vez: a contagem lida pelo servidor tem de ser a de agora.
  perform pg_advisory_xact_lock(hashtext('conduta:' || p_user::text));
  select * into v_cfg from public.conduta_config where id = 1;
  if (p_decisao ? 'contagem') and (p_decisao->>'contagem')::int <> public._conduta_contagem(p_user, v_cfg.janela_degraus_dias) then
    raise exception 'conduta_conflito: o histórico de % mudou', p_user using errcode = 'P0001';
  end if;
  if v_tolerancia then
    if v_punicao <> 'aviso' or v_nivel is not null then raise exception 'conduta_decisao_invalida: tolerância só dá aviso'; end if;
  else
    select * into v_degrau from public.conduta_degraus where degrau = v_nivel;
    if not found or v_degrau.punicao <> v_punicao
       or v_degrau.partidas is distinct from nullif(p_decisao->>'partidas', '')::int
       or v_degrau.dias is distinct from nullif(p_decisao->>'dias', '')::int then
      raise exception 'conduta_decisao_invalida: o degrau % não é %', v_nivel, v_punicao;
    end if;
  end if;
  -- Punição automática nunca abaixo do degrau inicial da saída; o último degrau da tabela é o teto, como no servidor.
  if p_origem = 'automatica' and not v_tolerancia then
    v_inicial := case
      when p_decisao->>'motivo' = 'afk' then v_cfg.degrau_inicial_afk
      when p_decisao->>'motivo' = 'abandono' and p_detalhe->>'saida' = '3' then v_cfg.degrau_inicial_abandono_clicado
      when p_decisao->>'motivo' = 'abandono' then v_cfg.degrau_inicial_abandono_queda
      else 1
    end;
    if v_nivel < least(v_inicial, (select max(d.degrau) from public.conduta_degraus d)) then
      raise exception 'conduta_decisao_invalida: % começa no degrau %', p_decisao->>'motivo', v_inicial;
    end if;
  end if;
  insert into public.conduta_extrato (
    user_id, steam_id_64, motivo, punicao, degrau, tolerancia, partidas, dias, ate, lobby_id, dota_match_id,
    origem, fonte, detalhe, observacao, decidido_por
  ) values (
    p_user, (select sl.steam_id_64 from public.steam_links sl where sl.user_id = p_user), p_decisao->>'motivo', v_punicao,
    v_nivel, v_tolerancia, nullif(p_decisao->>'partidas', '')::int, nullif(p_decisao->>'dias', '')::int,
    nullif(p_decisao->>'ate', '')::timestamptz, p_lobby, p_dota, p_origem, p_fonte, coalesce(p_detalhe, '{}'::jsonb),
    nullif(trim(coalesce(p_observacao, '')), ''), p_admin
  )
  returning id into v_id;
  if v_punicao in ('suspensao', 'banimento') then
    perform public._conduta_tirar_da_fila(p_user);
  end if;
  return v_id;
end;
$$;

-- O replace mantém dono e permissões; repetir as da 240 deixa a migration de pé sozinha.
revoke all on function public._conduta_gravar_punicao(uuid, uuid, text, jsonb, text, text, jsonb, uuid, text) from public, anon, authenticated;
grant execute on function public._conduta_gravar_punicao(uuid, uuid, text, jsonb, text, text, jsonb, uuid, text) to service_role;
