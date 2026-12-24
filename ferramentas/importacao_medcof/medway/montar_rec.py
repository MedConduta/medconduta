# monta lrec/extraidas.json: Medway (ano>=ANO) + Revalida MedCof (ano>=ANO-1), com sigla, prova e origem
import json,re,sys,collections,pymupdf,os
ANO=int(sys.argv[1]); OUT=sys.argv[2]
SIG=json.load(open('siglas_mw.json',encoding='utf8'))
L=json.load(open('mw/lista.json',encoding='utf8'))
AREA={'R1':None,'R+PED':'Pediatria','R+GO':'Ginecologia e Obstetrícia','R+CM':'Clínica Médica','R+CG':'Cirurgia','R+EDC':'Endoscopia'}
meta={}
for a in L['arquivos']:
    if a['ano']<ANO: continue
    pasta,ano,f=a['arquivo'].split('/')
    if pasta=='SES': continue
    sig=SIG.get(pasta) or ('HSL-SP' if 'RIO' in pasta and pasta.startswith('S') else None)
    if pasta=='SMS':
        m=re.search(r"SMS - ([^-]+?)\s*-",f); sig='SMS-'+re.sub(r'\W','',m.group(1)).upper() if m else None
        if sig=='SMS-CURITIBA': pass
    if pasta=='SCMA-SP': sig='SCMA-SP'
    if not sig: print('sem sigla',pasta); continue
    d=pymupdf.open(L['pasta']+'/'+a['arquivo']); cap=(d[0].get_text().split('\n') or [''])[0]
    tipo=cap.replace('Prova objetiva - ','').strip()
    suf=re.sub(r"(?i)\.pdf$","",f); suf=re.split(r"20\d\d(?:\.\d)?",suf)[-1]
    suf=re.sub(r"(?i)obje\w*|tipo\s*\d|caderno\s*\d","",suf).strip(" -()[]")
    if sig=='REVALIDA':
        m=re.search(r"20\d\d\.(\d)",f); prova=f"Revalida — {ano}/{m.group(1)}" if m else "Revalida"
    elif tipo=='R1' or tipo not in AREA: prova="R1 — Acesso Direto"
    else: prova="R+ — "+(suf if suf else AREA[tipo])
    prova=prova.replace("NEUROPED","Neuropediatria")
    meta[a['instituicao'],a['prova']]=(sig,prova)
# a Medway põe a área no começo do enunciado ("Pediatria - ..."): tirar
PREF=re.compile(r"^\s*(Pediatria|Neuropediatria|Cirurgia(?: Geral)?|Cl[ií]nica M[eé]dica|Ginecologia e Obstetr[ií]cia|Ginecologia|Obstetr[ií]cia|Medicina Preventiva(?: e Social)?|Sa[uú]de Coletiva)\s+-\s+")
ext=[]; vis=collections.Counter(); key={}
for q in json.load(open('mw/extraidas.json',encoding='utf8')):
    m=meta.get((q['instituicao'],q['prova']))
    if not m: continue
    k=(q['instituicao'],q['prova'])
    if k not in key:
        vis[m,q['ano']]+=1; key[k]=m[1] if vis[m,q['ano']]==1 else f"{m[1]} (caderno {vis[m,q['ano']]})"
    q.update(instituicao=m[0],prova=key[k],origem='Medway',enunciado=PREF.sub('',q['enunciado'])); ext.append(q)
for q in json.load(open('rv/extraidas.json',encoding='utf8')):
    if q['ano']<ANO-1: continue
    src=q['instituicao'].split('·')[0].split('-')[1]
    sig={'Inep':'REVALIDA','Ufmt':'UFMT','Usp':'USP-SP'}[src]
    q.update(instituicao=sig,prova=q['prova'] if sig=='REVALIDA' else 'Revalida',origem='MedCof'); ext.append(q)
# ENAMED: a Medway rotula pelo ano de ingresso; o banco usa o ano de aplicação do INEP (ENAMED 2027 da Medway = ENAMED 2026)
for q in ext:
    if q['instituicao']=='ENAMED' and q.get('origem')=='Medway': q['ano']-=1
os.makedirs(OUT,exist_ok=True)
json.dump(ext,open(OUT+'/extraidas.json','w',encoding='utf8'),ensure_ascii=False)
print(len(ext)); print(collections.Counter((q['instituicao'],q['ano'],q['prova']) for q in ext).most_common(25))
