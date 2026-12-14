-- Obra 00: Assistência técnica (pedido do usuário 14/12/2026).
-- Sem contrato, sem etapas e sem %; serve para lançar RDO e pedidos de assistência.
insert into obras (id, numero, nome, cliente, status, fonte_valores)
values ('o0', 0, 'Obra 00 · Assistência técnica', 'Assistência técnica', 'andamento', 'Sem contrato (assistência)')
on conflict (id) do nothing;
select 'ok';
