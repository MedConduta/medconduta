# vr.py LOTE N [INST] — próximas N pendentes, mais recentes primeiro
import json,sys,os
L=sys.argv[1]; n=int(sys.argv[2]); inst=sys.argv[3] if len(sys.argv)>3 else None
fila=[q for q in json.load(open(L+'/fila.json',encoding='utf-8')) if not q['repetidaDe_chave'] and (not inst or q['instituicao']==inst)]
feitos=set()
for f in os.listdir(L+'/dec'):
    for l in open(L+'/dec/'+f,encoding='utf-8'):
        if l.strip(): feitos.add(json.loads(l)['chave'])
PRI={'ENAMED':0,'REVALIDA':1,'ENARE':2,'SES-PE':0}
pend=sorted([q for q in fila if q['chave'] not in feitos],key=lambda q:(-q['ano'],PRI.get(q['instituicao'],5),q['instituicao'],q['prova'],q['numero']))
print(f"# {len(pend)} pendentes")
for q in pend[:n]:
    print(f"\n@{q['chave']} GAB={q['gabarito']}"+(f" IMG={len(q['imagens'])}" if q['imagens'] else "")+(" DEPENDE" if q['depende'] else ""))
    print(q['enunciado'])
    for i,a in enumerate(q['alternativas']): print(f"{'ABCDE'[i]}) {a}")
