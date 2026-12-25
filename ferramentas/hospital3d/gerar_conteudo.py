"""
Gera os pacotes de conteúdo do Hospital 3D (data/hospital/<sala>.json).

O conteúdo vem só do que a plataforma já tem: resumos e seções dos temas
(data/temas.json), flashcards (data/flashcards.json) e questões comentadas
(data/questoes/). Nada é escrito à mão aqui. Cada tema mantém o código fixo
do temas.json, para o progresso guardado no aparelho continuar valendo.

Uso: python ferramentas/hospital3d/gerar_conteudo.py
(rodar de novo quando temas ou questões forem atualizados).
"""
import html
import json
import os
import re
from collections import defaultdict

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(RAIZ, "data")
SAIDA = os.path.join(DATA, "hospital")

QUESTOES_POR_TEMA = 6
CARTOES_POR_TEMA = 10
FLASH_POR_TEMA = 6

TRAUMA = [
    "politrauma-abcde", "trauma-toracico", "trauma-abdominal", "trauma-choque", "trauma-face-cervical",
    "trauma-vascular-musculoesqueletico", "trauma-populacoes-especiais", "queimaduras",
    "tce-avaliacao-neurologica", "resposta-endocrino-metabolica-trauma",
]
EMERGENCIA_CLINICA = [
    "parada-cardiorrespiratoria-rcp", "iam", "angina-instavel-iamssst", "emergencia-hipertensiva",
    "choque-cardiogenico-classificacao", "disseccao-aorta", "tep", "asma-exacerbada", "dpoc-exacerbado",
    "avc-isquemico", "avc-hemorragico", "crise-convulsiva-epilepsia", "emergencias-toxicologicas-anafilaxia",
    "taquiarritmias", "bradiarritmias", "sincope", "coma-alteracoes-consciencia", "pericardite-tamponamento",
]
UTI_PALAVRAS = r"cetoacidose|distúrbios do potássio|distúrbios do sódio|ácido-básicos"

# sala -> categorias do temas.json (as listas explícitas acima têm prioridade)
SALAS = {
    "sala-vermelha-clinica": {"ids": EMERGENCIA_CLINICA},
    "sala-vermelha-trauma": {"ids": TRAUMA},
    "uti": {"categorias": ["Medicina Intensiva"], "titulo": UTI_PALAVRAS},
    "clinica-medica": {
        "categorias": [
            "Cardiologia", "Endocrinologia", "Nefrologia", "Pneumologia", "Gastroenterologia", "Hepatologia",
            "Hematologia", "Reumatologia", "Neurologia", "Geriatria", "Oncologia", "Psiquiatria", "Emergência",
        ]
    },
    "infectologia": {"categorias": ["Infectologia"]},
    "cirurgia-geral": {"categorias": ["Cirurgia Geral", "Urologia"]},
    "anestesiologia": {"categorias": ["Anestesiologia"]},
    "ortopedia": {"categorias": ["Ortopedia e Traumatologia"]},
    "ginecologia-obstetricia": {"categorias": ["Ginecologia", "Obstetrícia"]},
    "pediatria": {"categorias": ["Pediatria"]},
    "medicina-preventiva": {"categorias": ["Medicina Preventiva"]},
    "dermatologia": {"categorias": ["Dermatologia"]},
    "otorrinolaringologia": {"categorias": ["Otorrinolaringologia"]},
    "oftalmologia": {"categorias": ["Oftalmologia"]},
}
PRIORIDADE = {"alta": 0, "media": 1, "média": 1, "baixa": 2}
PULAR_SECAO = re.compile(r"aulas b[ôo]nus|diverg[êe]ncias|refer[êe]ncias", re.I)


def limpar(texto):
    """HTML -> texto simples, mantendo o negrito como **...**."""
    t = re.sub(r"<\s*(b|strong)\s*>", "**", texto, flags=re.I)
    t = re.sub(r"<\s*/\s*(b|strong)\s*>", "**", t, flags=re.I)
    t = re.sub(r"<br\s*/?>", " ", t, flags=re.I)
    t = re.sub(r"<[^>]+>", "", t)
    t = html.unescape(t)
    t = t.replace("****", "")
    return re.sub(r"\s+", " ", t).strip()


def frases(paragrafo):
    partes = re.split(r"(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9(*])", paragrafo)
    return [p.strip() for p in partes if p.strip()]


def cartoes_do_tema(tema):
    """Cartões curtos: frases do resumo do tema e frases com negrito das seções.

    No jogo, "Lembrar" esconde o que está em negrito (ou, sem negrito, os números).
    """
    cartoes = []
    vistos = set()

    def add(secao, f):
        original = f
        f = re.sub(r"^\*\*[^*]{1,40}:\*\*\s*", "", f)
        f = re.sub(r"^\*\*([^*]{1,40})\*\*:\s*", "", f)
        if secao == "Resumo" and not re.search(r"\d|=|→| é | são | deve| indica| causa| pode|:", f):
            return  # frase do resumo que só lista assuntos
        if secao != "Resumo" and "**" not in f:
            return  # sobrou só o texto depois de um rótulo: perde o sentido sozinho
        if f != original and re.match(r"^[A-Z]{2,}[- ]?[A-Z]*\s*\d{4}", f):
            return
        if not (45 <= len(f) <= 300) or f.count("**") % 2:
            return
        if re.match(r"(Provas|Estrat|Medway|MedCof|Aula)", f):
            return
        chave = re.sub(r"\W", "", f.lower())[:80]
        if chave in vistos:
            return
        vistos.add(chave)
        cartoes.append({"secao": secao, "texto": f})

    for f in frases(limpar(tema.get("resumo") or "")):
        if len(f) > 300:
            # frase longa do resumo: quebra nos pontos e vírgulas
            for parte in re.split(r";\s+", f):
                add("Resumo", parte[0].upper() + parte[1:] if parte else parte)
        else:
            add("Resumo", f)
    resumo_n = len(cartoes)
    for secao in tema.get("secoes") or []:
        if PULAR_SECAO.search(secao.get("titulo", "")):
            continue
        conteudo = secao.get("conteudo") or ""
        for bloco in re.findall(r"<(?:p|li)>(.*?)</(?:p|li)>", conteudo, flags=re.S):
            for f in frases(limpar(bloco)):
                negritos = re.findall(r"\*\*(.+?)\*\*", f)
                if negritos and all(len(n) <= 60 for n in negritos):
                    add(secao["titulo"], f)
    # resumo primeiro, depois um pouco de cada seção
    escolhidos = cartoes[: min(resumo_n, 6)]
    resto = defaultdict(list)
    for c in cartoes[resumo_n:]:
        resto[c["secao"]].append(c)
    while len(escolhidos) < CARTOES_POR_TEMA and any(resto.values()):
        for sec in list(resto):
            if resto[sec] and len(escolhidos) < CARTOES_POR_TEMA:
                escolhidos.append(resto[sec].pop(0))
    return escolhidos


def eh_prova_real(q):
    return bool(q.get("instituicao")) and bool(q.get("ano")) and q.get("origem") != "MedGustavo"


def nota_questao(q):
    """Ordena: prova real (SES-PE e ENAMED primeiro), mais recente, sem imagem, com comentário."""
    inst = q.get("instituicao") or ""
    return (
        0 if eh_prova_real(q) else 1,
        0 if inst in ("SES-PE", "ENAMED") else (1 if inst in ("ENARE", "Revalida") else 2),
        -(q.get("ano") or 0),
    )


def main():
    temas = json.load(open(os.path.join(DATA, "temas.json"), encoding="utf-8"))
    flash = json.load(open(os.path.join(DATA, "flashcards.json"), encoding="utf-8"))
    flash_por_tema = defaultdict(list)
    for c in flash:
        if "verso" not in c or c.get("imagem"):
            continue  # cartões de lacuna e com imagem ficam de fora
        flash_por_tema[c["temaId"]].append({"frente": limpar(c["frente"]), "verso": limpar(c["verso"])})

    # sala de cada tema
    sala_do_tema = {}
    for sala, regra in SALAS.items():
        for tid in regra.get("ids", []):
            sala_do_tema[tid] = sala
    for t in temas:
        if t["id"] in sala_do_tema:
            continue
        for sala, regra in SALAS.items():
            if regra.get("titulo") and re.search(regra["titulo"], t["titulo"], re.I):
                sala_do_tema[t["id"]] = sala
                break
    for t in temas:
        if t["id"] in sala_do_tema:
            continue
        for sala, regra in SALAS.items():
            if t["categoria"] in regra.get("categorias", []):
                sala_do_tema[t["id"]] = sala
                break

    # questões candidatas por tema
    pasta_q = os.path.join(DATA, "questoes")
    questoes = defaultdict(list)
    for nome in sorted(os.listdir(pasta_q)):
        if nome == "indice.json" or not nome.endswith(".json"):
            continue
        for q in json.load(open(os.path.join(pasta_q, nome), encoding="utf-8")):
            if q.get("temaId") not in sala_do_tema:
                continue
            if q.get("anulada") or q.get("imagens") or q.get("repetidaDe") or q.get("soNaProva"):
                continue
            if not q.get("comentario") or not q.get("gabarito") or len(q.get("alternativas") or []) < 2:
                continue
            if len(q["enunciado"]) > 1400:
                continue
            questoes[q["temaId"]].append(q)

    pacotes = defaultdict(list)
    for t in temas:
        sala = sala_do_tema.get(t["id"])
        if not sala:
            continue
        lista = sorted(questoes[t["id"]], key=nota_questao)[:QUESTOES_POR_TEMA]
        pacotes[sala].append(
            {
                "id": t["id"],
                "titulo": t["titulo"],
                "categoria": t["categoria"],
                "prioridade": PRIORIDADE.get((t.get("prioridadeProva") or "").lower(), 1),
                "resumo": limpar(t.get("resumo") or ""),
                "comoCai": [limpar(c) for c in (t.get("comoCai") or [])][:6],
                "cartoes": cartoes_do_tema(t),
                "flash": flash_por_tema[t["id"]][:FLASH_POR_TEMA],
                "questoes": [
                    {
                        "id": q["id"],
                        "real": eh_prova_real(q),
                        "criada": q.get("origem") == "MedGustavo",
                        "instituicao": q.get("instituicao"),
                        "ano": q.get("ano"),
                        "enunciado": q["enunciado"],
                        "alternativas": q["alternativas"],
                        "gabarito": "ABCDE".index(q["gabarito"]),
                        "comentario": q["comentario"],
                    }
                    for q in lista
                ],
            }
        )

    os.makedirs(SAIDA, exist_ok=True)
    resumo = {}
    for sala, lista in pacotes.items():
        lista.sort(key=lambda x: (x["prioridade"], x["titulo"]))
        caminho = os.path.join(SAIDA, f"{sala}.json")
        with open(caminho, "w", encoding="utf-8") as f:
            json.dump({"sala": sala, "versao": 1, "temas": lista}, f, ensure_ascii=False, separators=(",", ":"))
        resumo[sala] = {
            "temas": len(lista),
            "questoes": sum(len(x["questoes"]) for x in lista),
            "kb": os.path.getsize(caminho) // 1024,
        }
    # índice leve: busca, mapa e plano do dia sem baixar as salas
    indice = [
        {"id": t["id"], "titulo": t["titulo"], "sala": sala, "prioridade": t["prioridade"], "categoria": t["categoria"]}
        for sala, lista in sorted(pacotes.items())
        for t in lista
    ]
    with open(os.path.join(SAIDA, "indice.json"), "w", encoding="utf-8") as f:
        json.dump({"versao": 1, "temas": indice}, f, ensure_ascii=False, separators=(",", ":"))
    for sala, r in sorted(resumo.items()):
        print(sala, r)


if __name__ == "__main__":
    main()
