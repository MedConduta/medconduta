import json,sys,os
L=sys.argv[1]; inst=sys.argv[2]; ini=int(sys.argv[3]); n=int(sys.argv[4])
fila=[q for q in json.load(open(os.path.join(L,'fila.json'),encoding='utf-8')) if q['instituicao']==inst and not q['repetidaDe_chave']]
feitos=set()
for f in os.listdir(os.path.join(L,'dec')):
    for l in open(os.path.join(L,'dec',f),encoding='utf-8'):
        if l.strip(): feitos.add(json.loads(l)['chave'])
pend=[q for q in fila if q['chave'] not in feitos]
print(f"# {inst}: {len(fila)} na fila, {len(pend)} pendentes")
for q in pend[ini:ini+n]:
    print(f"\n## {q['chave']} GAB={q['gabarito']}" + (f" IMG={len(q['imagens'])}" if q['imagens'] else "") + (" DEPENDE" if q['depende'] else ""))
    print(q['enunciado'])
    for i,a in enumerate(q['alternativas']): print(f"{'ABCDE'[i]}) {a}")
