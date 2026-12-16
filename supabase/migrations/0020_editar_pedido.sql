-- Editar pedido (obra, itens, observação e prazo) com registro na linha do tempo (evento 'editado', extra.mudancas).
-- Pode editar: quem criou, diretoria, engenheiros e logística, enquanto o pedido não foi entregue/concluído.
-- Se o material já saiu do estoque (separado / na loja / a caminho), o saldo é corrigido pela diferença.
create or replace function editar_solicitacao(sid uuid, novos_itens jsonb, nova_obs text, nova_data date, nova_obra text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  s solicitacoes; p perfil_t := meu_perfil(); mud text[] := '{}'; r record; saiu boolean;
begin
  select * into s from solicitacoes where id = sid for update;
  if s.id is null or not coalesce(ve_obra(s.obra_id), false) or not e_interno() then raise exception 'Pedido não encontrado'; end if;
  if s.status in ('entregue','concluido') then raise exception 'Pedido já finalizado não pode ser editado'; end if;
  if not (s.criado_por = auth.uid() or p in ('diretor','engenheiro','logistica') or faz_logistica()) then
    raise exception 'Só quem pediu, a diretoria, os engenheiros e a logística editam o pedido';
  end if;
  saiu := s.tipo = 'material' and s.status in ('separacao','compra','transito');

  if s.tipo = 'material' and novos_itens is not null then
    if jsonb_array_length(novos_itens) = 0 then raise exception 'O pedido precisa de pelo menos um material'; end if;
    for r in
      with novo as (
        select (x->>'material_id')::uuid mid, sum((x->>'qtd')::numeric) q from jsonb_array_elements(novos_itens) x group by 1
      ), velho as (select material_id mid, qtd q from solicitacao_itens where solicitacao_id = sid)
      select coalesce(n.mid, v.mid) mid, coalesce(v.q, 0) antes, coalesce(n.q, 0) depois, m.nome, m.un, m.local
      from novo n full join velho v on v.mid = n.mid join materiais m on m.id = coalesce(n.mid, v.mid)
    loop
      if r.depois < 0 then raise exception 'Quantidade inválida'; end if;
      continue when r.antes = r.depois;
      mud := mud || case
        when r.antes = 0 then format('Incluído: %s %s de %s', replace(trim_scale(r.depois)::text, '.', ','), r.un, r.nome)
        when r.depois = 0 then format('Tirado: %s (eram %s %s)', r.nome, replace(trim_scale(r.antes)::text, '.', ','), r.un)
        else format('%s: %s → %s %s', r.nome, replace(trim_scale(r.antes)::text, '.', ','), replace(trim_scale(r.depois)::text, '.', ','), r.un) end;
      if saiu then
        update materiais set saldo = saldo - (r.depois - r.antes) where id = r.mid;
        insert into movimentos(tipo, material_id, qtd, obra_id, local, ref)
          values (case when r.depois > r.antes then 'saida' else 'entrada' end, r.mid, abs(r.depois - r.antes), s.obra_id, r.local, 'Pedido ' || s.num || ' (edição)');
      end if;
    end loop;
    delete from solicitacao_itens where solicitacao_id = sid;
    insert into solicitacao_itens(solicitacao_id, material_id, qtd)
      select sid, (x->>'material_id')::uuid, sum((x->>'qtd')::numeric) from jsonb_array_elements(novos_itens) x
      group by 2 having sum((x->>'qtd')::numeric) > 0;
  end if;

  if nova_obs is not null and coalesce(s.obs, '') <> trim(nova_obs) then
    mud := mud || case when trim(nova_obs) = '' then 'Observação apagada' else 'Observação: ' || left(trim(nova_obs), 300) end;
    update solicitacoes set obs = trim(nova_obs) where id = sid;
  end if;
  if nova_obra is not null and nova_obra <> s.obra_id then
    if not coalesce(ve_obra(nova_obra), false) or not exists(select 1 from obras where id = nova_obra) then raise exception 'Obra não encontrada'; end if;
    mud := mud || format('Obra: %s → %s', (select nome from obras where id = s.obra_id), (select nome from obras where id = nova_obra));
    update solicitacoes set obra_id = nova_obra where id = sid;
  end if;
  if nova_data is not null and nova_data <> s.precisa_ate then
    mud := mud || format('Prazo: %s → %s', to_char(s.precisa_ate, 'DD/MM'), to_char(nova_data, 'DD/MM'));
    update solicitacoes set precisa_ate = nova_data where id = sid;
  end if;

  if array_length(mud, 1) is null then return; end if;
  insert into solicitacao_eventos(solicitacao_id, status, extra) values (sid, 'editado', jsonb_build_object('mudancas', to_jsonb(mud)));
end $$;
revoke all on function editar_solicitacao(uuid, jsonb, text, date, text) from public, anon;
grant execute on function editar_solicitacao(uuid, jsonb, text, date, text) to authenticated;
select 'ok' as status;
