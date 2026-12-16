-- Checklist da obra no RDO (pedido do usuário 16/12/2026): a pessoa escreve ou fala o que falta,
-- a IA gera os itens e cada RDO seguinte da mesma obra continua do ponto em que parou,
-- até tudo estar concluído. Muito usado na finalização da obra.
create table if not exists obra_checklist (
  id uuid primary key default gen_random_uuid(),
  obra_id text not null references obras on delete cascade,
  texto text not null check (length(trim(texto)) > 0),
  criado_por uuid not null default auth.uid() references profiles on delete cascade,
  criado_em timestamptz not null default now(),
  rdo_id uuid references rdos on delete set null,        -- RDO em que o item foi criado
  feito_em timestamptz,
  feito_por uuid references profiles on delete set null,
  feito_rdo uuid references rdos on delete set null      -- RDO em que foi marcado como concluído
);
create index if not exists obra_checklist_obra on obra_checklist (obra_id, criado_em);
alter table obra_checklist enable row level security;

create or replace function faz_rdo() returns boolean language sql stable as $$
  select meu_perfil() in ('diretor','engenheiro','encarregado') $$;

drop policy if exists p_chk_sel on obra_checklist;
create policy p_chk_sel on obra_checklist for select using (e_interno() and ve_obra(obra_id));
drop policy if exists p_chk_ins on obra_checklist;
create policy p_chk_ins on obra_checklist for insert with check (criado_por = auth.uid() and faz_rdo() and ve_obra(obra_id));
drop policy if exists p_chk_upd on obra_checklist;
create policy p_chk_upd on obra_checklist for update using (faz_rdo() and ve_obra(obra_id)) with check (faz_rdo() and ve_obra(obra_id));
drop policy if exists p_chk_del on obra_checklist;
create policy p_chk_del on obra_checklist for delete using (criado_por = auth.uid() or e_diretor());
grant select, insert, update, delete on obra_checklist to authenticated;

-- Marcar/desmarcar grava quem e quando pelo servidor (não dá para forjar o autor)
create or replace function chk_guarda() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.obra_id <> old.obra_id or new.criado_por <> old.criado_por or new.criado_em <> old.criado_em then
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
drop trigger if exists chk_guarda on obra_checklist;
create trigger chk_guarda before update on obra_checklist for each row execute function chk_guarda();
select 'ok';
