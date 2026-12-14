"""Gera supabase/seed.sql a partir de dados/obras.json (obras em andamento com valores reais de contrato)."""
import json,uuid,os,sys
base=os.path.dirname(os.path.abspath(__file__))
obras=json.load(open(os.path.join(base,'..','dados','obras.json'),encoding='utf-8'))
q=lambda s:"'"+str(s).replace("'","''")+"'"
L=['-- Gerado por gerar_seed.py. Não editar à mão.','begin;']
for o in obras:
    n=int(o['id'][1:]);d=o.get('docs',{})
    ad='array['+','.join(q(a) for a in d.get('aditivos',[]))+']::text[]' if d.get('aditivos') else "'{}'"
    L.append(f"insert into obras(id,numero,nome,cliente,endereco,apto,fonte_valores,dropbox_pasta,contrato_assinado,aditivos,responsavel_nome) values ({q(o['id'])},{n},{q(o['nome'])},{q(o['cliente'])},{q(o.get('end',''))},{q(o.get('apto',''))},{q(o.get('fonte',''))},{q(d.get('pasta',''))},{q(d['assinado']) if d.get('assinado') else 'null'},{ad},{q(o.get('resp',''))}) on conflict (id) do nothing;")
    for k,i in enumerate(o['itens']):
        iid=uuid.uuid5(uuid.NAMESPACE_URL,f"{o['id']}/{i['id']}")
        L.append(f"insert into itens(id,obra_id,cod,descricao,ordem) values ('{iid}',{q(o['id'])},{q(i['cod'])},{q(i['desc'])},{k}) on conflict do nothing;")
        for j,a in enumerate(i['ativs']):
            aid=uuid.uuid5(uuid.NAMESPACE_URL,f"{o['id']}/{a['id']}")
            L.append(f"insert into atividades(id,item_id,obra_id,descricao,ordem) values ('{aid}','{iid}',{q(o['id'])},{q(a['desc'])},{j}) on conflict do nothing;")
            L.append(f"insert into valores(atividade_id,valor) values ('{aid}',{a['valor']}) on conflict do nothing;")
MAT=[('Cimento CP-II 50 kg','saco',120,'Galpão A, prateleira 01'),('Areia média','m³',18,'Pátio, baia 2'),('Bloco cerâmico 14x19x29','un',3500,'Galpão B, área 02'),
('Vergalhão CA-50 10 mm','barra',240,'Galpão C, cavalete 01'),('Argamassa AC-II 20 kg','saco',60,'Galpão A, prateleira 02'),('Tubo PVC esgoto 100 mm','barra',45,'Galpão D, prateleira 03'),
('Fio flexível 2,5 mm','rolo',30,'Galpão D, prateleira 01'),('Andaime tubular','peça',80,'Galpão E, área 01'),('Betoneira 400 L','un',3,'Galpão E, área 02')]
L.append('-- Estoque inicial de exemplo: substituir pelo inventário real do galpão')
for m in MAT: L.append(f"insert into materiais(nome,un,saldo,local) select {q(m[0])},{q(m[1])},{m[2]},{q(m[3])} where not exists(select 1 from materiais where nome={q(m[0])});")
L.append('commit;')
open(os.path.join(base,'seed.sql'),'w',encoding='utf-8').write('\n'.join(L)+'\n')
print(len(obras),'obras,',sum(len(i['ativs']) for o in obras for i in o['itens']),'atividades')
