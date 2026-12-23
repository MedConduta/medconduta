"""Cruza as questões extraídas das provas originais com o banco (data/questoes/*.json).
Saída: casamento.json  [{edicao, numero, id_banco|None, score, sespe_banco(bool), ...}]
"""
import json, glob, os, re, sys, unicodedata, collections

REPO = sys.argv[1]
AQUI = os.path.dirname(os.path.abspath(__file__))


def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def palavras(q):
    return [w for w in norm(q["enunciado"] + " " + " ".join(q.get("alternativas") or [])).split() if len(w) > 2]


def shingles(ws, k=4):
    return {" ".join(ws[i:i + k]) for i in range(max(1, len(ws) - k + 1))}


banco = []
for f in glob.glob(os.path.join(REPO, "data", "questoes", "*.json")):
    if f.endswith("indice.json"):
        continue
    d = json.load(open(f, encoding="utf-8"))
    banco += d if isinstance(d, list) else d.get("questoes", [])
print("banco", len(banco))

inv = collections.defaultdict(list)
bsh = {}
for i, q in enumerate(banco):
    sh = shingles(palavras(q))
    bsh[i] = sh
    for s in sh:
        inv[s].append(i)

ext = json.load(open(os.path.join(AQUI, "extraidas.json"), encoding="utf-8"))
res = []
for q in ext:
    sh = shingles(palavras(q))
    cont = collections.Counter()
    for s in sh:
        lst = inv.get(s, ())
        if len(lst) > 200:
            continue
        for i in lst:
            cont[i] += 1
    melhor, sc = None, 0.0
    for i, c in cont.most_common(15):
        j = c / max(1, min(len(sh), len(bsh[i])))  # sobreposição relativa ao menor
        if j > sc:
            melhor, sc = i, j
    b = banco[melhor] if melhor is not None else None
    res.append({"edicao": q["edicao"], "numero": q["numero"], "score": round(sc, 3),
                "id": b["id"] if b else None, "inst": b.get("instituicao") if b else None,
                "ano_b": b.get("ano") if b else None, "ed_b": b.get("edicao") if b else None, "num_b": b.get("numero") if b else None,
                "origem_b": b.get("origem") if b else None, "img_b": len(b.get("imagens") or []) if b else 0,
                "gab_b": b.get("gabarito") if b else None, "gab": q["gabarito"], "anulada": q["anulada"],
                "repetidaDe": b.get("repetidaDe") if b else None})
json.dump(res, open(os.path.join(AQUI, "casamento.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

por = collections.defaultdict(lambda: collections.Counter())
for r in res:
    k = "casada" if r["score"] >= 0.6 else ("duvida" if r["score"] >= 0.35 else "falta")
    por[r["edicao"]][k] += 1
for ed in sorted(por):
    print(ed, dict(por[ed]))
