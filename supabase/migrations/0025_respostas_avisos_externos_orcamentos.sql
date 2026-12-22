-- Pacote de 22/12/2026 (pedidos do usuário):
--  1. Responder um comentário (feed e RDO): o aviso vai só para quem escreveu o comentário original.
--  2. Tela de notificações: cada aviso fica gravado para a pessoa (tabela notificacoes), mesmo sem push ligado.
--  3. Avisos só para os responsáveis da obra (engenheiro responsável + pessoas marcadas na obra).
--  4. Arquiteto(a) e cliente: só o feed da(s) obra(s) deles, com curtir e comentar.
--     Pedidos, retiradas e organização da obra aparecem para o arquiteto, mas NÃO para o cliente.
--  5. Solicitação de orçamento (só a equipe interna).

-- ===================== Acesso por pessoa =====================
create or replace function e_externo() returns boolean language sql stable as $$
  select meu_perfil() in ('arquiteta','cliente') $$;

-- Mesma regra de ve_obra, para qualquer pessoa (usada nos avisos). Arquiteto/cliente nunca veem "todas as obras".
create or replace function _ve_obra_de(u uuid, o text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from profiles p where p.id = u and p.ativo and p.perfil not in ('arquiteta','cliente')
                and (p.todas_obras or p.perfil in ('diretor','logistica','motorista')))
      or exists(select 1 from obra_membros m join profiles p on p.id = m.user_id
                where m.obra_id = o and m.user_id = u and p.ativo)
$$;
create or replace function ve_obra(o text) returns boolean
language sql stable security definer set search_path = public as $$ select _ve_obra_de(auth.uid(), o) $$;

-- Quem pode ver um post do feed. post = r<rdo> (relatório aprovado), e<evento de pedido>, p<post livre>.
create or replace function ve_post_de(u uuid, post text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare pf perfil_t; pid uuid; ext boolean;
begin
  select perfil into pf from profiles where id = u and ativo;
  if pf is null then return false; end if;
  ext := pf in ('arquiteta','cliente');
  if coalesce(substr(post, 2), '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then return not ext; end if;
  pid := substr(post, 2)::uuid;
  case substr(post, 1, 1)
    when 'r' then
      return exists(select 1 from rdos r where r.id = pid and _ve_obra_de(u, r.obra_id) and (not ext or r.status = 'aprovado'));
    when 'e' then
      return pf <> 'cliente' and exists(select 1 from solicitacao_eventos e join solicitacoes s on s.id = e.solicitacao_id
                                        where e.id = pid and _ve_obra_de(u, s.obra_id));
    when 'p' then
      return exists(select 1 from feed_posts f where f.id = pid
                    and case when f.obra_id is null then not ext else _ve_obra_de(u, f.obra_id) end);
    else
      return not ext;
  end case;
end $$;
create or replace function ve_post(post text) returns boolean
language sql stable security definer set search_path = public as $$ select ve_post_de(auth.uid(), post) $$;

-- Nomes e fotos da equipe para o feed (arquiteto/cliente não leem a tabela profiles, que tem e-mail e telefone)
create or replace view perfis_pub as
  select id, nome, foto, cargo from profiles where auth.uid() is not null;
revoke all on perfis_pub from anon;
grant select on perfis_pub to authenticated;

-- Feed: arquiteto/cliente veem e interagem só no que é da obra deles
drop policy if exists p_curt_sel on feed_curtidas;
create policy p_curt_sel on feed_curtidas for select using (e_interno() or (e_externo() and ve_post(post)));
drop policy if exists p_curt_eu on feed_curtidas;
create policy p_curt_eu on feed_curtidas for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and (e_interno() or (e_externo() and ve_post(post))));

drop policy if exists p_fpost_sel on feed_posts;
create policy p_fpost_sel on feed_posts for select using (
  (e_interno() and (obra_id is null or ve_obra(obra_id))) or (e_externo() and obra_id is not null and ve_obra(obra_id)));

-- Pedidos/retiradas/organização: equipe interna e arquiteto (cliente não)
drop policy if exists p_sol_sel on solicitacoes;
create policy p_sol_sel on solicitacoes for select using (ve_obra(obra_id) and (e_interno() or meu_perfil() = 'arquiteta'));
drop policy if exists p_solit_sel on solicitacao_itens;
create policy p_solit_sel on solicitacao_itens for select using (exists(select 1 from solicitacoes s where s.id = solicitacao_id
  and ve_obra(s.obra_id) and (e_interno() or meu_perfil() = 'arquiteta')));
drop policy if exists p_solev_sel on solicitacao_eventos;
create policy p_solev_sel on solicitacao_eventos for select using (exists(select 1 from solicitacoes s where s.id = solicitacao_id
  and ve_obra(s.obra_id) and (e_interno() or meu_perfil() = 'arquiteta')));

-- Fotos e vídeos: equipe interna lê tudo; arquiteto/cliente só os arquivos dos posts que podem ver
create or replace function pode_ver_arquivo(n text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare pre text := split_part(n, '/', 1); x text := split_part(n, '/', 2);
begin
  if e_interno() then return true; end if;
  if not e_externo() then return false; end if;
  if pre = 'perfil' then return true; end if;
  if pre = 'obras' then return ve_obra(x); end if;
  if x !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then return false; end if;
  if pre = 'rdo' then return ve_post('r' || x); end if;
  if pre = 'feed' then return ve_post('p' || x); end if;
  if pre = 'solicitacoes' then
    return meu_perfil() = 'arquiteta' and exists(select 1 from solicitacoes s where s.id = x::uuid and ve_obra(s.obra_id));
  end if;
  return false;
end $$;
drop policy if exists "fotos_ler" on storage.objects;
create policy "fotos_ler" on storage.objects for select using (bucket_id = 'fotos' and auth.role() = 'authenticated' and public.pode_ver_arquivo(name));
-- Arquiteto/cliente não enviam arquivos
drop policy if exists "fotos_enviar" on storage.objects;
create policy "fotos_enviar" on storage.objects for insert with check (bucket_id = 'fotos' and auth.role() = 'authenticated'
  and (public.e_interno() or (public.e_externo() and split_part(name, '/', 1) = 'perfil')));

-- ===================== 1. Responder comentário =====================
alter table feed_comentarios add column if not exists resposta_a uuid references feed_comentarios on delete cascade;
alter table rdo_notas add column if not exists resposta_a uuid references rdo_notas on delete cascade;
-- A resposta tem que ser do mesmo post / mesmo RDO (função à parte: política não pode ler a própria tabela)
create or replace function _resposta_ok(tabela text, pai uuid, chave text) returns boolean
language sql stable security definer set search_path = public as $$
  select pai is null
      or (tabela = 'feed' and exists(select 1 from feed_comentarios p where p.id = pai and p.post = chave))
      or (tabela = 'nota' and exists(select 1 from rdo_notas p where p.id = pai and p.rdo_id::text = chave))
$$;

drop policy if exists p_com_sel on feed_comentarios;
create policy p_com_sel on feed_comentarios for select using (
  (e_interno() and (obra_id is null or ve_obra(obra_id))) or (e_externo() and ve_post(post)));
drop policy if exists p_com_ins on feed_comentarios;
create policy p_com_ins on feed_comentarios for insert with check (user_id = auth.uid()
  and (e_interno() or (e_externo() and ve_post(post)))
  and _resposta_ok('feed', resposta_a, post));

drop policy if exists p_notas_ins on rdo_notas;
create policy p_notas_ins on rdo_notas for insert with check (user_id = auth.uid() and e_interno()
  and exists (select 1 from rdos r where r.id = rdo_id and ve_obra(r.obra_id))
  and _resposta_ok('nota', resposta_a, rdo_id::text));

-- ===================== 3. Responsáveis da obra =====================
-- Engenheiro responsável (nome na obra) + equipe interna marcada na obra (obra_membros)
create or replace function responsaveis_obra(o text) returns setof uuid
language sql stable security definer set search_path = public as $$
  select p.id from profiles p join obras ob on ob.id = o
  where p.ativo and p.perfil in ('diretor','engenheiro','encarregado','logistica')
    and ((coalesce(ob.responsavel_nome, '') <> '' and _primeiro_nome(p.nome) = _primeiro_nome(ob.responsavel_nome))
         or exists(select 1 from obra_membros m where m.obra_id = o and m.user_id = p.id))
$$;

-- ===================== 2. Notificações gravadas =====================
create table if not exists notificacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  evento text not null,
  ref uuid,
  titulo text not null,
  corpo text not null default '',
  url text not null default '/',
  por uuid references profiles on delete set null,
  em timestamptz not null default now(),
  lida_em timestamptz
);
create index if not exists notificacoes_user on notificacoes (user_id, em desc);
alter table notificacoes enable row level security;
drop policy if exists p_notif_sel on notificacoes;
create policy p_notif_sel on notificacoes for select using (user_id = auth.uid());
drop policy if exists p_notif_del on notificacoes;
create policy p_notif_del on notificacoes for delete using (user_id = auth.uid());
grant select, delete on notificacoes to authenticated;

create or replace function marcar_lidas(ids uuid[] default null) returns void
language sql security definer set search_path = public as $$
  update notificacoes set lida_em = now()
  where user_id = auth.uid() and lida_em is null and (ids is null or id = any(ids)) $$;
revoke all on function marcar_lidas(uuid[]) from public, anon;
grant execute on function marcar_lidas(uuid[]) to authenticated;

-- Decide quem recebe cada aviso, grava na tela de notificações e devolve os celulares para o push.
create or replace function notificar(evento text, ref uuid)
returns table(endpoint text, p256dh text, auth text, titulo text, corpo text, url text)
language plpgsql volatile security definer set search_path = public as $$
declare
  eu uuid := auth.uid(); s solicitacoes; r rdos; o obras; ult text; tit text; txt text := ''; link text := '/'; alvos uuid[];
  tipo_nome text; c feed_comentarios; cpai feed_comentarios; n rdo_notas; npai rdo_notas; quem text;
begin
  if eu is null then return; end if;
  if not (e_interno() or (e_externo() and evento = 'comentario')) then return; end if;
  quem := coalesce((select split_part(trim(p.nome), ' ', 1) from profiles p where p.id = eu), 'Alguém');

  if evento in ('solicitacao','urgente') then
    select * into s from solicitacoes where id = ref;
    if s.id is null then return; end if;
    select * into o from obras where id = s.obra_id;
    select e.status into ult from solicitacao_eventos e where e.solicitacao_id = s.id order by e.em desc limit 1;
    tipo_nome := case s.tipo when 'material' then 'Pedido de material' when 'retirada' then 'Retirada de material' else 'Organização da obra' end;
    link := '/solicitacoes?d=' || s.id;
    if evento = 'urgente' or (s.status = 'solicitado' and ult in ('solicitado','urgente')) then
      -- novo pedido ou urgência: logística, motoristas e diretoria (+ responsáveis da obra)
      tit := case when evento = 'urgente' then 'URGENTE: ' else 'Novo: ' end || tipo_nome || ' nº ' || s.num;
      txt := o.nome || coalesce(nullif(' · ' || left(s.obs, 80), ' · '), '');
      select array_agg(p.id) into alvos from profiles p where p.ativo and (p.perfil in ('logistica','motorista','diretor') or p.logistica
        or p.id in (select responsaveis_obra(s.obra_id)));
    else
      tit := tipo_nome || ' nº ' || s.num || ': ' || case s.status
        when 'separacao' then 'separado no galpão' when 'compra' then 'retirando na loja' when 'transito' then 'saiu para entrega'
        when 'entregue' then 'entregue' when 'agendado' then 'agendado' when 'coletado' then 'retirado da obra'
        when 'concluido' then case s.tipo when 'organizacao' then 'organizado' when 'retirada' then 'retirado' else 'concluído' end
        else s.status end;
      txt := o.nome;
      -- quem pediu + responsáveis da obra
      select array_agg(x) into alvos from (select s.criado_por x union select responsaveis_obra(s.obra_id)) t;
    end if;
  elsif evento in ('rdo_iniciado','rdo_enviado','rdo_aprovado') then
    select * into r from rdos where id = ref;
    if r.id is null then return; end if;
    select * into o from obras where id = r.obra_id;
    link := '/rdo/' || r.id;
    if evento = 'rdo_iniciado' then
      tit := 'Relatório começado · ' || o.nome;
      txt := coalesce((select split_part(trim(p.nome), ' ', 1) from profiles p where p.id = r.criado_por), 'Alguém') || ' está fazendo o relatório de ' || to_char(r.data, 'DD/MM');
    elsif evento = 'rdo_enviado' then
      tit := 'RDO para revisar · ' || o.nome; txt := 'Relatório de ' || to_char(r.data, 'DD/MM') || ' marcado como Revisar';
    else
      tit := 'RDO aprovado · ' || o.nome; txt := 'Relatório de ' || to_char(r.data, 'DD/MM') || ' aprovado por ' || quem;
    end if;
    if evento = 'rdo_aprovado' then
      -- quem fez o relatório + responsáveis da obra
      select array_agg(x) into alvos from (select r.criado_por x union select r.enviado_por union select responsaveis_obra(r.obra_id)) t;
    else
      -- diretoria + responsáveis da obra (não mais todos os engenheiros)
      select array_agg(x) into alvos from (select p.id x from profiles p where p.ativo and p.perfil = 'diretor'
        union select responsaveis_obra(r.obra_id)) t;
    end if;
  elsif evento = 'comentario' then
    select * into c from feed_comentarios where id = ref;
    if c.id is null or c.user_id <> eu then return; end if;
    select * into o from obras where id = c.obra_id;
    txt := left(c.texto, 140);
    link := '/feed' || coalesce('?obra=' || c.obra_id, '') || '#p-' || c.post;
    if c.resposta_a is not null then
      -- resposta: só quem escreveu o comentário respondido
      select * into cpai from feed_comentarios where id = c.resposta_a;
      tit := quem || ' respondeu seu comentário' || coalesce(' · ' || o.nome, '');
      alvos := array[cpai.user_id];
    else
      tit := quem || ' comentou' || coalesce(' · ' || o.nome, '');
      select array_agg(distinct x) into alvos from (
        select c.autor_post x union select fc.user_id from feed_comentarios fc where fc.post = c.post) t where x is not null;
    end if;
    -- cliente não recebe aviso de post que não pode ver (pedidos/retiradas)
    select array_agg(x) into alvos from unnest(alvos) x where ve_post_de(x, c.post);
  elsif evento = 'nota' then
    select * into n from rdo_notas where id = ref;
    if n.id is null or n.user_id <> eu or n.resposta_a is null then return; end if;
    select * into npai from rdo_notas where id = n.resposta_a;
    select * into r from rdos where id = n.rdo_id;
    select * into o from obras where id = r.obra_id;
    tit := quem || ' respondeu ' || case npai.tipo when 'ocorrencia' then 'sua ocorrência' else 'seu comentário' end || ' · ' || o.nome;
    txt := left(n.texto, 140);
    link := '/rdo/' || r.id || '#n-' || npai.id;
    alvos := array[npai.user_id];
  else
    return;
  end if;

  -- Grava para cada pessoa (sem repetir o mesmo aviso em 2 minutos) e manda push só para quem recebeu agora
  return query
  with ins as (
    insert into notificacoes (user_id, evento, ref, titulo, corpo, url, por)
    select distinct x, notificar.evento, notificar.ref, tit, coalesce(txt, ''), coalesce(link, '/'), eu
    from unnest(coalesce(alvos, '{}')) x
    where x is not null and x <> eu
      and exists(select 1 from profiles p where p.id = x and p.ativo)
      and not exists(select 1 from notificacoes k where k.user_id = x and k.evento = notificar.evento and k.ref = notificar.ref
                     and k.titulo = tit and k.em > now() - interval '2 minutes')
    returning notificacoes.user_id
  )
  select i.endpoint, i.p256dh, i.auth, tit, coalesce(txt, ''), coalesce(link, '/')
  from push_inscricoes i where i.user_id in (select ins.user_id from ins);
end $$;
revoke all on function notificar(text, uuid) from public, anon;
grant execute on function notificar(text, uuid) to authenticated;

-- ===================== 5. Solicitação de orçamento =====================
create sequence if not exists orc_num_seq;
create table if not exists orcamentos (
  id uuid primary key default gen_random_uuid(),
  num int not null unique default nextval('orc_num_seq'),
  cliente text not null check (length(trim(cliente)) > 0),
  telefone text not null default '',
  endereco text not null default '',
  descricao text not null default '',
  status text not null default 'visita' check (status in ('visita','visitado','orcamento','enviado','fechado','nao_fechado')),
  visita_por uuid references profiles on delete set null,
  visita_em date,
  obra_id text references obras on delete set null,
  criado_por uuid not null default auth.uid() references profiles on delete cascade,
  criado_em timestamptz not null default now(),
  status_em timestamptz not null default now(),
  status_por uuid references profiles on delete set null
);
alter sequence orc_num_seq owned by orcamentos.num;
create index if not exists orcamentos_status on orcamentos (status, criado_em desc);

create table if not exists orc_registros (
  id uuid primary key default gen_random_uuid(),
  orc_id uuid not null references orcamentos on delete cascade,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  em timestamptz not null default now(),
  texto text not null default '',
  midias jsonb not null default '[]'::jsonb,   -- [{path, tipo: foto|video|pdf|arquivo, nome?}] em fotos/orc/<id>/
  check (length(trim(texto)) > 0 or jsonb_array_length(midias) > 0)
);
create index if not exists orc_registros_o on orc_registros (orc_id, em);

alter table orcamentos enable row level security;
drop policy if exists p_orc_sel on orcamentos;
create policy p_orc_sel on orcamentos for select using (e_assist());
drop policy if exists p_orc_ins on orcamentos;
create policy p_orc_ins on orcamentos for insert with check (e_assist() and criado_por = auth.uid());
drop policy if exists p_orc_upd on orcamentos;
create policy p_orc_upd on orcamentos for update using (e_assist()) with check (e_assist());
drop policy if exists p_orc_del on orcamentos;
create policy p_orc_del on orcamentos for delete using (e_diretor());
grant select, insert, update, delete on orcamentos to authenticated;
grant usage on sequence orc_num_seq to authenticated;

alter table orc_registros enable row level security;
drop policy if exists p_orr_sel on orc_registros;
create policy p_orr_sel on orc_registros for select using (e_assist());
drop policy if exists p_orr_ins on orc_registros;
create policy p_orr_ins on orc_registros for insert with check (e_assist() and user_id = auth.uid());
drop policy if exists p_orr_del on orc_registros;
create policy p_orr_del on orc_registros for delete using (user_id = auth.uid() or e_diretor());
grant select, insert, delete on orc_registros to authenticated;

-- Mudança de situação: grava quem/quando e deixa uma linha no histórico
create or replace function orc_guarda() returns trigger language plpgsql security definer set search_path = public as $$
declare rot text;
begin
  new.num := old.num; new.criado_por := old.criado_por; new.criado_em := old.criado_em;
  if new.status is distinct from old.status then
    new.status_em := now(); new.status_por := auth.uid();
    rot := case new.status when 'visita' then 'Visita a fazer' when 'visitado' then 'Visitado' when 'orcamento' then 'Em orçamento'
      when 'enviado' then 'Orçamento enviado' when 'fechado' then 'Fechado' else 'Não fechado' end;
    if auth.uid() is not null then
      insert into orc_registros (orc_id, user_id, texto) values (new.id, auth.uid(), 'Situação: ' || rot);
    end if;
  else
    new.status_em := old.status_em; new.status_por := old.status_por;
  end if;
  -- só a diretoria liga o orçamento a uma obra
  if new.obra_id is distinct from old.obra_id and not e_diretor() then new.obra_id := old.obra_id; end if;
  return new;
end $$;
drop trigger if exists orc_guarda on orcamentos;
create trigger orc_guarda before update on orcamentos for each row execute function orc_guarda();

select 'ok';
