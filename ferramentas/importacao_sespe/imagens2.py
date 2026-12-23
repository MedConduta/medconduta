import fitz,json,os,sys,re,collections,importlib.util
P=sys.argv[1]
sys.argv=['x',P]
spec=importlib.util.spec_from_file_location('e','extrair.py');E=importlib.util.module_from_spec(spec);spec.loader.exec_module(E)
ext=json.load(open('extraidas.json',encoding='utf-8'))
por=collections.defaultdict(list)
for q in ext: por[q['arquivo']].append(q)
res=[]
for arq,qs in por.items():
    d=fitz.open(os.path.join(P,arq)); ls=E.linhas(d)
    qs.sort(key=lambda q:q['numero'])
    starts=[((q['pagina'],q['col'],q['y0']),q) for q in qs]
    for pi in range(1,d.page_count):
        pg=d[pi]; w=pg.rect.width
        for info in pg.get_image_info(xrefs=True):
            x0,y0,x1,y1=info['bbox']
            if (x1-x0)<40 or (y1-y0)<30 or y1<70: continue
            pl=[l for l in ls if l['p']==pi]
            col=0
            if any(l['col']==1 for l in pl) and x0>w*0.48: col=1
            pos=(pi,col,y0)
            cur=None
            for s,q in starts:
                if s<=pos: cur=q
            if cur is None: continue
            # linha de texto imediatamente acima da imagem
            acima=[l for l in ls if (l['p'],l['col'],l['y1'])<=(pi,col,y0+2)]
            ult=acima[-1]['t'] if acima else ''
            # houve alternativa E)/D) da questão atual acima da imagem?
            regiao=[l['t'] for l in ls if (cur['pagina'],cur['col'],cur['y0'])<=(l['p'],l['col'],l['y0'])<=(pi,col,y0)]
            tem_alts=any(re.match(r'^\s*\(?[DE]\s*\)',t) or re.search(r'\s[DE]\)\s',t) for t in regiao)
            dono=cur['numero']
            if tem_alts:
                dono=cur['numero']+1
            res.append({'arquivo':arq,'edicao':cur['edicao'],'pag':pi,'bbox':[round(v,1) for v in (x0,y0,x1,y1)],'xref':info['xref'],'dono':dono,'cur':cur['numero'],'apos_alts':tem_alts,'acima':ult[:80]})
json.dump(res,open('imagens_todas.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(res))
for r in res: print(r['edicao'],r['pag'],r['dono'],r['apos_alts'],[int(v) for v in r['bbox']],r['acima'][:60])
