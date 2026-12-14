-- Notificações no celular (Web Push). Cada aparelho que aceitou notificações vira uma inscrição.
create table if not exists push_inscricoes (
  endpoint text primary key,
  user_id uuid not null references profiles on delete cascade default auth.uid(),
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now()
);
alter table push_inscricoes enable row level security;
drop policy if exists p_push_meu on push_inscricoes;
create policy p_push_meu on push_inscricoes for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function _primeiro_nome(t text) returns text language sql immutable as $$
  select lower(split_part(translate(coalesce(t,''), 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇáàâãäéèêëíìîïóòôõöúùûüç', 'AAAAAEEEEIIIIOOOOOUUUUCaaaaaeeeeiiiiooooouuuuc'), ' ', 1)) $$;

-- Quem recebe a notificação de cada acontecimento, e o texto dela.
-- evento: 'solicitacao' (nova ou mudou de etapa), 'urgente', 'rdo_enviado', 'rdo_aprovado'
create or replace function push_alvos(evento text, ref uuid)
returns table(endpoint text, p256dh text, auth text, titulo text, corpo text, url text)
language plpgsql stable security definer set search_path = public as $$
declare
  eu uuid := auth.uid(); s solicitacoes; r rdos; o obras; ult text; tit text; txt text; link text; alvos uuid[];
  tipo_nome text;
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
  else
    return;
  end if;
  return query select i.endpoint, i.p256dh, i.auth, tit, txt, link
    from push_inscricoes i where i.user_id = any(coalesce(alvos, '{}')) and i.user_id <> eu;
end $$;
revoke all on function push_alvos(text, uuid) from public, anon;
grant execute on function push_alvos(text, uuid) to authenticated;

-- Inscrição que expirou (o celular desinstalou ou bloqueou): o servidor apaga
create or replace function push_remover(ep text) returns void language sql security definer set search_path = public as $$
  delete from push_inscricoes where endpoint = ep $$;
revoke all on function push_remover(text) from public, anon;
grant execute on function push_remover(text) to authenticated;
select 'ok' as status;
