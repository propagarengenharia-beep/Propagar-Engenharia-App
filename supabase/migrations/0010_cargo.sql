-- Cargo exibido (opcional): ex. "Financeiro", "Engenheira". Não muda acesso; o acesso vem do perfil.
alter table profiles add column if not exists cargo text;

create or replace function definir_cargo(usuario uuid, cargo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not e_diretor() then raise exception 'Só a diretoria define o cargo'; end if;
  update profiles set cargo = nullif(trim(definir_cargo.cargo), '') where id = usuario;
end $$;
grant execute on function definir_cargo(uuid, text) to authenticated;
select 'ok';
