"""Troca só o comentário de questões de um lote MedCof já gravadas no banco (gabarito e resto ficam iguais).

python recomentar.py REPO LOTE_DIR PUBLICADAS.json NOVOS.txt [--publicar]

NOVOS.txt tem blocos:
@CHAVE
Certa (X): ...
Erradas: ...
Dica: ...
[Atenção: ...]

- X tem de ser o gabarito da decisão (o "GAB:" da decisão, se houver, senão o do arquivo).
- A questão gravada (id em PUBLICADAS) e as cópias dela no banco (repetidaDe) recebem o comentário,
  com as letras remapeadas pelo texto das alternativas (serve para IDOR embaralhado e para cópias).
- Com --publicar grava o banco e acrescenta a decisão atualizada em LOTE_DIR/dec/<inst>.jsonl.
"""
import ast, glob, json, os, re, sys, unicodedata

REPO, LOTE, PUB, NOVOS = sys.argv[1:5]
PUBLICAR = "--publicar" in sys.argv
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(REPO, "ferramentas"))
import banco_questoes as BQ  # noqa

LETRAS = "ABCDE"
# reaproveita norm, remapear e mapa_por_texto do aplicar.py sem executá-lo
src = open(os.path.join(AQUI, "aplicar.py"), encoding="utf-8").read()
arv = ast.parse(src)
ns = {"re": re, "unicodedata": unicodedata, "LETRAS": LETRAS}
for no in arv.body:
    if isinstance(no, ast.FunctionDef) and no.name in ("norm", "remapear", "mapa_por_texto"):
        exec(compile(ast.Module([no], []), "aplicar.py", "exec"), ns)
    if isinstance(no, ast.Assign) and any(getattr(t, "id", "") == "RE_ERR" for t in no.targets):
        exec(compile(ast.Module([no], []), "aplicar.py", "exec"), ns)
remapear, mapa_por_texto, norm = ns["remapear"], ns["mapa_por_texto"], ns["norm"]

fila = {q["chave"]: q for q in json.load(open(os.path.join(LOTE, "fila.json"), encoding="utf-8"))}
dec = {}
for f in glob.glob(os.path.join(LOTE, "dec", "*.jsonl")):
    for l in open(f, encoding="utf-8"):
        if l.strip():
            d = json.loads(l)
            dec[d["chave"]] = d
pub = {x["chave"]: x["id"] for x in json.load(open(PUB, encoding="utf-8"))}

arquivos = {}
for f in sorted(glob.glob(os.path.join(BQ.DIR, "*.json"))):
    if not f.endswith("indice.json"):
        arquivos[os.path.basename(f)] = json.load(open(f, encoding="utf-8"))
por_id, copias = {}, {}
for qs in arquivos.values():
    for q in qs:
        por_id[q["id"]] = q
        if q.get("repetidaDe"):
            copias.setdefault(q["repetidaDe"], []).append(q)

txt = open(NOVOS, encoding="utf-8").read()
blocos = [b.strip() for b in re.split(r"(?m)^(?=@)", txt) if b.strip()]
erros, avisos, novos_dec, n_q = [], [], [], 0
for b in blocos:
    linhas = [l.rstrip() for l in b.split("\n") if l.strip()]
    chave = linhas[0][1:].split(" | ")[0].strip()
    com = "\n".join(linhas[1:])
    d, q = dec.get(chave), fila.get(chave)
    if not d or not q or "comentario" not in d:
        erros.append(f"{chave}: sem decisão")
        continue
    gab = d.get("gabarito") or q["gabarito"]
    if not re.match(rf"^Certa \({gab}\):", com) or "\nErradas:" not in com or "\nDica:" not in com:
        erros.append(f"{chave}: formato (gabarito {gab})")
        continue
    if "Atenção:" in d["comentario"] and "Atenção:" not in com:
        avisos.append(f"{chave}: o comentário antigo tinha Atenção e o novo não")
    alts = list(q["alternativas"])
    for L, t in sorted((d.get("alts") or {}).items()):
        i = LETRAS.index(L)
        if i == len(alts):
            alts.append(t)
        else:
            alts[i] = t
    qid = pub.get(chave)
    if not qid or qid not in por_id:
        erros.append(f"{chave}: não está no banco")
        continue
    alvos = [por_id[qid]] + copias.get(qid, [])
    for t in alvos:
        if [norm(a) for a in t["alternativas"]] == [norm(a) for a in alts]:
            c = com
        else:
            m = mapa_por_texto(alts, t["alternativas"])
            if m is None:
                avisos.append(f"{chave} -> {t['id']}: alternativas não batem, ficou o comentário antigo")
                continue
            c = remapear(com, m)
        if not c.startswith(f"Certa ({t['gabarito']}):"):
            avisos.append(f"{chave} -> {t['id']}: letra da certa não bate com o gabarito do banco")
            continue
        t["comentario"] = c
        n_q += 1
    nd = dict(d)
    nd["comentario"] = com
    novos_dec.append(nd)

for e in erros:
    print("ERRO", e)
for a in avisos:
    print("AVISO", a)
print("blocos", len(blocos), "ok", len(novos_dec), "erros", len(erros), "| questões do banco atualizadas", n_q)
if PUBLICAR and novos_dec:
    for nome, qs in arquivos.items():
        BQ.salvar_json(os.path.join(BQ.DIR, nome), qs)
    por = {}
    for d in novos_dec:
        por.setdefault(d["chave"].split("|")[0], []).append(d)
    for inst, ds in por.items():
        with open(os.path.join(LOTE, "dec", inst + ".jsonl"), "a", encoding="utf-8") as f:
            for d in ds:
                f.write(json.dumps(d, ensure_ascii=False) + "\n")
    print("gravado")
