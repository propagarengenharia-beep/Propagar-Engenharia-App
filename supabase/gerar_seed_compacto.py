"""Gera supabase/seed_compacto.sql: mesma carga do seed.sql (obras, itens, atividades, valores, avanço da planilha)
num único bloco SQL com JSON, pequeno o bastante para colar no SQL Editor do Supabase."""
import json,os
base=os.path.dirname(os.path.abspath(__file__))
obras=json.load(open(os.path.join(base,'..','dados','obras.json'),encoding='utf-8'))
J=[]
for o in obras:
    d=o.get('docs',{});c=o.get('conc',{})
    J.append({'id':o['id'],'n':int(o['id'][1:]),'nome':o['nome'],'cli':o['cliente'],'end':o.get('end',''),'apto':o.get('apto',''),
      'fonte':o.get('fonte',''),'pasta':d.get('pasta',''),'ass':d.get('assinado'),'adit':d.get('aditivos',[]),'resp':o.get('resp',''),
      'it':[[i['cod'],i['desc'],[[a['desc'],a['valor'],c[a['id']]['em'] if a['id'] in c else 0] for a in i['ativs']]] for i in o['itens']]})
js=json.dumps(J,ensure_ascii=False,separators=(',',':')).replace("'","''")
sql=f"""-- Gerado por gerar_seed_compacto.py. Não editar à mão.
do $seed$
declare j jsonb := '{js}'::jsonb; o jsonb; i jsonb; a jsonb; iid uuid; aid uuid; k int; m int;
begin
for o in select value from jsonb_array_elements(j) loop
  continue when exists(select 1 from obras where id=o->>'id');
  insert into obras(id,numero,nome,cliente,endereco,apto,fonte_valores,dropbox_pasta,contrato_assinado,aditivos,responsavel_nome)
  values (o->>'id',(o->>'n')::int,o->>'nome',o->>'cli',o->>'end',o->>'apto',o->>'fonte',o->>'pasta',o->>'ass',
          array(select jsonb_array_elements_text(o->'adit')),o->>'resp');
  k:=0;
  for i in select value from jsonb_array_elements(o->'it') loop
    insert into itens(obra_id,cod,descricao,ordem) values (o->>'id',i->>0,i->>1,k) returning id into iid;
    m:=0;
    for a in select value from jsonb_array_elements(i->2) loop
      insert into atividades(item_id,obra_id,descricao,ordem) values (iid,o->>'id',a->>0,m) returning id into aid;
      insert into valores(atividade_id,valor) values (aid,(a->>1)::numeric);
      if a->>2 <> '0' then insert into conclusoes(atividade_id,obra_id,em,por,por_nome) values (aid,o->>'id',(a->>2)::date,null,'Planilha de atualização'); end if;
      m:=m+1;
    end loop;
    k:=k+1;
  end loop;
end loop;
end $seed$;
"""
open(os.path.join(base,'seed_compacto.sql'),'w',encoding='utf-8').write(sql)
print(len(sql),'bytes')
