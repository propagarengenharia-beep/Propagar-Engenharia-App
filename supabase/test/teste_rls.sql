-- Teste das regras de acesso (rodar após stub + schema + seed)
grant usage on schema public, auth to authenticated;
grant all on all tables in schema public to authenticated;
grant all on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001','d@x'),('00000000-0000-0000-0000-000000000002','e@x'),('00000000-0000-0000-0000-000000000003','m@x'),('00000000-0000-0000-0000-000000000004','b@x');
insert into profiles(id,nome,email,perfil) values ('00000000-0000-0000-0000-000000000001','Robson','d@x','diretor'),('00000000-0000-0000-0000-000000000002','Laércio','e@x','engenheiro'),('00000000-0000-0000-0000-000000000003','Denilson','m@x','motorista'),('00000000-0000-0000-0000-000000000004','Bruno','b@x','encarregado');
insert into obra_membros values ('o248','00000000-0000-0000-0000-000000000002'),('o248','00000000-0000-0000-0000-000000000004');
set role authenticated; set request.jwt.claim.role='authenticated';
-- engenheiro
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
select 'eng obras visiveis' t, count(*) from obras;
select 'eng valores (0 esperado)' t, count(*) from valores;
-- RDO aprovado com 3 atividades
insert into rdos(obra_id,data) values ('o248','2026-12-14');
insert into rdo_atividades select r.id,a.id from rdos r, (select id from atividades where obra_id='o248' order by ordem limit 3) a;
update rdos set status='enviado'; update rdos set status='aprovado';
select 'eng avanco (R$ nulo)' t, * from avanco_obra('o248');
-- encarregado tenta aprovar outro
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000004';
insert into rdos(obra_id,data) values ('o248','2026-12-15');
do $$ begin update rdos set status='aprovado' where data='2026-12-15'; raise notice 'FALHA: encarregado aprovou'; exception when others then raise notice 'ok: encarregado nao aprova (%)', sqlerrm; end $$;
-- pedido de material
insert into solicitacoes(tipo,obra_id,obs) values ('material','o248','teste');
insert into solicitacao_itens select s.id,m.id,10 from solicitacoes s, materiais m where m.nome like 'Cimento%';
select 'enc ve obra 240? (0)' t, count(*) from obras where id='o240';
-- motorista separa, sai, entrega sem foto (erro) e com foto
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
select avancar_solicitacao((select id from solicitacoes limit 1),'separacao');
select avancar_solicitacao((select id from solicitacoes limit 1),'transito',null,-15.79,-47.88);
do $$ begin perform avancar_solicitacao((select id from solicitacoes limit 1),'entregue'); raise notice 'FALHA: entregou sem foto'; exception when others then raise notice 'ok: sem foto bloqueado'; end $$;
select avancar_solicitacao((select id from solicitacoes limit 1),'entregue','sol/x/foto.jpg');
select 'saldo cimento (110)' t, saldo from materiais where nome like 'Cimento%';
select 'linha do tempo' t, string_agg(status,' > ' order by em, status) from solicitacao_eventos;
do $$ begin perform marcar_urgente((select id from solicitacoes limit 1),true); raise notice 'FALHA'; exception when others then raise notice 'ok: motorista nao marca urgente'; end $$;
-- diretor
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
select 'dir avanco' t, * from avanco_obra('o248');
select 'dir itens' t, count(*) from avanco_itens('o248');
