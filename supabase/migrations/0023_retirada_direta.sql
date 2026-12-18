-- Retirada de material igual à organização da obra (pedido do usuário 18/12/2026):
-- "Retirado: tirar foto" já conclui a retirada com a foto. Mesma função da 0019, só muda a regra da retirada.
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
    -- 18/12/2026 (pedido do usuário): igual à organização. "Retirado: tirar foto" conclui na hora, com foto,
    -- para quem é da equipe; "Agendar" continua opcional para a logística.
    ok := (s.status='solicitado' and novo='agendado' and p in ('diretor','logistica'))
       or (s.status in ('solicitado','agendado') and novo='concluido' and foto is not null and p in ('diretor','engenheiro','encarregado','logistica','motorista'))
       or (s.status='coletado' and novo='concluido' and p in ('diretor','logistica'));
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
