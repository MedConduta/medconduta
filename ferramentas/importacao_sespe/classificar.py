import json,re,sys,os,collections
sys.argv=['x',sys.argv[1]]
exec(open('casar.py',encoding='utf-8').read().split('banco = []')[0])
REPO=sys.argv[1]
rem=json.load(open(os.path.join(REPO,'ferramentas/revisao/questoes-removidas-2026-11-03.json'),encoding='utf-8'))
rsh=[(shingles(palavras(x['questao'])),x) for x in rem]
c=json.load(open('casamento.json',encoding='utf-8'))
e={(q['edicao'],q['numero']):q for q in json.load(open('extraidas.json',encoding='utf-8'))}
TEC=re.compile(r'(?i)trunc|ausente|importa|vazia|encadeada|sem o caso|contaminad|n[aã]o corresponde|n[aã]o correspondem|perdid|colunas|deslocad|outra quest')
out=[]
for r in c:
    if r['score']>=0.6 or r['anulada']: continue
    q=e[(r['edicao'],r['numero'])]; sh=shingles(palavras(q))
    best,bs=None,0
    for s,x in rsh:
        j=len(sh&s)/max(1,min(len(sh),len(s)))
        if j>bs: best,bs=x,j
    cls='falta'
    if bs>=0.5:
        mot='; '.join(best['motivos'])
        cls='removida-tecnica' if TEC.search(mot) else 'removida-conteudo'
    out.append({'edicao':r['edicao'],'numero':r['numero'],'classe':cls,'score_rem':round(bs,2),'id_rem':best['questao']['id'] if best and bs>=0.5 else None,'motivo':'; '.join(best['motivos']) if best and bs>=0.5 else None,'enunciado':q['enunciado'][:150]})
json.dump(out,open('faltantes.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(collections.Counter(o['classe'] for o in out))
for o in out:
    if o['classe']!='removida-conteudo': print(o['edicao'],o['numero'],o['classe'],(o['motivo'] or '')[:70],'|',o['enunciado'][:80])
