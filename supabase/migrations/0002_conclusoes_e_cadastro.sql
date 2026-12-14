-- PROPAGAR APP · 0002
--  * Engenheiro/diretor podem dar o ok de "concluída" direto numa atividade (sem RDO). Conta no avanço na hora.
--  * Carga inicial do avanço vinda da planilha de atualização entra aqui com por_nome = 'Planilha de atualização'.
--  * Perfil criado automaticamente quando o diretor convida alguém (dados no metadata do convite).

create table conclusoes (
  atividade_id uuid primary key references atividades on delete cascade,
  obra_id text not null references obras on delete cascade,
  em date not null default current_date,
  por uuid references profiles default auth.uid(),
  por_nome text not null default ''
);
alter table conclusoes enable row level security;
create policy p_conc_sel on conclusoes for select using (ve_obra(obra_id));
create policy p_conc_ins on conclusoes for insert with check (ve_obra(obra_id) and meu_perfil() in ('diretor','engenheiro'));
create policy p_conc_del on conclusoes for delete using (ve_obra(obra_id) and meu_perfil() in ('diretor','engenheiro'));

-- nome de quem marcou, preenchido no servidor
create or replace function conclusao_quem() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.por_nome = '' then new.por_nome := coalesce((select nome from profiles where id = auth.uid()), ''); end if;
  return new;
end $$;
create trigger conc_quem before insert on conclusoes for each row execute function conclusao_quem();

-- atividades concluídas = RDO aprovado OU ok direto do engenheiro/diretor
create or replace function atividades_feitas(o text) returns table(atividade_id uuid)
language sql stable security definer set search_path = public as $$
  select ra.atividade_id from rdo_atividades ra join rdos r on r.id=ra.rdo_id where r.obra_id=o and r.status='aprovado'
  union
  select c.atividade_id from conclusoes c where c.obra_id=o
$$;

create or replace function avanco_obra(o text)
returns table(pct numeric, executado numeric, total numeric)
language sql stable security definer set search_path = public as $$
  with tot as (select coalesce(sum(v.valor),0) t from atividades a join valores v on v.atividade_id=a.id where a.obra_id=o),
  exe as (select coalesce(sum(v.valor),0) e from atividades_feitas(o) f join valores v on v.atividade_id=f.atividade_id)
  select case when tot.t>0 then round(exe.e/tot.t*100,2) else 0 end,
         case when e_diretor() then exe.e end,
         case when e_diretor() then tot.t end
  from tot, exe where ve_obra(o)
$$;

create or replace function avanco_itens(o text)
returns table(item_id uuid, pct numeric, peso numeric)
language sql stable security definer set search_path = public as $$
  with feitas as (select * from atividades_feitas(o)),
  tot as (select coalesce(sum(v.valor),0) t from atividades a join valores v on v.atividade_id=a.id where a.obra_id=o)
  select i.id,
         case when sum(v.valor)>0 then round(sum(case when f.atividade_id is not null then v.valor else 0 end)/sum(v.valor)*100,2) else 0 end,
         case when e_diretor() and (select t from tot)>0 then round(sum(v.valor)/(select t from tot)*100,2) end
  from itens i join atividades a on a.item_id=i.id left join valores v on v.atividade_id=a.id
  left join feitas f on f.atividade_id=a.id
  where i.obra_id=o and ve_obra(o)
  group by i.id
$$;

-- Convite do diretor: auth.admin.inviteUserByEmail(email, {data:{nome, perfil, tel, todas_obras}})
create or replace function novo_usuario() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, nome, email, tel, perfil, todas_obras)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'nome',''), split_part(new.email,'@',1)),
          new.email,
          coalesce(new.raw_user_meta_data->>'tel',''),
          coalesce((new.raw_user_meta_data->>'perfil')::perfil_t, 'encarregado'),
          coalesce((new.raw_user_meta_data->>'todas_obras')::boolean, false))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function novo_usuario();
