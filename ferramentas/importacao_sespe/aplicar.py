"""Grava no banco as questões SES-PE revisadas (decisoes.py) e corrige as imagens.
python aplicar.py REPO [--publicar]
"""
import json, os, re, sys, glob, importlib.util

REPO = sys.argv[1]
PUBLICAR = "--publicar" in sys.argv
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(REPO, "ferramentas"))
import banco_questoes as BQ  # noqa
sys.path.insert(0, AQUI)
from decisoes import D, EXCLUIR, CORTAR_ALT  # noqa

ext = {f"{q['edicao']}|{q['numero']}": q for q in json.load(open(os.path.join(AQUI, "extraidas.json"), encoding="utf-8"))}
falt = {f"{x['edicao']}|{x['numero']}": x for x in json.load(open(os.path.join(AQUI, "faltantes.json"), encoding="utf-8"))}
temas = BQ.carregar_temas()

arquivos = {}
for f in sorted(glob.glob(os.path.join(BQ.DIR, "*.json"))):
    if f.endswith("indice.json"):
        continue
    arquivos[os.path.basename(f)] = json.load(open(f, encoding="utf-8"))
por_id = {q["id"]: (n, q) for n, qs in arquivos.items() for q in qs}
codigos = {q["codigo"]: q["id"] for _, q in por_id.values()}

removidas = json.load(open(os.path.join(REPO, "ferramentas/revisao/questoes-removidas-2026-11-03.json"), encoding="utf-8"))
ids_usados = set(por_id) | {x["questao"]["id"] for x in removidas}
prox = max(int(i[1:]) for i in ids_usados if re.fullmatch(r"q\d+", i)) + 1

EDICAO = {"2017.2": "2017.2", "2019.2": "2019.2", "2020.2": "2020.2", "2024.2": "2024.2", "2025.2": "2025.2", "2026.2": "2026.2", "2020": "2020.1", "2025": "2025.1"}

novas, erros = [], []
pend = [k for k, x in falt.items() if x["classe"] != "removida-conteudo"]
for k in sorted(pend, key=lambda s: (s.split("|")[0], int(s.split("|")[1]))):
    if k in EXCLUIR:
        continue
    if k not in D:
        erros.append(f"{k}: sem decisão")
        continue
    d, q = D[k], ext[k]
    alts = d.get("alternativas") or list(q["alternativas"])
    if k in CORTAR_ALT:
        alts = [a.split(CORTAR_ALT[k])[0].strip() for a in alts]
    enun = d.get("enunciado") or q["enunciado"]
    if d.get("contexto"):
        enun = d["contexto"].strip() + "\n" + enun.strip()
    t = temas[d["tema"]]
    ed = q["edicao"]
    ano = int(ed.split(".")[0])
    rid = falt[k].get("id_rem")
    if rid and rid not in por_id:
        qid = rid
    else:
        qid = f"q{prox}"
        prox += 1
    nova = {
        "id": qid, "codigo": None, "instituicao": "SES-PE", "ano": ano, "edicao": EDICAO.get(ed),
        "prova": BQ.PROVA_R1, "numero": q["numero"], "origem": "Prova oficial",
        "enunciado": enun.strip(), "alternativas": alts, "gabarito": q["gabarito"], "imagens": [],
        "comentario": d["comentario"].strip(),
        "grandeArea": BQ.AREA_POR_CATEGORIA[t["categoria"]], "especialidade": t["categoria"],
        "temaId": t["id"], "tema": t["titulo"], "subtema": None, "palavrasChave": [],
        "anulada": False, "aliases": [], "revisado": True,
        "fonte": f"Processo Seletivo de Residência Médica SES-PE {ed}",
    }
    nova["codigo"] = BQ.gerar_codigo(nova)
    if nova["codigo"] in codigos:
        erros.append(f"{k}: código {nova['codigo']} já usado por {codigos[nova['codigo']]}")
        continue
    if len(alts) not in (4, 5) or nova["gabarito"] not in "ABCDE"[: len(alts)] or any(not a.strip() for a in alts):
        erros.append(f"{k}: alternativas/gabarito inválidos {len(alts)} {nova['gabarito']}")
        continue
    codigos[nova["codigo"]] = qid
    novas.append((BQ.arquivo_da_especialidade(t["categoria"]), nova, k))

# imagens das provas originais
IMG = {
    "q77933": ["imagens/questoes/sespe/2020-q023-1.webp"],
    "q77923": ["imagens/questoes/sespe/2018-q026-1.webp"],
    "q77945": ["imagens/questoes/sespe/2022-q095-1.webp"],
    "q29011": ["imagens/questoes/sespe/2023-q021-1.webp"],
}

print(f"novas: {len(novas)}  (restauradas com o id antigo: {sum(1 for _, n, k in novas if n['id'] == falt[k].get('id_rem'))})")
for e in erros:
    print("ERRO", e)
for arq, n, k in novas:
    print(f"  {k:10s} {n['id']:7s} {n['codigo']:22s} {arq:28s} {n['tema'][:40]}")

if PUBLICAR and not erros:
    for arq, n, _ in novas:
        arquivos.setdefault(arq, []).append(n)
    for qid, imgs in IMG.items():
        _, q = por_id[qid]
        for u in imgs:
            assert os.path.exists(os.path.join(REPO, u)), u
        q["imagens"] = imgs
    for nome, qs in arquivos.items():
        BQ.salvar_json(os.path.join(BQ.DIR, nome), qs)
    json.dump([{"chave": k, "id": n["id"]} for _, n, k in novas], open(os.path.join(AQUI, "publicadas.json"), "w"), indent=1)
    print("gravado")
