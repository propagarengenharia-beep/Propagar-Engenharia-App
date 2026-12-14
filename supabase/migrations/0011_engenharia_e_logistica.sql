-- Pessoa com perfil de engenharia que também comanda a logística (ex.: Jeremias)
alter table profiles add column if not exists logistica boolean not null default false;

create or replace function faz_logistica() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from profiles where id = auth.uid() and ativo and (perfil = 'logistica' or logistica))
$$;
grant execute on function faz_logistica() to authenticated;

drop policy if exists p_mat_upd on materiais;
create policy p_mat_upd on materiais for update using (meu_perfil() in ('diretor','logistica') or faz_logistica());
drop policy if exists p_mov_sel on movimentos;
create policy p_mov_sel on movimentos for select using (meu_perfil() in ('diretor','logistica','motorista') or faz_logistica());
drop policy if exists p_mov_ins on movimentos;
create policy p_mov_ins on movimentos for insert with check (meu_perfil() in ('diretor','logistica') or faz_logistica());

create or replace function avancar_solicitacao(sid uuid, novo text, foto text default null, plat double precision default null, plng double precision default null)
returns void language plpgsql security definer set search_path = public as $$
declare s solicitacoes; p perfil_t := meu_perfil(); it record; ok boolean := false;
begin
  -- Quem é engenheiro e também faz a logística age como logística aqui
  if p not in ('diretor','logistica') and faz_logistica() then p := 'logistica'; end if;
  select * into s from solicitacoes where id = sid for update;
  if s.id is null or not ve_obra(s.obra_id) then raise exception 'Solicitação não encontrada'; end if;
  if s.tipo = 'material' then
    ok := (s.status='solicitado' and novo in ('separacao','compra') and p in ('diretor','logistica','motorista'))
       or (s.status in ('separacao','compra') and novo='transito' and p in ('diretor','logistica','motorista'))
       or (s.status='transito' and novo='entregue' and (p in ('diretor','logistica','motorista') and foto is not null or p in ('engenheiro','encarregado')));
  elsif s.tipo = 'retirada' then
    ok := (s.status='solicitado' and novo='agendado' and p in ('diretor','logistica'))
       or (s.status='agendado' and novo='coletado' and foto is not null and p in ('diretor','logistica','motorista'))
       or (s.status in ('coletado','agendado') and novo='concluido' and p in ('diretor','logistica'));
  else
    ok := (s.status='solicitado' and novo='agendado' and p in ('diretor','logistica'))
       or (s.status in ('solicitado','agendado') and novo='concluido' and foto is not null and p in ('diretor','engenheiro','encarregado','logistica','motorista'));
  end if;
  if not ok then raise exception 'Mudança de % para % não permitida para %', s.status, novo, p; end if;

  -- estoque
  if s.tipo='material' and novo='separacao' then
    for it in select * from solicitacao_itens where solicitacao_id=sid loop
      update materiais set saldo = saldo - it.qtd where id = it.material_id;
      insert into movimentos(tipo,material_id,qtd,obra_id,local,ref) select 'saida',it.material_id,it.qtd,s.obra_id,m.local,'Pedido '||s.num from materiais m where m.id=it.material_id;
    end loop;
  elsif s.tipo='retirada' and novo='concluido' then
    for it in select * from solicitacao_itens where solicitacao_id=sid loop
      update materiais set saldo = saldo + it.qtd where id = it.material_id;
      insert into movimentos(tipo,material_id,qtd,obra_id,local,ref) select 'entrada',it.material_id,it.qtd,s.obra_id,m.local,'Retirada '||s.num from materiais m where m.id=it.material_id;
    end loop;
  end if;

  update solicitacoes set status = novo where id = sid;
  insert into solicitacao_eventos(solicitacao_id,status,foto_path,lat,lng) values (sid,novo,foto,plat,plng);
  -- O aviso de WhatsApp ao engenheiro é disparado por um webhook do banco (Edge Function) ao inserir evento 'entregue'/'coletado'.
end $$;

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
      select array_agg(id) into alvos from profiles where ativo and (perfil in ('logistica','motorista','diretor') or logistica);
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


-- Diretor liga/desliga "também logística"
create or replace function definir_logistica(usuario uuid, ligado boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not e_diretor() then raise exception 'Só a diretoria define isso'; end if;
  update profiles set logistica = coalesce(ligado, false) where id = usuario;
end $$;
grant execute on function definir_logistica(uuid, boolean) to authenticated;
select 'ok';
