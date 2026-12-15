-- Foto de capa de cada obra. Diretoria e engenheiros podem trocar; editar os dados da obra continua só com a diretoria (RLS p_obras_dir).
alter table obras add column if not exists foto text;
create or replace function definir_foto_obra(o text, caminho text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Faça login'; end if;
  if coalesce(meu_perfil()::text, '') not in ('diretor', 'engenheiro') or not coalesce(ve_obra(o), false) then raise exception 'Só diretoria e engenheiros trocam a foto da obra'; end if;
  if caminho is not null and caminho not like 'obras/' || o || '/%' then raise exception 'Caminho inválido'; end if;
  update obras set foto = caminho where id = o;
end $$;
revoke all on function definir_foto_obra(text, text) from public, anon;
grant execute on function definir_foto_obra(text, text) to authenticated;
select 'ok' as status;
