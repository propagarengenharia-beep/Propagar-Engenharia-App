-- PROPAGAR APP · esquema inicial (piloto)
-- Regras-chave:
--  * Valores em R$ ficam só na tabela "valores" (RLS: apenas diretor). Os demais veem só % de avanço.
--  * Avanço da obra = soma do valor das atividades concluídas em RDOs aprovados ÷ valor total (função avanco_obra).
--  * Mudanças de status das solicitações passam pela função avancar_solicitacao (valida perfil, grava linha do tempo e estoque).

create extension if not exists pgcrypto;

-- ===== Perfis =====
create type perfil_t as enum ('diretor','engenheiro','encarregado','logistica','motorista','arquiteta','cliente');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  nome text not null,
  email text not null,
  tel text default '',
  perfil perfil_t not null default 'encarregado',
  todas_obras boolean not null default false,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create or replace function meu_perfil() returns perfil_t
language sql stable security definer set search_path = public as $$
  select perfil from profiles where id = auth.uid() and ativo
$$;
create or replace function e_diretor() returns boolean language sql stable as $$ select meu_perfil() = 'diretor' $$;
create or replace function e_interno() returns boolean language sql stable as $$
  select meu_perfil() in ('diretor','engenheiro','encarregado','logistica','motorista') $$;

-- ===== Obras =====
create table obras (
  id text primary key,                -- ex.: o248
  numero int not null unique,
  nome text not null,
  cliente text not null,
  endereco text default '',
  apto text default '',
  status text not null default 'andamento' check (status in ('andamento','concluida','pausada')),
  fonte_valores text default '',
  dropbox_pasta text default '',
  contrato_assinado text,              -- nome do PDF assinado na pasta do Dropbox
  aditivos text[] default '{}',
  responsavel_nome text default '',     -- engenheiro que recebe os avisos (WhatsApp) da obra
  criado_em timestamptz not null default now()
);

create table obra_membros (
  obra_id text references obras on delete cascade,
  user_id uuid references profiles on delete cascade,
  primary key (obra_id, user_id)
);

create or replace function ve_obra(o text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from profiles p where p.id = auth.uid() and p.ativo
                and (p.todas_obras or p.perfil in ('diretor','logistica','motorista')))
      or exists(select 1 from obra_membros m where m.obra_id = o and m.user_id = auth.uid())
$$;

-- ===== Itens do contrato e atividades =====
create table itens (
  id uuid primary key default gen_random_uuid(),
  obra_id text not null references obras on delete cascade,
  cod text not null,
  descricao text not null,
  ordem int not null default 0
);
create table atividades (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references itens on delete cascade,
  obra_id text not null references obras on delete cascade,
  descricao text not null,
  ordem int not null default 0
);
-- Valores em R$ separados: só o diretor lê/escreve
create table valores (
  atividade_id uuid primary key references atividades on delete cascade,
  valor numeric(14,2) not null default 0
);

-- ===== RDO =====
create table rdos (
  id uuid primary key default gen_random_uuid(),
  obra_id text not null references obras on delete cascade,
  data date not null,
  status text not null default 'rascunho' check (status in ('rascunho','enviado','aprovado')),
  clima jsonb not null default '{}'::jsonb,       -- {manha, tarde, temp, praticavel, auto}
  mao_de_obra jsonb not null default '[]'::jsonb, -- [{funcao, qtd}]
  equipamentos jsonb not null default '[]'::jsonb,
  ocorrencias text default '',
  criado_por uuid references profiles default auth.uid(),
  criado_em timestamptz not null default now(),
  enviado_por uuid references profiles,
  enviado_em timestamptz,
  aprovado_por uuid references profiles,
  aprovado_em timestamptz
);
create table rdo_atividades (
  rdo_id uuid references rdos on delete cascade,
  atividade_id uuid references atividades on delete cascade,
  primary key (rdo_id, atividade_id)
);
create table rdo_fotos (
  id uuid primary key default gen_random_uuid(),
  rdo_id uuid not null references rdos on delete cascade,
  path text not null,             -- storage: fotos/rdo/<rdo_id>/<arquivo>.jpg
  legenda text default '',
  tirada_em timestamptz not null default now()
);

-- Só diretor/engenheiro aprovam
create or replace function rdo_guarda() returns trigger language plpgsql as $$
begin
  if new.status = 'aprovado' and (old.status is distinct from 'aprovado') then
    if meu_perfil() not in ('diretor','engenheiro') then raise exception 'Só diretor ou engenheiro aprovam RDO'; end if;
    new.aprovado_por := auth.uid(); new.aprovado_em := now();
  end if;
  if new.status = 'enviado' and (old.status is distinct from 'enviado') then
    new.enviado_por := auth.uid(); new.enviado_em := now();
  end if;
  return new;
end $$;
create trigger rdo_guarda before update on rdos for each row execute function rdo_guarda();

-- Avanço físico ponderado (só RDO aprovado conta). Retorna só % para quem não é diretor.
create or replace function avanco_obra(o text)
returns table(pct numeric, executado numeric, total numeric)
language sql stable security definer set search_path = public as $$
  with tot as (select coalesce(sum(v.valor),0) t from atividades a join valores v on v.atividade_id=a.id where a.obra_id=o),
  feitas as (select distinct ra.atividade_id from rdo_atividades ra join rdos r on r.id=ra.rdo_id
             where r.obra_id=o and r.status='aprovado'),
  exe as (select coalesce(sum(v.valor),0) e from feitas f join valores v on v.atividade_id=f.atividade_id)
  select case when tot.t>0 then round(exe.e/tot.t*100,2) else 0 end,
         case when e_diretor() then exe.e end,
         case when e_diretor() then tot.t end
  from tot, exe where ve_obra(o)
$$;

create or replace function avanco_itens(o text)
returns table(item_id uuid, pct numeric, peso numeric)
language sql stable security definer set search_path = public as $$
  with feitas as (select distinct ra.atividade_id from rdo_atividades ra join rdos r on r.id=ra.rdo_id
                  where r.obra_id=o and r.status='aprovado'),
  tot as (select coalesce(sum(v.valor),0) t from atividades a join valores v on v.atividade_id=a.id where a.obra_id=o)
  select i.id,
         case when sum(v.valor)>0 then round(sum(case when f.atividade_id is not null then v.valor else 0 end)/sum(v.valor)*100,2) else 0 end,
         case when e_diretor() and (select t from tot)>0 then round(sum(v.valor)/(select t from tot)*100,2) end
  from itens i join atividades a on a.item_id=i.id left join valores v on v.atividade_id=a.id
  left join feitas f on f.atividade_id=a.id
  where i.obra_id=o and ve_obra(o)
  group by i.id
$$;

-- ===== Estoque =====
create table materiais (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  un text not null default 'un',
  saldo numeric(12,2) not null default 0,
  local text default 'A definir',
  foto_path text,
  criado_em timestamptz not null default now()
);
create table movimentos (
  id uuid primary key default gen_random_uuid(),
  em timestamptz not null default now(),
  tipo text not null check (tipo in ('entrada','saida')),
  material_id uuid not null references materiais,
  qtd numeric(12,2) not null,
  obra_id text references obras,
  local text default '',
  ref text default '',
  por uuid references profiles default auth.uid()
);

-- ===== Solicitações (pedido de material, retirada, organização) =====
create table solicitacoes (
  id uuid primary key default gen_random_uuid(),
  num serial unique,
  tipo text not null check (tipo in ('material','retirada','organizacao')),
  obra_id text not null references obras,
  status text not null default 'solicitado'
    check (status in ('solicitado','separacao','compra','transito','entregue','agendado','coletado','concluido')),
  precisa_ate date not null default current_date,
  obs text default '',
  texto_original text default '',      -- o que a pessoa escreveu/falou (lista por IA)
  criado_por uuid references profiles default auth.uid(),
  criado_em timestamptz not null default now(),
  urgente_em timestamptz,
  urgente_por uuid references profiles
);
create table solicitacao_itens (
  solicitacao_id uuid references solicitacoes on delete cascade,
  material_id uuid references materiais,
  qtd numeric(12,2) not null check (qtd > 0),
  primary key (solicitacao_id, material_id)
);
create table solicitacao_eventos (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null references solicitacoes on delete cascade,
  status text not null,                 -- status novo, 'urgente', 'nao_urgente', 'whatsapp'
  em timestamptz not null default now(),
  por uuid references profiles default auth.uid(),
  foto_path text,
  lat double precision, lng double precision,
  extra jsonb default '{}'::jsonb
);

create or replace function nova_solicitacao_evento() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into solicitacao_eventos(solicitacao_id,status,por) values (new.id,'solicitado',new.criado_por); return new; end $$;
create trigger sol_criada after insert on solicitacoes for each row execute function nova_solicitacao_evento();

-- Transições permitidas e quem pode fazer
create or replace function avancar_solicitacao(sid uuid, novo text, foto text default null, plat double precision default null, plng double precision default null)
returns void language plpgsql security definer set search_path = public as $$
declare s solicitacoes; p perfil_t := meu_perfil(); it record; ok boolean := false;
begin
  select * into s from solicitacoes where id = sid for update;
  if s.id is null or not ve_obra(s.obra_id) then raise exception 'Solicitação não encontrada'; end if;
  if s.tipo = 'material' then
    ok := (s.status='solicitado' and novo in ('separacao','compra') and p in ('diretor','logistica','motorista'))
       or (s.status in ('separacao','compra') and novo='transito' and p in ('diretor','logistica','motorista'))
       or (s.status='transito' and novo='entregue' and (p in ('diretor','logistica','motorista') and foto is not null or p in ('engenheiro','encarregado')));
  elsif s.tipo = 'retirada' then
    ok := (s.status='solicitado' and novo='agendado' and p in ('diretor','logistica'))
       or (s.status='agendado' and novo='coletado' and foto is not null and p in ('diretor','logistica','motorista'))
       or (s.status in ('coletado','agendado') and novo='concluido' and p in ('diretor','logistica'));
  else
    ok := (s.status='solicitado' and novo='agendado' and p in ('diretor','logistica'))
       or (s.status in ('solicitado','agendado') and novo='concluido' and foto is not null and p in ('diretor','engenheiro','encarregado','logistica','motorista'));
  end if;
  if not ok then raise exception 'Mudança de % para % não permitida para %', s.status, novo, p; end if;

  -- estoque
  if s.tipo='material' and novo='separacao' then
    for it in select * from solicitacao_itens where solicitacao_id=sid loop
      update materiais set saldo = saldo - it.qtd where id = it.material_id;
      insert into movimentos(tipo,material_id,qtd,obra_id,local,ref) select 'saida',it.material_id,it.qtd,s.obra_id,m.local,'Pedido '||s.num from materiais m where m.id=it.material_id;
    end loop;
  elsif s.tipo='retirada' and novo='concluido' then
    for it in select * from solicitacao_itens where solicitacao_id=sid loop
      update materiais set saldo = saldo + it.qtd where id = it.material_id;
      insert into movimentos(tipo,material_id,qtd,obra_id,local,ref) select 'entrada',it.material_id,it.qtd,s.obra_id,m.local,'Retirada '||s.num from materiais m where m.id=it.material_id;
    end loop;
  end if;

  update solicitacoes set status = novo where id = sid;
  insert into solicitacao_eventos(solicitacao_id,status,foto_path,lat,lng) values (sid,novo,foto,plat,plng);
  -- O aviso de WhatsApp ao engenheiro é disparado por um webhook do banco (Edge Function) ao inserir evento 'entregue'/'coletado'.
end $$;

create or replace function marcar_urgente(sid uuid, urgente boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if meu_perfil() not in ('diretor','engenheiro') then raise exception 'Só diretor ou engenheiro marcam urgência'; end if;
  update solicitacoes set urgente_em = case when urgente then now() end, urgente_por = case when urgente then auth.uid() end
   where id = sid and ve_obra(obra_id);
  insert into solicitacao_eventos(solicitacao_id,status) values (sid, case when urgente then 'urgente' else 'nao_urgente' end);
end $$;

-- ===== RLS =====
alter table profiles enable row level security;
alter table obras enable row level security;
alter table obra_membros enable row level security;
alter table itens enable row level security;
alter table atividades enable row level security;
alter table valores enable row level security;
alter table rdos enable row level security;
alter table rdo_atividades enable row level security;
alter table rdo_fotos enable row level security;
alter table materiais enable row level security;
alter table movimentos enable row level security;
alter table solicitacoes enable row level security;
alter table solicitacao_itens enable row level security;
alter table solicitacao_eventos enable row level security;

create policy p_profiles_sel on profiles for select using (id = auth.uid() or e_interno());
create policy p_profiles_dir on profiles for all using (e_diretor()) with check (e_diretor());

create policy p_obras_sel on obras for select using (ve_obra(id));
create policy p_obras_dir on obras for all using (e_diretor()) with check (e_diretor());
create policy p_membros_sel on obra_membros for select using (user_id = auth.uid() or e_diretor());
create policy p_membros_dir on obra_membros for all using (e_diretor()) with check (e_diretor());

create policy p_itens_sel on itens for select using (ve_obra(obra_id) and e_interno());
create policy p_itens_dir on itens for all using (e_diretor()) with check (e_diretor());
create policy p_ativ_sel on atividades for select using (ve_obra(obra_id) and e_interno());
create policy p_ativ_dir on atividades for all using (e_diretor()) with check (e_diretor());
create policy p_valores_dir on valores for all using (e_diretor()) with check (e_diretor());

create policy p_rdos_sel on rdos for select using (ve_obra(obra_id) and (e_interno() or status = 'aprovado'));
create policy p_rdos_ins on rdos for insert with check (ve_obra(obra_id) and meu_perfil() in ('diretor','engenheiro','encarregado'));
create policy p_rdos_upd on rdos for update using (ve_obra(obra_id) and meu_perfil() in ('diretor','engenheiro','encarregado') and (status <> 'aprovado' or e_diretor()))
  with check (ve_obra(obra_id) and meu_perfil() in ('diretor','engenheiro','encarregado'));
create policy p_rdos_del on rdos for delete using (e_diretor() or (status='rascunho' and criado_por = auth.uid()));
create policy p_rdoat_sel on rdo_atividades for select using (exists(select 1 from rdos r where r.id=rdo_id and ve_obra(r.obra_id) and (e_interno() or r.status='aprovado')));
create policy p_rdoat_all on rdo_atividades for all using (exists(select 1 from rdos r where r.id=rdo_id and ve_obra(r.obra_id) and r.status<>'aprovado' and meu_perfil() in ('diretor','engenheiro','encarregado')))
  with check (exists(select 1 from rdos r where r.id=rdo_id and ve_obra(r.obra_id) and meu_perfil() in ('diretor','engenheiro','encarregado')));
create policy p_rdofoto_sel on rdo_fotos for select using (exists(select 1 from rdos r where r.id=rdo_id and ve_obra(r.obra_id) and (e_interno() or r.status='aprovado')));
create policy p_rdofoto_all on rdo_fotos for all using (exists(select 1 from rdos r where r.id=rdo_id and ve_obra(r.obra_id) and meu_perfil() in ('diretor','engenheiro','encarregado')))
  with check (exists(select 1 from rdos r where r.id=rdo_id and ve_obra(r.obra_id) and meu_perfil() in ('diretor','engenheiro','encarregado')));

create policy p_mat_sel on materiais for select using (e_interno());
create policy p_mat_ins on materiais for insert with check (meu_perfil() in ('diretor','logistica','engenheiro','encarregado'));  -- material novo vindo da lista por IA entra com saldo 0
create policy p_mat_upd on materiais for update using (meu_perfil() in ('diretor','logistica'));
create policy p_mov_sel on movimentos for select using (meu_perfil() in ('diretor','logistica','motorista'));
create policy p_mov_ins on movimentos for insert with check (meu_perfil() in ('diretor','logistica'));

create policy p_sol_sel on solicitacoes for select using (ve_obra(obra_id) and e_interno());
create policy p_sol_ins on solicitacoes for insert with check (ve_obra(obra_id) and meu_perfil() in ('diretor','engenheiro','encarregado','logistica'));
create policy p_solit_sel on solicitacao_itens for select using (exists(select 1 from solicitacoes s where s.id=solicitacao_id and ve_obra(s.obra_id) and e_interno()));
create policy p_solit_ins on solicitacao_itens for insert with check (exists(select 1 from solicitacoes s where s.id=solicitacao_id and s.criado_por=auth.uid() and s.status='solicitado'));
create policy p_solev_sel on solicitacao_eventos for select using (exists(select 1 from solicitacoes s where s.id=solicitacao_id and ve_obra(s.obra_id) and e_interno()));

-- ===== Storage (fotos) =====
insert into storage.buckets (id, name, public) values ('fotos','fotos', false) on conflict do nothing;
create policy "fotos_ler" on storage.objects for select using (bucket_id = 'fotos' and auth.role() = 'authenticated');
create policy "fotos_enviar" on storage.objects for insert with check (bucket_id = 'fotos' and auth.role() = 'authenticated');
