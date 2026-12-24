"""Cruza o lote extraído com o banco e consigo mesmo; aplica o filtro de qualidade.
python montar.py REPO LOTE_DIR
Saída: LOTE_DIR/fila.json (questões novas, na ordem, com 'chave'), LOTE_DIR/resumo.json
"""
import json, glob, os, re, sys, unicodedata, collections

REPO, LOTE = sys.argv[1], sys.argv[2]


def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def palavras(q):
    return [w for w in norm(q["enunciado"] + " " + " ".join(q.get("alternativas") or [])).split() if len(w) > 2]


def sh(ws, k=4):
    return {" ".join(ws[i:i + k]) for i in range(max(1, len(ws) - k + 1))}


banco = []
for f in glob.glob(os.path.join(REPO, "data", "questoes", "*.json")):
    if not f.endswith("indice.json"):
        banco += json.load(open(f, encoding="utf-8"))
rem = json.load(open(os.path.join(REPO, "ferramentas/revisao/questoes-removidas-2026-11-03.json"), encoding="utf-8"))
banco_rem = [x["questao"] for x in rem]

inv = collections.defaultdict(list)
bsh = []
for i, q in enumerate(banco + banco_rem):
    s = sh(palavras(q))
    bsh.append(s)
    for t in s:
        inv[t].append(i)
NB = len(banco)


def melhor(s, excluir=None):
    cont = collections.Counter()
    for t in s:
        lst = inv.get(t, ())
        if len(lst) > 300:
            continue
        for i in lst:
            cont[i] += 1
    best, sc = None, 0.0
    for i, c in cont.most_common(10):
        j = c / max(1, min(len(s), len(bsh[i])))
        if j > sc:
            best, sc = i, j
    return best, sc


CITA = re.compile(r"(?i)\b(figura|imagem abaixo|imagem a seguir|imagens abaixo|na imagem|a seguir:?\s*$|radiografia (abaixo|a seguir)|tomografia (abaixo|a seguir)|eletrocardiograma (abaixo|a seguir)|ecg (abaixo|a seguir)|gr[aá]fico|tabela abaixo|quadro abaixo|fotografia|foto abaixo)\b")
DEPENDE = re.compile(r"(?i)(quest[aã]o anterior|paciente (acima|da quest)|caso (acima|anterior|cl[ií]nico anterior)|mesmo paciente|ainda sobre o caso|dessa paciente|desse paciente)")

ext = json.load(open(os.path.join(LOTE, "extraidas.json"), encoding="utf-8"))
res, fila = collections.Counter(), []
vistos = []  # (shingles, chave, instituicao)
for q in ext:
    q["chave"] = f"{q['instituicao']}|{q['ano']} {q['prova']}|{q['numero']:03d}"  # o ano entra na chave: a mesma prova se repete de um ano para outro
    alts = q["alternativas"]
    if not q["tem_gab"]:
        res["sem gabarito"] += 1; continue
    if q["anulada"]:
        res["anulada"] += 1; continue
    if len(alts) not in (4, 5) or any(not a.strip() for a in alts) or q["gabarito"] not in "ABCDE"[:len(alts)]:
        res["alternativas quebradas"] += 1; continue
    if CITA.search(q["enunciado"]) and not q["imagens"]:
        res["cita imagem ausente"] += 1; continue
    s = sh(palavras(q))
    b, sc = melhor(s)
    if sc >= 0.6:
        res["já no banco" if b < NB else "removida antes (fica fora)"] += 1
        continue
    rep = None
    for s2, ch2, inst2 in vistos:
        j = len(s & s2) / max(1, min(len(s), len(s2)))
        if j >= 0.85:
            rep = ch2; break
    q["repetidaDe_chave"] = rep
    q["depende"] = bool(DEPENDE.search(q["enunciado"]))
    vistos.append((s, q["chave"], q["instituicao"]))
    res["nova" if not rep else "nova (cópia dentro do lote)"] += 1
    fila.append(q)
json.dump(fila, open(os.path.join(LOTE, "fila.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump(dict(res), open(os.path.join(LOTE, "resumo.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(dict(res))
print("na fila:", len(fila), "| dependem da anterior:", sum(q["depende"] for q in fila))
print(collections.Counter(q["instituicao"] for q in fila if not q["repetidaDe_chave"]))
