-- 209_sala_endereco_antigo.sql: o nome antigo de um canal renomeado continua levando a ele. Renomear muda o
-- endereço (migration 207), e a página de quem estava no canal ficava no nome antigo: ao recarregar, dava 404
-- para o dono e para quem estava dentro, e o link que o PPA já tinha mandado parava de funcionar. Cada canal
-- guarda os endereços que já teve (os 20 mais recentes) e a página leva o antigo ao atual; o nome atual de
-- outra sala vem antes do antigo. O histórico só nasce de renomear: na criação ele começa vazio.
-- Spec: docs/comunicacao/spec.md (R23). Teste: scripts/seguranca/sala-voz.sql (casos EN7 a EN9).

alter table public.voice_rooms add column if not exists old_slugs text[] not null default '{}';

-- O gatilho da 207, que agora guarda o endereço que sai.
create or replace function public.voice_rooms_endereco()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_base text;
  v_slug text;
  v_n integer := 1;
begin
  if tg_op = 'INSERT' then
    new.old_slugs := '{}';
  end if;
  if tg_op = 'UPDATE' and new.slug is not null and new.title is not distinct from old.title
     and not (old.status = 'encerrada' and new.status = 'aberta') then
    return new;
  end if;
  v_base := public.voice_room_slug_base(new.title);
  v_slug := v_base;
  while exists (select 1 from public.voice_rooms r
                 where r.slug = v_slug and r.is_test = new.is_test and r.status = 'aberta' and r.id <> new.id) loop
    v_n := v_n + 1;
    v_slug := rtrim(left(v_base, 36), '-') || '-' || v_n;
  end loop;
  new.slug := v_slug;
  -- O endereço que sai vai para o começo do histórico; voltar a um nome antigo o tira de lá.
  if tg_op = 'UPDATE' and old.slug is not null and old.slug <> v_slug then
    new.old_slugs := (array_prepend(old.slug, array_remove(array_remove(coalesce(old.old_slugs, '{}'), old.slug), v_slug)))[1:20];
  end if;
  return new;
end;
$$;

create index if not exists voice_rooms_enderecos_antigos on public.voice_rooms using gin (old_slugs);
