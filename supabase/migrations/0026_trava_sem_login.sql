-- PROPAGAR APP · 0026 · Travas das funções de usuários e urgência (já aplicada no banco em 22/12/2026).
begin;
create or replace function e_diretor() returns boolean language sql stable as $$ select coalesce(meu_perfil() = 'diretor', false) $$;
create or replace function e_interno() returns boolean language sql stable as $$
  select coalesce(meu_perfil() in ('diretor','engenheiro','encarregado','logistica','motorista'), false) $$;
create or replace function e_externo() returns boolean language sql stable as $$
  select coalesce(meu_perfil() in ('arquiteta','cliente'), false) $$;
create or replace function e_assist() returns boolean language sql stable as $$
  select coalesce(meu_perfil() in ('diretor','engenheiro','encarregado','logistica'), false) $$;

create or replace function marcar_urgente(sid uuid, urgente boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(meu_perfil() in ('diretor','engenheiro'), false) then raise exception 'Só diretor ou engenheiro marcam urgência'; end if;
  update solicitacoes set urgente_em = case when urgente then now() end, urgente_por = case when urgente then auth.uid() end
   where id = sid and ve_obra(obra_id);
  if not found then raise exception 'Solicitação não encontrada'; end if;
  insert into solicitacao_eventos(solicitacao_id,status) values (sid, case when urgente then 'urgente' else 'nao_urgente' end);
end $$;

-- Segunda trava: sem login nem consegue chamar estas funções
revoke execute on function criar_usuario(text,text,text,perfil_t,boolean,text) from public, anon;
revoke execute on function trocar_senha(uuid,text) from public, anon;
revoke execute on function atualizar_usuario(uuid,perfil_t,boolean,boolean) from public, anon;
revoke execute on function definir_cargo(uuid,text) from public, anon;
revoke execute on function definir_logistica(uuid,boolean) from public, anon;
revoke execute on function marcar_urgente(uuid,boolean) from public, anon;
grant execute on function criar_usuario(text,text,text,perfil_t,boolean,text), trocar_senha(uuid,text), atualizar_usuario(uuid,perfil_t,boolean,boolean),
  definir_cargo(uuid,text), definir_logistica(uuid,boolean), marcar_urgente(uuid,boolean) to authenticated;
commit;
select 'ok';
