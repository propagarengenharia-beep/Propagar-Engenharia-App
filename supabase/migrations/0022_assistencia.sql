-- Assistência técnica como módulo próprio (pedido do usuário 16/12/2026): um diário separado das obras,
-- porque é depois da entrega. A obra é digitada livremente. Cada assistência tem registros
-- (comentário + fotos/vídeos, com autor, data e hora) e o mesmo checklist com IA do RDO.
create sequence if not exists assist_num_seq;
create table if not exists assistencias (
  id uuid primary key default gen_random_uuid(),
  num int not null unique default nextval('assist_num_seq'),
  obra text not null check (length(trim(obra)) > 0),
  cliente text,
  endereco text,
  descricao text,
  status text not null default 'aberta' check (status in ('aberta','concluida')),
  criado_por uuid not null default auth.uid() references profiles on delete cascade,
  criado_em timestamptz not null default now(),
  concluida_em timestamptz,
  concluida_por uuid references profiles on delete set null
);
alter sequence assist_num_seq owned by assistencias.num;
create index if not exists assistencias_status on assistencias (status, criado_em desc);

create table if not exists assist_registros (
  id uuid primary key default gen_random_uuid(),
  assist_id uuid not null references assistencias on delete cascade,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  em timestamptz not null default now(),
  texto text not null default '',
  midias jsonb not null default '[]'::jsonb,           -- [{path, tipo: foto|video}] em fotos/assist/<id>/
  check (length(trim(texto)) > 0 or jsonb_array_length(midias) > 0)
);
create index if not exists assist_registros_a on assist_registros (assist_id, em);

-- Quem usa: equipe interna de campo e escritório (motorista não)
create or replace function e_assist() returns boolean language sql stable as $$
  select meu_perfil() in ('diretor','engenheiro','encarregado','logistica') $$;

alter table assistencias enable row level security;
drop policy if exists p_as_sel on assistencias;
create policy p_as_sel on assistencias for select using (e_assist());
drop policy if exists p_as_ins on assistencias;
create policy p_as_ins on assistencias for insert with check (e_assist() and criado_por = auth.uid());
drop policy if exists p_as_upd on assistencias;
create policy p_as_upd on assistencias for update using (e_assist()) with check (e_assist());
drop policy if exists p_as_del on assistencias;
create policy p_as_del on assistencias for delete using (e_diretor());
grant select, insert, update, delete on assistencias to authenticated;
grant usage on sequence assist_num_seq to authenticated;

alter table assist_registros enable row level security;
drop policy if exists p_ar_sel on assist_registros;
create policy p_ar_sel on assist_registros for select using (e_assist());
drop policy if exists p_ar_ins on assist_registros;
create policy p_ar_ins on assist_registros for insert with check (e_assist() and user_id = auth.uid());
drop policy if exists p_ar_del on assist_registros;
create policy p_ar_del on assist_registros for delete using (user_id = auth.uid() or e_diretor());
grant select, insert, delete on assist_registros to authenticated;

-- Concluir/reabrir grava quem e quando pelo servidor; número e autor não mudam
create or replace function assist_guarda() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.num := old.num; new.criado_por := old.criado_por; new.criado_em := old.criado_em;
  if new.status = 'concluida' and old.status <> 'concluida' then
    new.concluida_em := now(); new.concluida_por := auth.uid();
  elsif new.status = 'aberta' then
    new.concluida_em := null; new.concluida_por := null;
  else
    new.concluida_em := old.concluida_em; new.concluida_por := old.concluida_por;
  end if;
  return new;
end $$;
drop trigger if exists assist_guarda on assistencias;
create trigger assist_guarda before update on assistencias for each row execute function assist_guarda();

-- O checklist (0021) passa a servir também para a assistência
alter table obra_checklist alter column obra_id drop not null;
alter table obra_checklist add column if not exists assist_id uuid references assistencias on delete cascade;
alter table obra_checklist drop constraint if exists chk_alvo;
alter table obra_checklist add constraint chk_alvo check (num_nonnulls(obra_id, assist_id) = 1);
create index if not exists obra_checklist_assist on obra_checklist (assist_id, criado_em);

drop policy if exists p_chk_sel on obra_checklist;
create policy p_chk_sel on obra_checklist for select using (
  (obra_id is not null and e_interno() and ve_obra(obra_id)) or (assist_id is not null and e_assist()));
drop policy if exists p_chk_ins on obra_checklist;
create policy p_chk_ins on obra_checklist for insert with check (criado_por = auth.uid() and (
  (obra_id is not null and faz_rdo() and ve_obra(obra_id)) or (assist_id is not null and e_assist())));
drop policy if exists p_chk_upd on obra_checklist;
create policy p_chk_upd on obra_checklist for update
  using ((obra_id is not null and faz_rdo() and ve_obra(obra_id)) or (assist_id is not null and e_assist()))
  with check ((obra_id is not null and faz_rdo() and ve_obra(obra_id)) or (assist_id is not null and e_assist()));

create or replace function chk_guarda() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.obra_id is distinct from old.obra_id or new.assist_id is distinct from old.assist_id
     or new.criado_por <> old.criado_por or new.criado_em <> old.criado_em then
    raise exception 'Não é possível mudar a obra ou o autor do item';
  end if;
  if new.feito_em is not null and old.feito_em is null then
    new.feito_em := now(); new.feito_por := auth.uid();
  elsif new.feito_em is null then
    new.feito_por := null; new.feito_rdo := null;
  else
    new.feito_em := old.feito_em; new.feito_por := old.feito_por;
  end if;
  return new;
end $$;

-- Traz o que já foi lançado na obra 00 (Assistência técnica) como assistências, com as mesmas fotos.
-- Cada RDO da obra 00 vira uma assistência (a obra não foi informada no RDO: fica para completar).
insert into assistencias (id, obra, descricao, criado_por, criado_em)
select r.id, 'Obra a informar (lançada na obra 00 em ' || to_char(r.data, 'DD/MM/YYYY') || ')',
       nullif(trim(coalesce((select string_agg(n.texto, E'\n' order by n.em) from rdo_notas n where n.rdo_id = r.id), '')), ''),
       r.criado_por, r.criado_em
from rdos r
where r.obra_id = 'o0' and r.criado_por is not null
  and not exists (select 1 from assistencias a where a.id = r.id);
insert into assist_registros (assist_id, user_id, em, texto, midias)
select r.id, coalesce(r.enviado_por, r.criado_por), coalesce(r.enviado_em, r.criado_em),
       coalesce((select string_agg(case n.tipo when 'ocorrencia' then 'Ocorrência: ' else '' end || n.texto, E'\n' order by n.em) from rdo_notas n where n.rdo_id = r.id), ''),
       coalesce((select jsonb_agg(jsonb_build_object('path', f.path, 'tipo', case when f.path ~* '\.(mp4|mov|webm|m4v|3gp)$' then 'video' else 'foto' end) order by f.tirada_em) from rdo_fotos f where f.rdo_id = r.id), '[]'::jsonb)
from rdos r
where r.obra_id = 'o0' and r.criado_por is not null
  and exists (select 1 from rdo_fotos f where f.rdo_id = r.id union all select 1 from rdo_notas n where n.rdo_id = r.id)
  and not exists (select 1 from assist_registros x where x.assist_id = r.id);
select 'ok';
