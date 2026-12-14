-- PROPAGAR APP · 0003
-- O diretor cadastra login e senha de cada pessoa direto no app, sem e-mail de convite (pedido da diretoria).
-- Login pode ser um e-mail ou só um nome (ex.: "thaiane"); nesse caso vira thaiane@propagar.app por dentro.
-- Primeiro acesso: enquanto não existir nenhum diretor, a tela /primeiro-acesso cria o diretor.

create or replace function login_para_email(login text) returns text language sql immutable as $$
  select case when position('@' in login) > 0 then lower(trim(login)) else lower(trim(login)) || '@propagar.app' end
$$;

create or replace function _criar_conta(login text, senha text, nome text, perfil perfil_t, todas boolean, tel text default '')
returns uuid language plpgsql security definer set search_path = public, extensions, auth as $$
declare uid uuid := gen_random_uuid(); em text := login_para_email(login);
begin
  if length(coalesce(senha,'')) < 6 then raise exception 'A senha precisa ter pelo menos 6 caracteres'; end if;
  if exists(select 1 from auth.users u where u.email = em) then raise exception 'Já existe um usuário com o login %', login; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current,
      phone_change, phone_change_token, reauthentication_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
      extensions.crypt(senha, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('nome', nome, 'perfil', perfil, 'todas_obras', todas, 'tel', coalesce(tel,'')),
      now(), now(), '', '', '', '', '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
      jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());
  return uid;
end $$;
revoke all on function _criar_conta(text,text,text,perfil_t,boolean,text) from public, anon, authenticated;

-- Diretor cadastra qualquer pessoa
create or replace function criar_usuario(login text, senha text, nome text, perfil perfil_t, todas_obras boolean default false, tel text default '')
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if not e_diretor() then raise exception 'Só o diretor pode cadastrar usuários'; end if;
  return _criar_conta(login, senha, nome, perfil, todas_obras, tel);
end $$;

-- Diretor troca a senha de alguém (ou a própria pessoa troca a sua pelo app)
create or replace function trocar_senha(usuario uuid, senha text)
returns void language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  if not e_diretor() then raise exception 'Só o diretor pode trocar a senha de outra pessoa'; end if;
  if length(coalesce(senha,'')) < 6 then raise exception 'A senha precisa ter pelo menos 6 caracteres'; end if;
  update auth.users set encrypted_password = extensions.crypt(senha, extensions.gen_salt('bf')), updated_at = now() where id = usuario;
end $$;

-- Diretor ativa/desativa e muda perfil
create or replace function atualizar_usuario(usuario uuid, perfil perfil_t, todas_obras boolean, ativo boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not e_diretor() then raise exception 'Só o diretor pode alterar usuários'; end if;
  update profiles p set perfil = atualizar_usuario.perfil, todas_obras = atualizar_usuario.todas_obras, ativo = atualizar_usuario.ativo where p.id = usuario;
end $$;

-- Primeiro acesso: só funciona enquanto não houver diretor
create or replace function precisa_primeiro_diretor() returns boolean language sql stable security definer set search_path = public as $$
  select not exists(select 1 from profiles where perfil = 'diretor')
$$;
create or replace function criar_primeiro_diretor(login text, senha text, nome text)
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if not precisa_primeiro_diretor() then raise exception 'O diretor já foi cadastrado'; end if;
  return _criar_conta(login, senha, nome, 'diretor', true, '');
end $$;
grant execute on function precisa_primeiro_diretor() to anon, authenticated;
grant execute on function criar_primeiro_diretor(text,text,text) to anon, authenticated;
grant execute on function criar_usuario(text,text,text,perfil_t,boolean,text) to authenticated;
grant execute on function trocar_senha(uuid,text) to authenticated;
grant execute on function atualizar_usuario(uuid,perfil_t,boolean,boolean) to authenticated;
