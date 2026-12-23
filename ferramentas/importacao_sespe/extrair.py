"""Extrai as provas originais da SES-PE (R1) e os gabaritos definitivos.
Saída: extraidas.json  [{arquivo, edicao, numero, enunciado, alternativas, gabarito, anulada, pagina, y0, y1}]
"""
import fitz, glob, json, os, re, sys

PASTA = sys.argv[1]
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "extraidas.json")

LIXO = [
    r"^\s*ACESSO DIRETO\s*$", r"^\s*GRUPO\s*\d+.*$", r"^\s*\d{1,2}\s*$", r"^\s*ÁREAS BÁSICAS.*$",
    r"^\s*\d+ anos de serviços\s*$", r"^\s*SECRETARIA .*$", r"^\s*PROCESSO SELETIVO.*$",
    r"^\s*DIRETORIA GERAL.*$", r"^\s*RESIDÊNCIA MÉDICA.*$", r"^\s*EDITAL .*$",
]
LIXO_RE = [re.compile(p, re.I) for p in LIXO]


def gabarito(arq):
    t = "\n".join(p.get_text() for p in fitz.open(arq))
    toks = [x.strip().upper() for x in re.split(r"[\n\s]+", t) if x.strip()]
    g = {}
    for i in range(len(toks) - 1):
        if re.fullmatch(r"\d{1,3}", toks[i]) and (re.fullmatch(r"[A-E]", toks[i + 1]) or toks[i + 1].startswith("NULA") or toks[i + 1].startswith("ANULAD")):
            n = int(toks[i])
            if 1 <= n <= 120 and n not in g:
                g[n] = None if not re.fullmatch(r"[A-E]", toks[i + 1]) else toks[i + 1]
    return g


def linhas(doc):
    """Linhas do documento em ordem de leitura, com página e y. Trata 2 colunas pela posição x."""
    out = []
    for pi, p in enumerate(doc):
        if pi == 0:
            continue  # capa
        w = p.rect.width
        d = p.get_text("dict")
        ls = []
        for b in d["blocks"]:
            if b.get("type") != 0:
                continue
            for l in b["lines"]:
                txt = "".join(s["text"] for s in l["spans"])
                if not txt.strip():
                    continue
                x0, y0, x1, y1 = l["bbox"]
                ls.append((x0, y0, x1, y1, txt))
        # 2 colunas? muitas linhas começando depois do meio e terminando antes do meio
        dir_ = [l for l in ls if l[0] > w * 0.48]
        esq_curta = [l for l in ls if l[2] < w * 0.52]
        cruzam = [l for l in ls if l[0] < w * 0.45 and l[2] > w * 0.55]
        duas = len(dir_) > 8 and len(esq_curta) > 8 and len(cruzam) < 4
        def col(l):
            return 1 if duas and l[0] > w * 0.48 else 0
        merged = []
        for c in (0, 1):
            cl = sorted([l for l in ls if col(l) == c], key=lambda l: l[1])
            rows = []
            for l in cl:
                if rows and abs(rows[-1][0][1] - l[1]) < 3.5:
                    rows[-1].append(l)
                else:
                    rows.append([l])
            for r in rows:
                r.sort(key=lambda l: l[0])
                merged.append((r[0][0], min(x[1] for x in r), r[-1][2], max(x[3] for x in r), "   ".join(x[4].strip() for x in r)))
        for l in merged:
            out.append({"p": pi, "x0": l[0], "y0": l[1], "x1": l[2], "y1": l[3], "t": l[4].rstrip(), "col": (1 if duas and l[0] > w * 0.48 else 0)})
    return out


Q_RE = re.compile(r"^\s*(\d{1,3})\s*(?:[\.\)–-]\s*|\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ]))(.*)$")
QQUEBRADO_RE = re.compile(r"^\s*\d{0,2}\s+\.\s+(.*)$")
A_RE = re.compile(r"^\s*\(?([A-E])\s*\)\s*(.*)$")


def extrair(arq, gab):
    doc = fitz.open(arq)
    ls = [l for l in linhas(doc) if not any(r.match(l["t"]) for r in LIXO_RE)]
    qs, cur, esperado = [], None, 1
    for l in ls:
        m = Q_RE.match(l["t"])
        if cur is not None and (not m or int(m.group(1)) != esperado) and QQUEBRADO_RE.match(l["t"]) and esperado > 9 and re.match(r"^\s*" + str(esperado)[0], l["t"]):
            m = re.match(r"^()(.*)$", QQUEBRADO_RE.match(l["t"]).group(1))
            num = esperado
        elif m:
            num = int(m.group(1))
        if m and num == esperado:
            cur = {"numero": esperado, "linhas": [m.group(2)], "pag": l["p"], "y0": l["y0"], "col": l["col"], "ult": (l["p"], l["y1"], l["col"])}
            qs.append(cur)
            esperado += 1
            continue
        if cur is None:
            continue
        cur["linhas"].append(l["t"])
        cur["ult"] = (l["p"], l["y1"], l["col"])
    res = []
    for q in qs:
        corpo = "\n".join(q["linhas"])
        enun, alts = separar(corpo)
        n = q["numero"]
        res.append({"numero": n, "enunciado": enun, "alternativas": alts,
                    "gabarito": gab.get(n), "anulada": n in gab and gab[n] is None,
                    "pagina": q["pag"], "y0": q["y0"], "col": q["col"], "fim": q["ult"]})
    return res


def separar(corpo):
    """Acha os marcadores A) B) C) D) [E)] depois de um A) em início de linha, em qualquer ordem (grade 2x3)."""
    for ma in reversed(list(re.finditer(r"(?m)^\s*\(?A\s*\)", corpo))):
        marc = {"A": (ma.start(), ma.end())}
        for letra in "BCDE":
            mb = re.compile(r"(?:^|\s)\(?" + letra + r"\s*\)(?=\s)", re.M).search(corpo, ma.end())
            if mb:
                marc[letra] = (mb.start(), mb.end())
        letras = "".join(sorted(marc))
        if letras not in ("ABCD", "ABCDE"):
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
            if txt and not txt.endswith("\n"):
                txt += "\n"
            continue
        if txt.endswith("-") and not txt.endswith(" -"):
            txt = txt[:-1] + p
        elif txt and not txt.endswith("\n"):
            txt += " " + p
        else:
            txt += p
    txt = re.sub(r"\n{2,}", "\n", txt)
    txt = re.sub(r"[ \t]+", " ", txt)
    return txt.strip()


def main():
    todas = []
    for prova in sorted(glob.glob(os.path.join(PASTA, "PROVA *.pdf"))):
        ed = re.search(r"PROVA (\d{4}(?:\.\d)?)", prova).group(1)
        if ed == "2025.1":
            ed = "2025"
        garq = os.path.join(PASTA, f"GABARITO-{ed}.pdf")
        gab = gabarito(garq) if os.path.exists(garq) else {}
        qs = extrair(prova, gab)
        ok = sum(1 for q in qs if len(q["alternativas"]) in (4, 5))
        print(f"{ed:7s} gab={len(gab):3d} questoes={len(qs):3d} com4-5alts={ok:3d} anuladas={sum(q['anulada'] for q in qs)}")
        for q in qs:
            q["edicao"] = ed
            q["arquivo"] = os.path.basename(prova)
        todas += qs
    json.dump(todas, open(SAIDA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
