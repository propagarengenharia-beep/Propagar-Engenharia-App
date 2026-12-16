-- Observação opcional ao finalizar uma etapa com foto (ex.: "faltou 1 saco de argamassa, entrego amanhã").
-- Fica em solicitacao_eventos.extra->>'obs' e aparece na linha do tempo do pedido.
drop function if exists avancar_solicitacao(uuid, text, text, double precision, double precision);
create or replace function avancar_solicitacao(sid uuid, novo text, foto text default null, plat double precision default null, plng double precision default null, nota text default null)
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
  insert into solicitacao_eventos(solicitacao_id,status,foto_path,lat,lng,extra)
    values (sid,novo,foto,plat,plng, case when coalesce(trim(nota),'') <> '' then jsonb_build_object('obs', left(trim(nota), 2000)) else '{}'::jsonb end);
  -- O aviso de WhatsApp ao engenheiro é disparado por um webhook do banco (Edge Function) ao inserir evento 'entregue'/'coletado'.
end $$;
revoke all on function avancar_solicitacao(uuid, text, text, double precision, double precision, text) from public, anon;
grant execute on function avancar_solicitacao(uuid, text, text, double precision, double precision, text) to authenticated;
select 'ok' as status;
