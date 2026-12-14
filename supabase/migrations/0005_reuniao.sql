-- Pauta da reunião semanal (quinta-feira). Só a diretoria vê e mexe.
create table if not exists reuniao_notas (
  id uuid primary key default gen_random_uuid(),
  texto text not null,
  obra_id text references obras on delete set null,
  urgente boolean not null default false,
  criado_por uuid references profiles default auth.uid(),
  criado_em timestamptz not null default now(),
  tratado_em timestamptz,
  tratado_por uuid references profiles,
  reuniao_data date,          -- quinta em que foi tratado
  decisao text default ''
);
alter table reuniao_notas enable row level security;
drop policy if exists p_reuniao_dir on reuniao_notas;
create policy p_reuniao_dir on reuniao_notas for all using (e_diretor()) with check (e_diretor());
select count(*) as notas from reuniao_notas;
