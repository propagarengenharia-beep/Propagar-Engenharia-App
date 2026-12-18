-- Retirada de material com dois tipos (pedido do usuário 18/12/2026):
-- 'lixo' = lixo, entulho, sobra que sai da obra; 'material' = material a retirar (ex.: com pedido do fornecedor em PDF).
-- O PDF fica em solicitacoes.anexos como {path, tipo: 'pdf', nome}.
alter table solicitacoes add column if not exists subtipo text check (subtipo in ('lixo','material'));
select 'ok';
