-- Curtir e comentar os posts do feed. post = chave do post no feed (r<rdo>, e<evento>, c<obra|dia|pessoa>).
create table if not exists feed_curtidas (
  post text not null,
  user_id uuid not null references profiles on delete cascade default auth.uid(),
  em timestamptz not null default now(),
  primary key (post, user_id)
);
create table if not exists feed_comentarios (
  id uuid primary key default gen_random_uuid(),
  post text not null,
  obra_id text references obras on delete cascade,
  autor_post uuid references profiles on delete set null,   -- quem fez o post (recebe o aviso)
  texto text not null check (length(texto) between 1 and 2000),
  user_id uuid not null references profiles on delete cascade default auth.uid(),
  em timestamptz not null default now()
);
create index if not exists feed_comentarios_post on feed_comentarios(post, em);
alter table feed_curtidas enable row level security;
alter table feed_comentarios enable row level security;
drop policy if exists p_curt_sel on feed_curtidas;
drop policy if exists p_curt_eu on feed_curtidas;
drop policy if exists p_com_sel on feed_comentarios;
drop policy if exists p_com_ins on feed_comentarios;
drop policy if exists p_com_del on feed_comentarios;
create policy p_curt_sel on feed_curtidas for select using (e_interno());
create policy p_curt_eu on feed_curtidas for all using (user_id = auth.uid()) with check (user_id = auth.uid() and e_interno());
create policy p_com_sel on feed_comentarios for select using (e_interno() and (obra_id is null or ve_obra(obra_id)));
create policy p_com_ins on feed_comentarios for insert with check (user_id = auth.uid() and e_interno());
create policy p_com_del on feed_comentarios for delete using (user_id = auth.uid() or e_diretor());

-- Aviso de comentário para quem fez o post e quem já comentou nele
create or replace function push_alvos(evento text, ref uuid)
returns table(endpoint text, p256dh text, auth text, titulo text, corpo text, url text)
language plpgsql stable security definer set search_path = public as $$
declare
  eu uuid := auth.uid(); s solicitacoes; r rdos; o obras; ult text; tit text; txt text; link text; alvos uuid[];
  tipo_nome text; c feed_comentarios;
begin
  if not e_interno() then return; end if;
  if evento in ('solicitacao','urgente') then
    select * into s from solicitacoes where id = ref;
    if s.id is null then return; end if;
    select * into o from obras where id = s.obra_id;
    select e.status into ult from solicitacao_eventos e where e.solicitacao_id = s.id order by e.em desc limit 1;
    tipo_nome := case s.tipo when 'material' then 'Pedido de material' when 'retirada' then 'Retirada de material' else 'Organização da obra' end;
    link := '/solicitacoes?d=' || s.id;
    if evento = 'urgente' or (s.status = 'solicitado' and ult in ('solicitado','urgente')) then
      -- novo pedido ou urgência: logística, motoristas e diretoria
      tit := case when evento = 'urgente' then 'URGENTE: ' else 'Novo: ' end || tipo_nome || ' nº ' || s.num;
      txt := o.nome || coalesce(nullif(' · ' || left(s.obs, 80), ' · '), '');
      select array_agg(id) into alvos from profiles where ativo and perfil in ('logistica','motorista','diretor');
    else
      tit := tipo_nome || ' nº ' || s.num || ': ' || case s.status
        when 'separacao' then 'separado no galpão' when 'compra' then 'retirando na loja' when 'transito' then 'saiu para entrega'
        when 'entregue' then 'entregue' when 'agendado' then 'agendado' when 'coletado' then 'retirado da obra'
        when 'concluido' then case s.tipo when 'organizacao' then 'organizado' else 'guardado no galpão' end else s.status end;
      txt := o.nome;
      -- quem pediu + engenheiro responsável pela obra
      select array_agg(id) into alvos from profiles where ativo and (id = s.criado_por
        or (perfil = 'engenheiro' and _primeiro_nome(nome) = _primeiro_nome(o.responsavel_nome) and o.responsavel_nome <> ''));
    end if;
  elsif evento in ('rdo_enviado','rdo_aprovado') then
    select * into r from rdos where id = ref;
    if r.id is null then return; end if;
    select * into o from obras where id = r.obra_id;
    link := '/rdo/' || r.id;
    if evento = 'rdo_enviado' then
      tit := 'RDO para aprovar · ' || o.nome; txt := 'Relatório de ' || to_char(r.data, 'DD/MM') || ' enviado';
      select array_agg(id) into alvos from profiles p where p.ativo and (p.perfil = 'diretor'
        or (p.perfil = 'engenheiro' and (p.todas_obras or exists(select 1 from obra_membros m where m.obra_id = r.obra_id and m.user_id = p.id))));
    else
      tit := 'RDO aprovado · ' || o.nome; txt := 'Relatório de ' || to_char(r.data, 'DD/MM');
      select array_agg(x) into alvos from unnest(array[r.criado_por, r.enviado_por]) x where x is not null;
    end if;
  elsif evento = 'comentario' then
    select * into c from feed_comentarios where id = ref;
    if c.id is null then return; end if;
    select * into o from obras where id = c.obra_id;
    tit := (select nome from profiles where id = c.user_id) || ' comentou' || coalesce(' · ' || o.nome, '');
    txt := left(c.texto, 140);
    link := '/feed' || coalesce('?obra=' || c.obra_id, '') || '#p-' || c.post;
    select array_agg(distinct x) into alvos from (
      select c.autor_post x union select user_id from feed_comentarios where post = c.post) t where x is not null;
  else
    return;
  end if;
  return query select i.endpoint, i.p256dh, i.auth, tit, txt, link
    from push_inscricoes i where i.user_id = any(coalesce(alvos, '{}')) and i.user_id <> eu;
end $$;
select 'ok' as status;
