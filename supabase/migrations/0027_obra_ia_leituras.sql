-- Nova obra: leitura do contrato e da planilha do orçamento com IA.
-- A leitura roda numa função de fundo da Netlify (pode levar mais de 30 s) e grava o resultado aqui;
-- a tela fica consultando esta linha até ficar pronta.
create table if not exists obra_ia_leituras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  arquivos jsonb not null default '[]',
  status text not null default 'lendo' check (status in ('lendo', 'pronto', 'erro')),
  resultado jsonb,
  erro text,
  criado_em timestamptz not null default now(),
  fim_em timestamptz
);
alter table obra_ia_leituras enable row level security;
drop policy if exists oia_sel on obra_ia_leituras;
drop policy if exists oia_ins on obra_ia_leituras;
drop policy if exists oia_upd on obra_ia_leituras;
create policy oia_sel on obra_ia_leituras for select using (user_id = auth.uid());
create policy oia_ins on obra_ia_leituras for insert with check (user_id = auth.uid() and coalesce(e_diretor(), false));
create policy oia_upd on obra_ia_leituras for update using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on obra_ia_leituras from anon;
grant select, insert, update on obra_ia_leituras to authenticated;
