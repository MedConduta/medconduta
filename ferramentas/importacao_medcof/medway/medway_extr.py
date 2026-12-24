"""Extrai provas Medway (texto em PDF, 2 colunas, 'QUESTÃO NN', letras em 7.5pt, gabarito marcado em azul na grade RESPOSTAS).
python medway_extr.py LISTA.json SAIDA_DIR   (LISTA: {"pasta":..., "arquivos":[{arquivo,instituicao,ano,prova}]})"""
import pymupdf, io, json, os, re, sys, hashlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import rodape  # tira o rodapé "SIGLA - ANO" que gruda na última alternativa
from PIL import Image
QRE=re.compile(r"^QUEST[ÃA]O\s+(\d{1,3})$")
def gab_azul(doc):
    for pi in range(doc.page_count-1, max(-1,doc.page_count-4), -1):
        p=doc[pi]
        blue=[x['rect'] for x in p.get_drawings() if x.get('fill') and x['fill'][2]>0.3 and x['fill'][0]<0.1 and x['rect'].width<20]
        if len(blue)<10: continue
        words=p.get_text('words'); letters=[w for w in words if w[4] in ('A','B','C','D','E')]
        nums=[w for w in words if re.fullmatch(r'\d{2,6}',w[4])]
        g={}
        for r in blue:
            cx,cy=(r.x0+r.x1)/2,(r.y0+r.y1)/2
            L=min(letters,key=lambda w:abs((w[0]+w[2])/2-cx)+abs((w[1]+w[3])/2-cy))
            row=[n for n in nums if abs((n[1]+n[3])/2-cy)<7 and n[2]<cx]
            if not row: continue
            q=max(row,key=lambda n:n[2])[4]
            if len(q)>=4 and len(q)%2==0 and q[:len(q)//2]==q[len(q)//2:]: q=q[:len(q)//2]
            elif len(set(q))==1 and len(q)>2: q=q[:2]
            g.setdefault(int(q),L[4])
        return g, pi
    return {}, None
def juntar(ps):
    t=""
    for p in ps:
        p=p.strip()
        if not p: continue
        if t.endswith("-") and len(t)>1 and t[-2].isalpha(): t=t[:-1]+p
        elif t: t+=" "+p
        else: t=p
    return re.sub(r"\s+"," ",t).strip()
def extrair(caminho, meta, img_dir):
    doc=pymupdf.open(caminho); gab,pg=gab_azul(doc)
    h=hashlib.sha1(os.path.basename(caminho).encode()).hexdigest()[:8]
    qs=[]; cur=None
    for pi in range(doc.page_count):
        if pi==pg: continue
        p=doc[pi]; w=p.rect.width; H=p.rect.height
        tx=p.get_text()
        if 'RESPOSTAS' in tx[:200] or sum(1 for x in tx.split('\n') if x.strip() in ('A','B','C','D','E'))>60: continue
        ls=[]
        for b in p.get_text('dict')['blocks']:
            if b['type']!=0: continue
            for l in b['lines']:
                sp=[s for s in l['spans'] if s['color']==0 and s['text'].strip()]
                if not sp: continue
                x0,y0,x1,y1=l['bbox']
                if y1<30 or x0<20 and x1<25 or x0>570: continue
                ls.append([x0,y0,x1,y1,"".join(s['text'] for s in sp),sp[0]['size']])
        # dedupe identical lines
        seen=set(); u=[]
        for l in ls:
            k=(round(l[0]),round(l[1]),l[4])
            if k in seen: continue
            seen.add(k); u.append(l)
        imgs=[(i['bbox'],i['xref']) for i in p.get_image_info(xrefs=True) if i['xref'] and (i['bbox'][2]-i['bbox'][0])>40 and (i['bbox'][3]-i['bbox'][1])>30]
        for col in (0,1):
            cl=sorted([l for l in u if (l[0]>=w*0.48)==bool(col)],key=lambda l:(l[1],l[0]))
            rows=[]
            for l in cl:
                if rows and abs(rows[-1][0][1]-l[1])<3: rows[-1].append(l)
                else: rows.append([l])
            ci=[im for im in imgs if ((im[0][0]>=w*0.48)==bool(col))]
            for r in rows:
                r.sort(key=lambda l:l[0]); t=" ".join(x[4].strip() for x in r); sz=r[0][5]; y=r[0][1]
                # images above this row belong to current question
                for im in list(ci):
                    if im[0][1]<y and cur is not None: cur['imgs'].append((pi,im)); ci.remove(im)
                m=QRE.match(t)
                if m and sz>10:
                    cur={'numero':int(m.group(1)),'en':[],'alts':{},'atual':None,'imgs':[]}; qs.append(cur); continue
                if cur is None: continue
                if re.fullmatch(r"[A-E]",r[0][4].strip()) and r[0][5]<8.5:
                    L=r[0][4].strip(); cur['atual']=L; cur['alts'][L]=[]
                    rest=" ".join(x[4].strip() for x in r[1:])
                    if rest: cur['alts'][L].append(rest)
                    continue
                (cur['alts'][cur['atual']] if cur['atual'] else cur['en']).append(t)
            for im in ci:
                if cur is not None: cur['imgs'].append((pi,im))
    res=[]
    for q in qs:
        letras="".join(sorted(q['alts']))
        alts=[juntar(q['alts'][l]) for l in letras] if letras in ("ABCD","ABCDE") else []
        n=q['numero']; imagens=[]; vis=set()
        for pi,(bb,xref) in q['imgs']:
            if xref in vis: continue
            vis.add(xref)
            try:
                pix=doc[pi].get_pixmap(clip=pymupdf.Rect(bb),dpi=150)
                im=Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
                nome=f"{h}-q{n:03d}-{len(imagens)+1}.webp"; im.save(os.path.join(img_dir,nome),"WEBP",quality=82); imagens.append(nome)
            except Exception as e: print("img falhou",caminho,n,e)
        res.append({**meta,"numero":n,"enunciado":rodape.limpar(juntar(q['en'])),"alternativas":[rodape.limpar(a) for a in alts],"gabarito":gab.get(n),"anulada":False,
                    "tem_gab":n in gab,"imagens":imagens,"arquivo":os.path.basename(caminho),"hash":h})
    return res,len(gab)
if __name__=="__main__":
    lote=json.load(open(sys.argv[1],encoding="utf-8")); saida=sys.argv[2]; os.makedirs(os.path.join(saida,"img"),exist_ok=True)
    todas=[]
    for a in lote["arquivos"]:
        meta={k:a[k] for k in ("instituicao","ano","prova")}
        try: qs,ng=extrair(os.path.join(lote["pasta"],a["arquivo"]),meta,os.path.join(saida,"img"))
        except Exception as e: print("FALHOU",a["arquivo"],e); continue
        ok=sum(1 for q in qs if len(q["alternativas"]) in (4,5) and q["tem_gab"])
        print(f"{a['instituicao'][:30]:30s} {a['prova'][:24]:24s} q={len(qs):3d} gab={ng:3d} ok={ok:3d} img={sum(len(q['imagens']) for q in qs)}")
        todas+=qs
    json.dump(todas,open(os.path.join(saida,"extraidas.json"),"w",encoding="utf-8"),ensure_ascii=False,indent=1)
    print("total",len(todas))
