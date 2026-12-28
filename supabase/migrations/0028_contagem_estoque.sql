-- PROPAGAR APP · 0028 · Contagem do estoque (falada na Alexa do galpão ou feita no app).
-- NÃO aplicada ainda. O saldo passa a ser o contado, a diferença vira movimento e fica registrado quem contou.
begin;
create table if not exists contagens (
  id uuid primary key,                 -- vem de quem chama: repetir o mesmo id não grava duas vezes
  em timestamptz not null default now(),
  por uuid references profiles default auth.uid(),
  material_id uuid not null references materiais on delete cascade,
  antes numeric(12,2) not null,
  contado numeric(12,2) not null check (contado >= 0),
  origem text not null default 'app' check (origem in ('app','alexa'))
);
create index if not exists contagens_material on contagens (material_id, em desc);
alter table contagens enable row level security;
drop policy if exists p_cont_sel on contagens;
create policy p_cont_sel on contagens for select using (e_interno());
revoke all on contagens from public, anon, authenticated;
grant select on contagens to authenticated;   -- gravar, só pela função abaixo

-- 'ok' = gravado; 'mudou' = o saldo não é mais o que a pessoa viu ou ouviu (nada gravado, confirmar de novo)
create or replace function gravar_contagem(p_id uuid, p_material uuid, p_contado numeric, p_visto numeric, p_origem text default 'app') returns text
language plpgsql security definer set search_path = public as $$
declare m materiais; dif numeric;
begin
  if not coalesce(meu_perfil() in ('diretor','logistica') or faz_logistica(), false) then raise exception 'Só diretoria ou logística gravam contagem'; end if;
  if p_id is null or p_contado is null or p_contado < 0 or p_contado > 1000000 then raise exception 'Quantidade inválida'; end if;
  select * into m from materiais where id = p_material for update;
  if m.id is null then raise exception 'Material não encontrado'; end if;
  if exists (select 1 from contagens where id = p_id) then return 'ok'; end if;
  if m.saldo is distinct from p_visto then return 'mudou'; end if;
  insert into contagens(id, material_id, antes, contado, origem) values (p_id, m.id, m.saldo, p_contado, p_origem);
  dif := round(p_contado, 2) - m.saldo;
  if dif <> 0 then
    update materiais set saldo = round(p_contado, 2) where id = m.id;
    insert into movimentos(tipo, material_id, qtd, local, ref)
      values (case when dif > 0 then 'entrada' else 'saida' end, m.id, abs(dif), coalesce(m.local, ''), 'Contagem' || case when p_origem = 'alexa' then ' (Alexa)' else '' end);
  end if;
  return 'ok';
end $$;
revoke execute on function gravar_contagem(uuid,uuid,numeric,numeric,text) from public, anon;
grant execute on function gravar_contagem(uuid,uuid,numeric,numeric,text) to authenticated;
commit;
select 'ok';
