-- Lista geral de relatórios (tela /relatorios), no estilo do Diário de Obra:
-- número do RDO dentro da obra e quantidade de fotos/vídeos. security_invoker: respeita o RLS de quem consulta.
create or replace view rdos_lista with (security_invoker = true) as
select r.id, r.obra_id, r.data, r.status, r.criado_em, r.criado_por,
       row_number() over (partition by r.obra_id order by r.data, r.criado_em) as num,
       (select count(*) from rdo_fotos f where f.rdo_id = r.id) as fotos
from rdos r;
grant select on rdos_lista to authenticated;
select 'ok';
