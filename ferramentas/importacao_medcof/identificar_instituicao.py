# Identifica instituição/ano/prova/número de questões sem instituição, casando com provas extraídas.
# Regras: ignora Certo/Errado e V/F; exige enunciado quase idêntico (>=0.9) e alternativas (>=0.8);
# não preenche quando a instituição tem edições no ano (ex.: SES-PE 2020.1/2020.2);
# slot já ocupado só vira cópia se o conteúdo da ocupante for o mesmo. Saída: identinst_log.json
import json,glob,re,unicodedata,collections,sys,difflib
R='C:/Users/GUSTAVOG/Downloads/Downloads/medconduta/'; M='C:/Users/GUSTAVOG/AppData/Local/Temp/claude/s/569074748939/scratchpad/medcof/'
SIG=json.load(open(R+'ferramentas/importacao_medcof/siglas2526.json',encoding='utf8'))
def nz(s):
    s=unicodedata.normalize('NFKD',s or '').encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9]','',s)
CE={'certo','errado','verdadeiro','falso','c','e','v','f','correto','incorreto'}
def ce(alts): return {nz(a) for a in alts}<=CE
def sim(a,b): return difflib.SequenceMatcher(None,nz(a)[:600],nz(b)[:600]).ratio()
def jac(A,B):
    A={nz(a) for a in A}; B={nz(b) for b in B}; return len(A&B)/max(len(A|B),1)
def mesma(q,b): return sim(q['enunciado'],b['enunciado'])>=0.9 and jac(q['alternativas'],b['alternativas'])>=0.6 and not ce(q['alternativas'])
bank=[];files={}
for f in glob.glob(R+'data/questoes/*.json'):
    D=json.load(open(f,encoding='utf8'))
    if isinstance(D,list): files[f]=D; bank+=D
INST={q['instituicao'] for q in bank if q.get('instituicao')}
EDIC={(q['instituicao'],q['ano']) for q in bank if q.get('instituicao') and q.get('edicao')}
from importlib import util
sp=util.spec_from_file_location('BQ',R+'ferramentas/banco_questoes.py'); BQ=util.module_from_spec(sp); sp.loader.exec_module(BQ)
slot={}
for q in bank:
    if q.get('instituicao') and q.get('numero'): slot[(q['instituicao'],q['ano'],q.get('prova'),int(q['numero']))]=q
EXCL={'q22345','q17038','q24902','q25153','q26399','q26469','q2419'}
alvo=[q for q in bank if not q.get('instituicao') and not q.get('repetidaDe') and q['id'] not in EXCL and not ce(q['alternativas'])]
idx=collections.defaultdict(list)
for q in alvo: idx[nz(q['enunciado'])[:120]].append(q)
def inst_of(s):
    s=re.sub(r'^MW ','',s or ''); s=s.split('·')[0].strip(); return SIG.get(s,s)
cand=collections.defaultdict(list)
bidx={}
for q in bank:
    if q.get('instituicao') and q.get('numero'): bidx.setdefault(nz(q['enunciado'])[:120],[]).append(q)
acordo=collections.defaultdict(lambda:[0,0])
for d in ['l2024A','l23','l24','l2526','lant','lrec','rv','mw','l24u']:
    for e in json.load(open(M+d+'/extraidas.json',encoding='utf8')):
        if not e.get('numero'): continue
        inst=inst_of(e.get('instituicao')); ex=(inst,e.get('ano'),e.get('prova'))
        for b in bidx.get(nz(e.get('enunciado'))[:120],[]):
            if (b['instituicao'],b['ano'],b.get('prova'))==ex:
                acordo[ex][1]+=1; acordo[ex][0]+= int(b['numero'])==int(e['numero'])
def confiavel(ex):
    a,t=acordo.get(ex,(0,0)); return t<3 or a/t>=0.8
for d in ['l2024A','l23','l24','l2526','lant','lrec','rv','mw','l24u']:
    for e in json.load(open(M+d+'/extraidas.json',encoding='utf8')):
        k=nz(e.get('enunciado'))[:120]
        if len(k)<60 or k not in idx or not e.get('numero'): continue
        inst=inst_of(e.get('instituicao'))
        if inst not in INST: continue
        if d=='mw' and inst.startswith('USP'): continue
        if inst=='SES-PE': continue  # prova-alvo: só pelas provas oficiais
        for q in idx[k]:
            if jac(e.get('alternativas') or [],q['alternativas'])>=0.8 and sim(e['enunciado'],q['enunciado'])>=0.9:
                cand[q['id']].append((inst,e.get('ano'),e.get('prova'),int(e['numero'])))
byid={q['id']:q for q in bank}
out=[]; n_set=n_rep=n_skip=0
for i,cs in cand.items():
    q=byid[i]
    cs=sorted(set(cs),key=lambda c:(c[1]==q.get('ano'),'caderno' not in (c[2] or ''),-(c[1] or 0)),reverse=True)
    feito=False
    for inst,ano,prova,num in cs:
        if (inst,ano) in EDIC or not confiavel((inst,ano,prova)): continue
        oc=slot.get((inst,ano,prova,num))
        if oc:
            if oc['id']!=i and oc.get('repetidaDe')!=i and mesma(q,oc):
                out.append((i,'copia',oc.get('repetidaDe') or oc['id'])); n_rep+=1; feito=True; break
            continue
        q.update(instituicao=inst,ano=ano,prova=prova,numero=num,edicao=None)
        q['codigo']=BQ.gerar_codigo(q); slot[(inst,ano,prova,num)]=q
        out.append((i,'origem',q['codigo'])); n_set+=1; feito=True; break
    if not feito: n_skip+=1
print('candidatas',len(cand),'identificadas',n_set,'copias',n_rep,'sem slot seguro',n_skip)
json.dump(out,open(M+'identinst_log.json','w',encoding='utf8'),ensure_ascii=False)
if '--gravar' in sys.argv:
    for f,D in files.items():
        open(f,'w',encoding='utf8',newline='\n').write(json.dumps(D,ensure_ascii=False,separators=(',',':'))+'\n')
