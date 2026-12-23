"""Extrai provas do acervo MedCof (formato "1) enunciado / A) ... / gabarito em grade na última página").

python extrair.py LOTE.json SAIDA_DIR
LOTE.json: {"pasta": "...", "arquivos": [{"arquivo": "...pdf", "instituicao": "GHC-RS", "ano": 2024, "prova": "R+ — Cirurgia"}]}
Saída: SAIDA_DIR/extraidas.json e SAIDA_DIR/img/<hash>-qNNN-k.webp
"""
import fitz, io, json, os, re, sys, hashlib
from PIL import Image

LIXO_RE = [re.compile(p, re.I) for p in [
    r"^\s*\d{1,3}\s*$", r"^\s*GABARITO\s*$", r"^\s*QUESTÃO ANULADA.*$", r"^\s*MEDCOF\s*$",
    r"^\s*Obs\.?:\s*a foto apresentada.*$", r"^\s*www\..*$",
]]
Q_RE = re.compile(r"^\s*(?:Quest[ãa]o\s*)?(\d{1,3})\s*(?:[\)\.\-–:]\s*|\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ]))(.*)$")


def linhas(doc, ultima_gab):
    out = []
    for pi, p in enumerate(doc):
        if pi == 0 or pi in ultima_gab:
            continue
        w = p.rect.width
        ls = []
        for b in p.get_text("dict")["blocks"]:
            if b.get("type") != 0:
                continue
            for l in b["lines"]:
                txt = "".join(s["text"] for s in l["spans"])
                if txt.strip():
                    ls.append((*l["bbox"], txt))
        dir_ = [l for l in ls if l[0] > w * 0.48]
        esq = [l for l in ls if l[2] < w * 0.52]
        cruzam = [l for l in ls if l[0] < w * 0.45 and l[2] > w * 0.55]
        duas = len(dir_) > 8 and len(esq) > 8 and len(cruzam) < 4
        for c in (0, 1):
            cl = sorted([l for l in ls if (1 if duas and l[0] > w * 0.48 else 0) == c], key=lambda l: l[1])
            rows = []
            for l in cl:
                if rows and abs(rows[-1][0][1] - l[1]) < 3.5:
                    rows[-1].append(l)
                else:
                    rows.append([l])
            for r in rows:
                r.sort(key=lambda l: l[0])
                out.append({"p": pi, "col": c, "y0": min(x[1] for x in r), "y1": max(x[3] for x in r),
                            "t": "   ".join(x[4].strip() for x in r)})
    return out


def gabarito(doc):
    """Procura a grade de gabarito nas últimas páginas: blocos de números seguidos de blocos de letras."""
    for pi in range(doc.page_count - 1, max(0, doc.page_count - 3), -1):
        t = doc[pi].get_text()
        if "GABARITO" not in t.upper():
            continue
        toks = [x.strip().upper() for x in t.split("\n") if x.strip()]
        g, i = {}, 0
        while i < len(toks):
            nums = []
            while i < len(toks) and re.fullmatch(r"\d{1,3}", toks[i]):
                nums.append(int(toks[i])); i += 1
            lets = []
            while i < len(toks) and re.fullmatch(r"[A-EX]|ANULADA|NULA", toks[i]):
                lets.append(toks[i]); i += 1
            if nums and lets and len(nums) > len(lets):
                nums = nums[-len(lets):]
            if nums and len(nums) == len(lets):
                for n, l in zip(nums, lets):
                    g[n] = l if l in "ABCDE" and len(l) == 1 else None
            elif not nums and not lets:
                i += 1
        if g:
            return g, pi
    return {}, None


def separar(corpo):
    for ma in reversed(list(re.finditer(r"(?m)^\s*\(?A\s*(?:\)|\s[-–])", corpo))):
        marc = {"A": (ma.start(), ma.end())}
        for letra in "BCDE":
            mb = re.compile(r"(?:^|\s)\(?" + letra + r"\s*\)(?=\s)", re.M).search(corpo, ma.end()) or \
                re.compile(r"^\s*" + letra + r"\s[-–](?=\s)", re.M).search(corpo, ma.end())
            if mb:
                marc[letra] = (mb.start(), mb.end())
        letras = "".join(sorted(marc))
        if letras not in ("AB", "ABCD", "ABCDE"):
            continue
        ordem = sorted(marc.items(), key=lambda kv: kv[1][0])
        alts = {}
        for i, (letra, (ini, fim)) in enumerate(ordem):
            ate = ordem[i + 1][1][0] if i + 1 < len(ordem) else len(corpo)
            alts[letra] = juntar(corpo[fim:ate].split("\n"))
        return juntar(corpo[:ma.start()].split("\n")), [alts[l] for l in letras]
    return juntar(corpo.split("\n")), []


def juntar(partes):
    txt = ""
    for p in partes:
        p = p.strip()
        if not p:
            continue
        if txt.endswith("-") and not txt.endswith(" -") and len(txt) > 1 and txt[-2].isalpha():
            txt = txt[:-1] + p
        elif txt:
            # quebra de linha "real": linha anterior termina com : ou ? ou . e a próxima começa com marcador
            if re.match(r"^(I{1,3}|IV|V|VI{0,3}|\d{1,2})\s*[\.\)-–]\s", p) or re.match(r"^[-•]\s", p):
                txt += "\n" + p
            else:
                txt += " " + p
        else:
            txt = p
    return re.sub(r"[ \t]+", " ", txt).strip()


def extrair_pdf(caminho, meta, img_dir):
    doc = fitz.open(caminho)
    gab, pg_gab = gabarito(doc)
    ls = [l for l in linhas(doc, {pg_gab} if pg_gab is not None else set()) if not any(r.match(l["t"]) for r in LIXO_RE)]
    qs, cur, esperado = [], None, 1
    for l in ls:
        m = Q_RE.match(l["t"])
        if m and int(m.group(1)) == esperado:
            cur = {"numero": esperado, "linhas": [m.group(2)], "ini": (l["p"], l["col"], l["y0"])}
            qs.append(cur)
            esperado += 1
            continue
        if cur is not None:
            cur["linhas"].append(l["t"])
    h = hashlib.sha1(os.path.basename(caminho).encode()).hexdigest()[:8]
    # imagens por questão: raster dentro da região [início da questão, início da próxima)
    imgs_q = {}
    cont_xref = {}
    for pi in range(doc.page_count):
        for info in doc[pi].get_image_info(xrefs=True):
            cont_xref[info["xref"]] = cont_xref.get(info["xref"], 0) + 1
    for pi in range(1, doc.page_count):
        if pi == pg_gab:
            continue
        pg = doc[pi]
        w = pg.rect.width
        for info in pg.get_image_info(xrefs=True):
            x0, y0, x1, y1 = info["bbox"]
            if (x1 - x0) < 40 or (y1 - y0) < 30 or info["xref"] == 0 or cont_xref.get(info["xref"], 0) >= 3:
                continue
            if (x1 - x0) * (y1 - y0) > 0.5 * pg.rect.width * pg.rect.height:
                continue
            pos = (pi, 0, y0)
            dono = None
            for q in qs:
                if q["ini"] <= pos:
                    dono = q
            if dono is None:
                continue
            imgs_q.setdefault(dono["numero"], []).append((pi, info["xref"], (x0, y0, x1, y1)))
    res = []
    for q in qs:
        enun, alts = separar("\n".join(q["linhas"]))
        n = q["numero"]
        imagens = []
        vistos = set()
        for k, (pi, xref, bb) in enumerate(imgs_q.get(n, []), 1):
            if xref in vistos:
                continue
            vistos.add(xref)
            try:
                pix = doc[pi].get_pixmap(clip=fitz.Rect(bb), dpi=150)
                im = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
                nome = f"{h}-q{n:03d}-{len(imagens) + 1}.webp"
                im.save(os.path.join(img_dir, nome), "WEBP", quality=82)
                imagens.append(nome)
            except Exception as e:  # noqa
                print("imagem falhou", caminho, n, e)
        res.append({**meta, "numero": n, "enunciado": enun, "alternativas": alts,
                    "gabarito": gab.get(n), "anulada": (n in gab and gab[n] is None), "tem_gab": n in gab,
                    "imagens": imagens, "arquivo": os.path.basename(caminho), "hash": h})
    return res, len(gab)


def main():
    lote = json.load(open(sys.argv[1], encoding="utf-8"))
    saida = sys.argv[2]
    os.makedirs(os.path.join(saida, "img"), exist_ok=True)
    todas = []
    for a in lote["arquivos"]:
        meta = {k: a[k] for k in ("instituicao", "ano", "prova")}
        qs, ng = extrair_pdf(os.path.join(lote["pasta"], a["arquivo"]), meta, os.path.join(saida, "img"))
        ok = sum(1 for q in qs if len(q["alternativas"]) in (4, 5) and q["tem_gab"])
        print(f"{a['instituicao']:8s} {a['prova'][:34]:34s} q={len(qs):3d} gab={ng:3d} ok={ok:3d} img={sum(len(q['imagens']) for q in qs)}")
        todas += qs
    json.dump(todas, open(os.path.join(saida, "extraidas.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("total", len(todas))


if __name__ == "__main__":
    main()
