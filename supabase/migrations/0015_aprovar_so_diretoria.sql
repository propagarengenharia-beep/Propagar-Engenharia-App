-- Status do RDO como no Diário de Obra (pedido do usuário 15/12/2026):
-- 1º Preenchendo (rascunho) e 2º Revisar (enviado): qualquer um que edita o RDO marca.
-- 3º Aprovado: só a diretoria. Voltar um aprovado para Preenchendo/Revisar também é só da diretoria (RLS p_rdos_upd).
create or replace function rdo_guarda() returns trigger language plpgsql as $$
begin
  if new.status = 'aprovado' and (old.status is distinct from 'aprovado') then
    if not e_diretor() then raise exception 'Só a diretoria aprova o RDO'; end if;
    new.aprovado_por := auth.uid(); new.aprovado_em := now();
  end if;
  if new.status <> 'aprovado' and old.status = 'aprovado' then
    new.aprovado_por := null; new.aprovado_em := null;
  end if;
  if new.status = 'enviado' and (old.status is distinct from 'enviado') then
    new.enviado_por := auth.uid(); new.enviado_em := now();
  end if;
  return new;
end $$;
select 'ok';
