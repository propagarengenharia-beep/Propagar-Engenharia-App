-- Ocorrências e Comentários do RDO separados, como no Diário de Obra (pedido do usuário 15/12/2026).
-- Ocorrência = problema/algo errado. Comentário = recado do dia a dia. Cada um com autor, data e hora.
create table if not exists rdo_notas (
  id uuid primary key default gen_random_uuid(),
  rdo_id uuid not null references rdos on delete cascade,
  tipo text not null check (tipo in ('ocorrencia','comentario')),
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  texto text not null check (length(trim(texto)) > 0),
  em timestamptz not null default now()
);
create index if not exists rdo_notas_rdo on rdo_notas (rdo_id, em);
alter table rdo_notas enable row level security;
-- Só a equipe interna vê e escreve (cliente e arquiteta não veem ocorrências nem recados internos)
drop policy if exists p_notas_sel on rdo_notas;
create policy p_notas_sel on rdo_notas for select using (e_interno() and exists (select 1 from rdos r where r.id = rdo_id and ve_obra(r.obra_id)));
drop policy if exists p_notas_ins on rdo_notas;
create policy p_notas_ins on rdo_notas for insert with check (user_id = auth.uid() and e_interno() and exists (select 1 from rdos r where r.id = rdo_id and ve_obra(r.obra_id)));
drop policy if exists p_notas_del on rdo_notas;
create policy p_notas_del on rdo_notas for delete using (user_id = auth.uid() or e_diretor());
grant select, insert, delete on rdo_notas to authenticated;
-- O texto antigo de "Ocorrências e observações" vira uma ocorrência de quem criou o RDO
insert into rdo_notas (rdo_id, tipo, user_id, texto, em)
select r.id, 'ocorrencia', r.criado_por, r.ocorrencias, coalesce(r.enviado_em, r.criado_em)
from rdos r
where coalesce(trim(r.ocorrencias), '') <> '' and r.criado_por is not null
  and not exists (select 1 from rdo_notas n where n.rdo_id = r.id);
select 'ok';
