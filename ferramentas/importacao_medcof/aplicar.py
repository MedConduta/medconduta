"""Grava no banco as questões de um lote MedCof já classificadas e comentadas.

python aplicar.py REPO LOTE_DIR [--publicar] [--inst INST,INST...]

LOTE_DIR tem fila.json e img/ (gerados por extrair.py + montar.py) e dec/<INST>.jsonl (add_dec.py).
Nesta pasta, lote2024A/dec guarda as decisões do lote 2024-A.

- Refaz a deduplicação contra o banco atual (a main muda toda semana): questão já no banco fica fora.
- Cópias dentro do lote (R1 que repete o R+ etc.) entram com repetidaDe = id da original, com o
  comentário da original e as letras remapeadas pelo texto das alternativas.
- IDOR até 2024: a prova traz sempre a A como certa (de 2025 em diante não); as alternativas são embaralhadas de forma determinística
  e o gabarito e as letras do comentário são remapeados.
- "GAB: X" na decisão substitui o gabarito do arquivo; "EXCLUIR" deixa a questão fora.
- "ANULADA" grava anulada=true (as cópias da mesma instituição herdam); "FORCAR" grava mesmo que o filtro
  ache parecida no banco (questão adaptada de outra prova, com outras alternativas).
- Questões da Medway passam por rodape.limpar (tira "ENAMED - 2027" etc. do fim das alternativas).
"""
import collections, difflib, glob, hashlib, json, os, random, re, shutil, sys, unicodedata

REPO, LOTE = sys.argv[1], sys.argv[2]
PUBLICAR = "--publicar" in sys.argv
SO_INST = None
if "--inst" in sys.argv:
    SO_INST = set(sys.argv[sys.argv.index("--inst") + 1].split(","))
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(REPO, "ferramentas"))
import banco_questoes as BQ  # noqa
sys.path.insert(0, AQUI)
import rodape  # noqa

LETRAS = "ABCDE"


def idor_embaralha(q):
    return q["instituicao"] == "IDOR" and int(q["ano"]) < 2025


def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def palavras(q):
    # alternativas em ordem alfabética: a mesma questão com as alternativas embaralhadas casa igual
    alts = " ".join(sorted(norm(a) for a in (q.get("alternativas") or [])))
    return [w for w in (norm(q["enunciado"]) + " " + alts).split() if len(w) > 2]


def _txt(a):
    return norm(a).replace(" ", "")


def alt_iguais(a1, a2):
    """Alternativas iguais, em qualquer ordem: todas menos uma têm par do outro lado 85% parecido."""
    A, B = [_txt(a) for a in (a1 or [])], [_txt(a) for a in (a2 or [])]
    if not A or not B:
        return False
    ok = sum(1 for x in A if any(x == y or difflib.SequenceMatcher(None, x, y).ratio() >= 0.85 for y in B))
    return ok >= len(A) - 1


def mesma_certa(q, b):
    """A alternativa correta das duas tem o mesmo texto (a letra muda quando a banca embaralha)."""
    ga, gb, aa, ab = q.get("gabarito"), b.get("gabarito"), q.get("alternativas") or [], b.get("alternativas") or []
    if not ga or not gb or "ABCDE".find(ga) >= len(aa) or "ABCDE".find(gb) >= len(ab):
        return True
    x, y = _txt(aa["ABCDE".find(ga)]), _txt(ab["ABCDE".find(gb)])
    return x == y or difflib.SequenceMatcher(None, x, y).ratio() >= 0.85


def mesma_questao(q, b):
    """Enunciado parecido só é cópia se as alternativas e a resposta certa também coincidem."""
    return alt_iguais(q.get("alternativas"), b.get("alternativas")) and mesma_certa(q, b)


def sh(ws, k=4):
    return {" ".join(ws[i:i + k]) for i in range(max(1, len(ws) - k + 1))}


# ---------- banco atual ----------
temas = BQ.carregar_temas()
arquivos = {}
for f in sorted(glob.glob(os.path.join(BQ.DIR, "*.json"))):
    if f.endswith("indice.json"):
        continue
    arquivos[os.path.basename(f)] = json.load(open(f, encoding="utf-8"))
banco = [q for qs in arquivos.values() for q in qs]
ATIVOS = {q["id"] for q in banco}  # só liga cópia a questão que ainda está no banco
codigos = {q["codigo"]: q["id"] for q in banco}
removidas = json.load(open(os.path.join(REPO, "ferramentas/revisao/questoes-removidas-2026-11-03.json"), encoding="utf-8"))
ids_usados = {q["id"] for q in banco} | {x["questao"]["id"] for x in removidas}
for q in banco:
    ids_usados.update(q.get("aliases") or [])
prox = max(int(i[1:]) for i in ids_usados if re.fullmatch(r"q\d+", i)) + 1

todas = banco + [x["questao"] for x in removidas]
inv, bsh = collections.defaultdict(list), []
for i, q in enumerate(todas):
    s = sh(palavras(q))
    bsh.append(s)
    for t in s:
        inv[t].append(i)


# mesma prova e mesmo número já no banco (outra origem: MedCof x Medway x prova oficial)
_slot = collections.defaultdict(list)


def _pv(p):
    """Nome da prova normalizado para comparar: 'R+ — Neuro Pediatria' = 'R+ — Neuropediatria' = 'r-neuropediatria'."""
    import unicodedata
    t = unicodedata.normalize("NFKD", (p or "").lower()).encode("ascii", "ignore").decode()
    t = t.replace("neurologia pediatrica", "neuropediatria").replace("r1 — ", "r1").replace("r+ — ", "r+")
    return re.sub(r"[^a-z0-9+]", "", t)


for _b in todas:
    if _b.get("numero") is not None:
        _slot[(_b.get("instituicao"), _b.get("ano"), _pv(_b.get("prova")), _b.get("numero"))].append(_b)


def mesmo_slot(q):
    for b in _slot.get((q["instituicao"], q["ano"], _pv(q["prova"]), q["numero"]), ()):
        # sem edição dos dois lados, ou a mesma edição; se só um lado tem edição, decide o texto
        if (q.get("edicao") or None) == (b.get("edicao") or None):
            return b
    return None


def no_banco(q):
    b = mesmo_slot(q)
    if b is not None:
        return b, 1.0
    s = sh(palavras(q))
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
    return (todas[best], sc) if best is not None else (None, 0.0)


# ---------- lote ----------
fila = json.load(open(os.path.join(LOTE, "fila.json"), encoding="utf-8"))
# siglas e nomes de prova sempre no padrão do banco (a chave da fila não muda)
_SIG = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "medway", "siglas_mw.json"), encoding="utf-8"))
_SIG.update({v: v for v in _SIG.values()})
PROVA_RENOMEIA = {
    ("IAMSPE-SP", "R+ — Alergia e Imunologia Pediátrica"): "R+ — Pediatria",
}
for _q in fila:
    _q["instituicao"] = _SIG.get(_q["instituicao"], _q["instituicao"])
    _q["prova"] = PROVA_RENOMEIA.get((_q["instituicao"], _q["prova"]), _q["prova"])
dec = {}
for f in glob.glob(os.path.join(LOTE, "dec", "*.jsonl")):
    for l in open(f, encoding="utf-8"):
        if l.strip():
            d = json.loads(l)
            dec[d["chave"]] = d  # a última decisão vale
por_chave = {q["chave"]: q for q in fila}

RE_ERR = re.compile(r"(^|; )((?:[A-E](?:, e |, | e ))*[A-E])(?=,)")


def remapear(com, m):
    """m: letra antiga -> letra nova. Troca 'Certa (X)' e as letras do início de cada item de 'Erradas:'."""
    out = []
    for l in com.split("\n"):
        if l.startswith("Certa ("):
            l = re.sub(r"^Certa \(([A-E])\)", lambda x: f"Certa ({m[x.group(1)]})", l)
        elif l.startswith("Erradas: "):
            corpo = l[len("Erradas: "):]

            def troca_lista(x):
                return x.group(1) + re.sub(r"[A-E]", lambda y: m[y.group(0)], x.group(2))

            corpo = RE_ERR.sub(troca_lista, corpo)
            itens = corpo.split("; ")
            if all(re.match(r"[A-E](?:,| e)", it) for it in itens):
                # reordena letras dentro de listas "D e A," -> "A e D," e os itens por letra
                def ordena(it):
                    mm = re.match(r"((?:[A-E](?:, e |, | e ))*[A-E])(?=,)", it)
                    if not mm:
                        return it
                    ls = sorted(re.findall(r"[A-E]", mm.group(1)))
                    lista = ls[0] if len(ls) == 1 else ", ".join(ls[:-1]) + " e " + ls[-1]
                    return lista + it[mm.end():]

                itens = sorted((ordena(it) for it in itens), key=lambda it: it[0])
            l = "Erradas: " + "; ".join(itens)
        out.append(l)
    return "\n".join(out)


def embaralhar(chave, alts, gab, com):
    rnd = random.Random(int(hashlib.sha1(chave.encode()).hexdigest()[:12], 16))
    n = len(alts)
    perm = list(range(n))
    while True:
        rnd.shuffle(perm)
        if perm[0] != 0 or n < 2:  # garante que a certa não fique sempre na A
            break
    novas = [alts[p] for p in perm]  # nova posição i recebe a antiga perm[i]
    m = {LETRAS[p]: LETRAS[i] for i, p in enumerate(perm)}
    return novas, m[gab], remapear(com, m)


def mapa_por_texto(orig, rep):
    """letra na original -> letra na cópia, pelo texto das alternativas."""
    no, nr = [norm(a) for a in orig], [norm(a) for a in rep]
    if len(no) != len(nr):
        return None
    m = {}
    for i, a in enumerate(no):
        cand = [j for j, b in enumerate(nr) if b == a]
        if len(cand) == 1:
            m[i] = cand[0]
    for i, a in enumerate(no):
        if i in m:
            continue
        ws = set(a.split())
        livres = [j for j in range(len(nr)) if j not in m.values()]
        sc = sorted(((len(ws & set(nr[j].split())) / max(1, min(len(ws), len(set(nr[j].split())))), j) for j in livres), reverse=True)
        if sc and sc[0][0] >= 0.8 and (len(sc) == 1 or sc[1][0] < sc[0][0] - 0.15):
            m[i] = sc[0][1]
    faltam = [i for i in range(len(no)) if i not in m]
    livres = [j for j in range(len(nr)) if j not in m.values()]
    if len(faltam) == 1 and len(livres) == 1:
        m[faltam[0]] = livres[0]  # a última sobra por exclusão
    if len(m) != len(no) or len(set(m.values())) != len(m):
        return None
    return {LETRAS[i]: LETRAS[j] for i, j in m.items()}


res = collections.Counter()
avisos = []
final = {}  # chave -> questão nova (antes do id)
id_de = {}  # chave -> id (nova ou do banco)


PREFIXO_AREA = re.compile(r"^\s*(Pediatria|Neuropediatria|Cirurgia(?: Geral)?|Cl[ií]nica M[eé]dica|Ginecologia e Obstetr[ií]cia|Ginecologia|Obstetr[ií]cia|Medicina Preventiva(?: e Social)?|Sa[uú]de Coletiva)\s+-\s+")


def limpar_medway(q):
    q = dict(q, enunciado=PREFIXO_AREA.sub("", q["enunciado"]))
    if q.get("origem") == "Medway":
        q = dict(q, enunciado=rodape.limpar(q["enunciado"]), alternativas=[rodape.limpar(a) for a in q["alternativas"]])
    return q


def montar_base(q, d):
    alts = list(q["alternativas"])
    for L, txt in sorted((d.get("alts") or {}).items()):
        i = LETRAS.index(L)
        if i == len(alts):
            alts.append(txt)  # alternativa que a extração tinha grudado na anterior
        else:
            alts[i] = txt
    enun = d.get("enunciado") or q["enunciado"]
    gab = d.get("gabarito") or q["gabarito"]
    return enun, alts, gab, d["comentario"]


def nova_questao(q, enun, alts, gab, com, tema):
    t = temas[tema]
    n = {
        "id": None, "codigo": None, "instituicao": q["instituicao"], "ano": q["ano"], "edicao": q.get("edicao"),
        "prova": q["prova"], "numero": q["numero"], "origem": q.get("origem") or "MedCof",
        "enunciado": enun.strip(), "alternativas": alts, "gabarito": gab, "imagens": [],
        "comentario": com.strip(),
        "grandeArea": BQ.AREA_POR_CATEGORIA[t["categoria"]], "especialidade": t["categoria"],
        "temaId": t["id"], "tema": t["titulo"], "subtema": None, "palavrasChave": [],
        "anulada": False, "aliases": [], "revisado": True,
        "fonte": f"Prova de Residência Médica {q['instituicao']} {q['ano']} — {q['prova']}",
        "classificacao": "manual",
    }
    n["codigo"] = BQ.gerar_codigo(n)
    return n


# 1) originais
for q in fila:
    if q.get("repetidaDe_chave") and q["chave"] not in dec:
        continue
    if SO_INST and q["instituicao"] not in SO_INST:
        continue
    k = q["chave"]
    d = dec.get(k)
    if not d:
        res["sem decisão"] += 1
        avisos.append(f"{k}: sem decisão")
        continue
    if d.get("excluir"):
        res["excluída"] += 1
        continue
    q = limpar_medway(q)
    b, sc = no_banco(q)
    if sc >= 0.6 and b is not None and mesmo_slot(q) is None:  # mesma prova e número: a marca d'água não deve separar
        _e, _a, _g, _c = montar_base(q, d)  # compara já com as correções da decisão (alternativas, gabarito)
        if not mesma_questao(dict(q, alternativas=_a, gabarito=_g), b):
            sc = 0.0  # enunciado parecido ou idêntico, mas outras alternativas ou outra resposta: é outra questão
    if sc >= 0.6 and not d.get("forcar"):
        res["já no banco agora"] += 1
        avisos.append(f"{k}: já no banco como {b['id']} ({b.get('prova')} {b.get('ano')} {b.get('edicao') or ''})")
        if b["id"] in {x["id"] for x in banco}:
            id_de[k] = b["id"]
        continue
    enun, alts, gab, com = montar_base(q, d)
    base = (alts, gab)
    if idor_embaralha(q):
        alts, gab, com = embaralhar(k, alts, gab, com)
    n = nova_questao(q, enun, alts, gab, com, d["tema"])
    n["anulada"] = bool(d.get("anulada"))
    n["_base"] = base
    n["_q"] = q
    if sc >= 0.6 and d.get("forcar") and b is not None and b["id"] in ATIVOS and not d.get("sem_ligar"):
        # entrou forçada por ser igual a uma do banco (outra prova do mesmo processo): liga como cópia
        n["_repid"] = b.get("repetidaDe") or b["id"]
        res["forçada como cópia do banco"] += 1
        avisos.append(f"{k}: cópia de {n['_repid']} ({b.get('prova')} {b.get('ano')}), semelhança {sc:.2f}")
    final[k] = n
    res["nova"] += 1

# 2) cópias dentro do lote (cópia de cópia aponta para a original de fato)
def raiz(ko):
    vistos = set()
    while ko in por_chave and por_chave[ko].get("repetidaDe_chave") and ko not in dec and ko not in vistos:
        vistos.add(ko)
        ko = por_chave[ko]["repetidaDe_chave"]
    return ko


for q in fila:
    ko = raiz(q.get("repetidaDe_chave"))
    if not ko or q["chave"] in dec:
        continue
    if SO_INST and q["instituicao"] not in SO_INST:
        continue
    k = q["chave"]
    q = limpar_medway(q)
    if ko in final:
        o = final[ko]
        (oalts, ogab), oc = o["_base"], dec[ko]["comentario"]
        m = mapa_por_texto(oalts, q["alternativas"])
        if m is None:
            if norm(" ".join(oalts)) == norm(" ".join(q["alternativas"])):
                m = {L: L for L in LETRAS[:len(oalts)]}
            else:
                res["cópia sem mapa de alternativas (fica fora)"] += 1
                avisos.append(f"{k}: cópia de {ko} com alternativas diferentes")
                continue
        alts, gab, com = list(q["alternativas"]), m[ogab], remapear(oc, m)
        if q["gabarito"] != gab and not dec[ko].get("gabarito"):
            avisos.append(f"{k}: gabarito {q['gabarito']} na cópia, {gab} pela original {ko}")
        if idor_embaralha(q):
            alts, gab, com = embaralhar(k, alts, gab, com)
        n = nova_questao(q, q["enunciado"], alts, gab, com, o["temaId"])
        n["anulada"] = o["anulada"] and o["instituicao"] == n["instituicao"]
        n["_rep"] = ko
        n["_q"] = q
        final[k] = n
        res["cópia (repetidaDe)"] += 1
    elif ko in id_de:
        res["cópia de questão já no banco (fica fora)"] += 1
    else:
        res["cópia de excluída (fica fora)"] += 1

# 3) ids, códigos, imagens
ids_banco = {x["id"] for x in banco} | {a for x in banco for a in (x.get("aliases") or [])}
ids_dados = set()
pend_img = []
saida = []
for k, n in final.items():
    if n["codigo"] in codigos:
        avisos.append(f"{k}: código {n['codigo']} já existe ({codigos[n['codigo']]})")
        res["código repetido (fica fora)"] += 1
        continue
    fixo = (dec.get(k) or {}).get("id_fixo")  # questão removida que volta: reaproveita o id antigo, se livre
    if fixo and fixo not in ids_banco and fixo not in ids_dados:
        n["id"] = fixo
    else:
        n["id"] = f"q{prox}"
        prox += 1
    ids_dados.add(n["id"])
    codigos[n["codigo"]] = n["id"]
    id_de[k] = n["id"]
    saida.append((k, n))

for k, n in saida:
    q = n.pop("_q")
    n.pop("_base", None)
    ko = n.pop("_rep", None)
    if ko:
        n["repetidaDe"] = id_de[ko]
    rid = n.pop("_repid", None)
    if rid and not n.get("repetidaDe"):
        n["repetidaDe"] = rid
    pasta = f"imagens/questoes/{BQ.slug(q['instituicao'])}/{q['ano']}"
    for im in q.get("imagens") or []:
        dest = f"{pasta}/{q['ano']}-{im}"
        n["imagens"].append(dest)
        pend_img.append((os.path.join(LOTE, "img", im), os.path.join(REPO, dest)))
    alts = n["alternativas"]
    if len(alts) not in (4, 5) or n["gabarito"] not in LETRAS[:len(alts)] or not re.match(rf"^Certa \({n['gabarito']}\):", n["comentario"]):
        avisos.append(f"{k}: alternativas/gabarito/comentário inconsistentes")

print(dict(res))
print("a gravar:", len(saida), "| com imagem:", sum(1 for _, n in saida if n["imagens"]), "| sem comentário:", sum(1 for _, n in saida if not n["comentario"]))
print(collections.Counter(n["instituicao"] for _, n in saida))
for a in [a for a in avisos if "sem decisão" not in a][:int(os.environ.get("AVISOS", "80"))]:
    print("AVISO", a)
if len(avisos) > 80:
    print(f"... mais {len(avisos) - 80} avisos")

if PUBLICAR:
    for src, dst in pend_img:
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(src, dst)
    for _, n in saida:
        arquivos.setdefault(BQ.arquivo_da_especialidade(n["especialidade"]), []).append(n)
    for nome, qs in arquivos.items():
        BQ.salvar_json(os.path.join(BQ.DIR, nome), qs)
    json.dump([{"chave": k, "id": n["id"]} for k, n in saida],
              open(os.path.join(LOTE, "publicadas.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("gravado")
