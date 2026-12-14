-- Foto de perfil de cada pessoa (aparece no feed e nos comentários)
alter table profiles add column if not exists foto text;
create or replace function minha_foto(caminho text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Faça login'; end if;
  if caminho is not null and caminho not like 'perfil/' || auth.uid() || '/%' then raise exception 'Caminho inválido'; end if;
  update profiles set foto = caminho where id = auth.uid();
end $$;
revoke all on function minha_foto(text) from public, anon;
grant execute on function minha_foto(text) to authenticated;
select 'ok' as status;
