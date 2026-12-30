-- 30/12/2026 (pedido do usuário): o aviso "Relatório começado" passa a se chamar "Relatório iniciado".
-- Troca só o texto dentro das funções que montam os avisos (notificar, push_alvos) e nos avisos já gravados.
-- Aplicada em produção em 30/12/2026. Pode rodar de novo sem efeito.
do $$
declare d text;
begin
  for d in select replace(pg_get_functiondef(p.oid), 'Relatório começado', 'Relatório iniciado')
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosrc like '%Relatório começado%'
  loop
    execute d;
  end loop;
end $$;
update notificacoes set titulo = replace(titulo, 'Relatório começado', 'Relatório iniciado') where titulo like 'Relatório começado%';
