"""Lê um arquivo de texto com blocos:
@CHAVE | tema-id            (ou: @CHAVE | EXCLUIR: motivo)
Certa (X): ...
Erradas: ...
Dica: ...
[Atenção: ...]
[ENUNCIADO: texto corrigido]   [ALT X: texto]   [SONAPROVA]   [GAB: X]   [ANULADA]   [FORCAR]
e acrescenta em LOTE/dec/<inst>.jsonl, validando o tema e o formato."""
import json,sys,os,re
L,arq=sys.argv[1],sys.argv[2]
REPO="C:/Users/GUSTAVOG/Downloads/Downloads/medconduta"
temas={t['id'] for t in json.load(open(REPO+'/data/temas.json',encoding='utf-8'))}
fila={q['chave']:q for q in json.load(open(os.path.join(L,'fila.json'),encoding='utf-8'))}
txt=open(arq,encoding='utf-8').read()
blocos=[b.strip() for b in re.split(r'(?m)^(?=@)',txt) if b.strip()]
out={};erros=[]
for b in blocos:
    linhas=b.split('\n'); cab=linhas[0][1:]
    chave,_,resto=cab.partition('|')
    # a chave tem 2 '|' internos: INST|PROVA|NNN | tema
    partes=[p.strip() for p in cab.split('|')]
    chave='|'.join(partes[:3]); resto=partes[3] if len(partes)>3 else ''
    if chave not in fila: erros.append(f'chave desconhecida {chave}'); continue
    d={'chave':chave}
    if resto.upper().startswith('EXCLUIR'):
        d['excluir']=resto.split(':',1)[1].strip()
    else:
        if resto not in temas: erros.append(f'{chave}: tema {resto}'); continue
        d['tema']=resto
        com=[];
        for l in linhas[1:]:
            l=l.rstrip()
            if not l: continue
            if l.startswith('ENUNCIADO:'): d['enunciado']=l[10:].strip().replace('\\n','\n')
            elif re.match(r'^ALT [A-E]:',l): d.setdefault('alts',{})[l[4]]=l[6:].strip()
            elif l.strip()=='SONAPROVA': d['soNaProva']=True
            elif l.strip()=='ANULADA': d['anulada']=True
            elif l.strip()=='FORCAR': d['forcar']=True
            elif l.startswith('GAB:'): d['gabarito']=l[4:].strip()
            else: com.append(l)
        c='\n'.join(com)
        g=d.get('gabarito',fila[chave]['gabarito'])
        if not re.match(rf'^Certa \({g}\):',c) or '\nErradas:' not in c or '\nDica:' not in c:
            erros.append(f'{chave}: formato do comentário'); continue
        d['comentario']=c
    out[chave]=d
for e in erros: print('ERRO',e)
por={}
for d in out.values(): por.setdefault(d['chave'].split('|')[0],[]).append(d)
for inst,ds in por.items():
    with open(os.path.join(L,'dec',inst+'.jsonl'),'a',encoding='utf-8') as f:
        for d in ds: f.write(json.dumps(d,ensure_ascii=False)+'\n')
print('gravadas',len(out),'erros',len(erros))
