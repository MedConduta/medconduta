import json,glob,re,unicodedata,collections,sys
R='C:/Users/GUSTAVOG/Downloads/Downloads/medconduta/'; M='C:/Users/GUSTAVOG/AppData/Local/Temp/claude/s/569074748939/scratchpad/medcof/'
SIG=json.load(open(R+'ferramentas/importacao_medcof/siglas2526.json',encoding='utf8'))
def nz(s):
    s=unicodedata.normalize('NFKD',s or '').encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]','',s)
bank=[];files={}
for f in glob.glob(R+'data/questoes/*.json'):
    D=json.load(open(f,encoding='utf8'))
    if isinstance(D,list):
        files[f]=D; bank+=D
INST={q['instituicao'] for q in bank if q.get('instituicao')}
slot={q['codigo']:q for q in bank if q.get('instituicao')}
alvo=[q for q in bank if not q.get('instituicao')]
idx=collections.defaultdict(list)
for q in alvo: idx[nz(q['enunciado'])[:120]].append(q)
def inst_of(s):
    s=re.sub(r'^MW ','',s or ''); s=s.split('·')[0].strip()
    return SIG.get(s,s)
cand=collections.defaultdict(list)
for d in ['l2024A','l23','l24','l2526','lant','lrec','rv','mw','l24u']:
    for e in json.load(open(M+d+'/extraidas.json',encoding='utf8')):
        k=nz(e.get('enunciado'))[:120]
        if len(k)<60 or k not in idx: continue
        inst=inst_of(e.get('instituicao'))
        if inst not in INST: continue
        if d=='mw' and inst.startswith('USP'): continue
        A={nz(a) for a in e.get('alternativas') or []}
        for q in idx[k]:
            B={nz(a) for a in q['alternativas']}
            if A and len(A&B)/max(len(A|B),1)>=0.6:
                cand[q['id']].append((inst,e.get('ano'),e.get('prova'),e.get('numero')))
print('casadas',len(cand),'de',len(alvo))
def score(c,q):
    inst,ano,prova,num=c
    return (ano==q.get('ano'), 'caderno' not in (prova or ''), -(ano or 0))
from importlib import util
sp=util.spec_from_file_location('BQ',R+'ferramentas/banco_questoes.py'); BQ=util.module_from_spec(sp); sp.loader.exec_module(BQ)
byid={q['id']:q for q in bank}
n_set=n_rep=0; out=[]
for i,cs in cand.items():
    q=byid[i]; cs=[c for c in cs if c[3]]
    if not cs: continue
    cs.sort(key=lambda c:score(c,q),reverse=True); inst,ano,prova,num=cs[0]
    novo=dict(q,instituicao=inst,ano=ano,prova=prova,numero=int(num))
    cod=BQ.gerar_codigo(novo)
    if cod in slot:
        if not q.get('repetidaDe') and slot[cod]['id']!=q['id']:
            q['repetidaDe']=slot[cod]['id']; n_rep+=1; out.append((i,'repetidaDe',slot[cod]['id'],cod))
        continue
    q.update(instituicao=inst,ano=ano,prova=prova,numero=int(num),codigo=cod); slot[cod]=q; n_set+=1
    out.append((i,'origem',cod,len(set(cs))))
print('identificadas',n_set,'ligadas como cópia',n_rep)
if '--gravar' in sys.argv:
    for f,D in files.items():
        open(f,'w',encoding='utf8',newline='\n').write(json.dumps(D,ensure_ascii=False,separators=(',',':'))+'\n')
json.dump(out,open(M+'identinst_log.json','w',encoding='utf8'),ensure_ascii=False)
print(out[:8])
