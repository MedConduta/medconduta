"""Depois do montar.py: põe na fila as questões que o filtro tirou por engano (ENAMED 2026 q4 e cópia, parecidas
com uma do INTO 2025 mas com outras alternativas e outra resposta)."""
import json
f=json.load(open('lrec/fila.json',encoding='utf8')); e=json.load(open('lrec/extraidas.json',encoding='utf8'))
tem={q['chave'] for q in f}
for q in e:
    if (q['instituicao']=='ENAMED' and q['ano']==2026 and ((q['prova']=='R1 — Acesso Direto' and q['numero']==4) or (q['prova'].endswith('(caderno 2)') and q['numero']==33))) or (q['instituicao']=='REVALIDA' and q['prova']=='Revalida — 2026/2' and q['numero']==4):
        q['chave']=f"{q['instituicao']}|{q['ano']} {q['prova']}|{q['numero']:03d}"
        q['repetidaDe_chave']=None if (q['instituicao']=='ENAMED' and q['numero']==4) else 'ENAMED|2026 R1 — Acesso Direto|004'
        q['depende']=False
        if q['chave'] not in tem: f.append(q); print('+',q['chave'])
json.dump(f,open('lrec/fila.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
# caderno 1 q84/92/98 só ganharam alternativas pelo caderno oficial; são as mesmas do caderno 2 q92/57/53, já comentadas
f=json.load(open('lrec/fila.json',encoding='utf8'))
lig={84:92,92:57,98:53}
for q in f:
    if q['instituicao']=='ENAMED' and q['ano']==2026 and q['prova']=='R1 — Acesso Direto' and q['numero'] in lig:
        q['repetidaDe_chave']=f"ENAMED|2026 R1 — Acesso Direto (caderno 2)|{lig[q['numero']]:03d}"; print('liga',q['chave'],'->',q['repetidaDe_chave'])
json.dump(f,open('lrec/fila.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
