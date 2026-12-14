-- Rastreio ao vivo da entrega: o celular de quem tocou "Saí para entrega" manda a posição
-- enquanto o pedido está "a caminho" (status transito). A equipe interna vê no mapa.
create table if not exists entrega_posicoes (
  id bigserial primary key,
  solicitacao_id uuid not null references solicitacoes on delete cascade,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  lat double precision not null,
  lng double precision not null,
  precisao real,
  em timestamptz not null default now()
);
create index if not exists entrega_posicoes_sol on entrega_posicoes (solicitacao_id, em desc);
alter table entrega_posicoes enable row level security;
drop policy if exists p_pos_sel on entrega_posicoes;
create policy p_pos_sel on entrega_posicoes for select using (e_interno());
drop policy if exists p_pos_ins on entrega_posicoes;
create policy p_pos_ins on entrega_posicoes for insert with check (
  user_id = auth.uid() and exists (select 1 from solicitacoes s where s.id = solicitacao_id and s.status = 'transito'));
grant select, insert on entrega_posicoes to authenticated;
grant usage on sequence entrega_posicoes_id_seq to authenticated;
select 'ok';
