"""Falha se o sexo ou a idade do paciente (perfil.py) não bater com o setor do tema ou com a fala."""
import re
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import queixas as Q  # noqa: E402
import perfil as P  # noqa: E402
import setores as S  # noqa: E402

CRIANCA = re.compile(r"^(Meu filho|Minha filha|Meu bebê|Minha bebê|Ela caiu do sofá)")
EU = r"(?:estou|ando|fiquei|sou|fui|me acho|acordo|acordei|caí|estava)(?: muito| todo| toda| um pouco)? "
FEM = re.compile(r"\b(?:menstrua\w*|vagina|vulva|mamografia|preventivo|ovário|grávida|gravidez|gesta\w*|meu marido|ganhei meu bebê|"
                 r"tive bebê|engravidar|corrimento|contrações|trabalho de parto|fazendo força|" + EU +
                 r"(?:cansada|tonta|pálida|fraca|irritada|agitada|gorda|abandonada|abusada|obesa|sentada|cheia|nervosa))\b", re.I)
MASC = re.compile(r"\b(?:pênis|testículo|próstata|minha esposa|professor|" + EU +
                  r"(?:cansado|tonto|picado|esfaqueado|inchado|fraco|internado|sufocado|cheio|amarelo|diabético|agredido|"
                  r"desempregado|confuso|empolado|desanimado|alto e magro|nervoso))\b", re.I)
# qualquer adjetivo com gênero logo depois de "estou", "fiquei", "ando"... (ex.: "Estou empachado")
EU_ADJ = re.compile(r"\b(?:estou|ando|fiquei|sou|fui|me acho|me sinto|acordo|acordei|caí|estava|vivo|continuo|fico)"
                    r"(?: muito| todo| toda| um pouco| meio| tão| sempre)? (\w{4,})", re.I)
NAO_ADJ = re.compile(r"(?:ndo|junto|numa|duas|atleta)$", re.I)
# até 13 semanas a barriga não aparece: gestante sem o boneco grávido
INICIO = re.compile(r"grávida de (?:[1-9]|1[0-3]|uma|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze) semanas", re.I)
GEST = re.compile(r"\b(grávida|\d+ semanas|contrações|trabalho de parto|fazendo força|são gêmeos|o parto não começou)\b", re.I)


# doenças que só existem num sexo, pelo nome do tema
SO_F = re.compile(r"dip|cervicite|mama|colo-utero|endometri|ovario|uter|vulv|vagin|gestac|parto|puerper|climaterio|sop\b")
SO_M = re.compile(r"prostat|testicul|escroto")


def setor_de():
    d = {}
    for sid, v in S.SETORES.items():
        for t in v[2]:
            d[t] = sid
    return d


def erros():
    sec, out = setor_de(), []
    for k in P.PERFIL:
        if k not in Q.QUEIXAS:
            out.append(f"{k}: perfil de tema sem queixa")
    for k, q in Q.QUEIXAS.items():
        p = P.PERFIL.get(k, "")
        if set(p) - set("fmgvj") or ("f" in p and "m" in p) or ("g" in p and "f" not in p):
            out.append(f"{k}: código inválido {p!r}")
        if CRIANCA.match(q):
            if p:
                out.append(f"{k}: fala de acompanhante de criança não leva perfil ({p!r})")
            continue
        s = sec.get(k, "")
        if SO_M.search(k) and "m" not in p:
            out.append(f"{k}: doença masculina deveria ser homem")
        if (s in ("mul", "pre", "alt", "par") or FEM.search(q) or SO_F.search(k)) and "f" not in p:
            out.append(f"{k}: deveria ser mulher ({s}) — {q}")
        if MASC.search(q) and "m" not in p:
            out.append(f"{k}: deveria ser homem — {q}")
        for w in EU_ADJ.findall(q):
            if NAO_ADJ.search(w):
                continue
            if re.search(r"os?$", w) and "m" not in p:
                out.append(f"{k}: '{w}' pede paciente homem — {q}")
            elif re.search(r"as?$", w) and "f" not in p:
                out.append(f"{k}: '{w}' pede paciente mulher — {q}")
        if INICIO.search(q):
            if "g" in p:
                out.append(f"{k}: gestação inicial não tem barriga, use 'f' sem 'g' — {q}")
            if "f" not in p:
                out.append(f"{k}: gestante deveria ser mulher — {q}")
        elif GEST.search(q) and "g" not in p and not re.search(r"Na outra gravidez|perdi três gestações|Tentamos|não estou grávida", q):
            out.append(f"{k}: deveria ser gestante — {q}")
        if "g" in p and not GEST.search(q):
            out.append(f"{k}: marcada como gestante sem gestação na fala — {q}")
        m = re.search(r"Tenho (\d+) anos", q)
        if m:
            n = int(m.group(1))
            if n >= 60 and "v" not in p:
                out.append(f"{k}: {n} anos deveria ser idoso")
            if n <= 30 and "j" not in p:
                out.append(f"{k}: {n} anos deveria ser jovem")
            if n < 60 and "v" in p:
                out.append(f"{k}: {n} anos não é idoso")
    return out


if __name__ == "__main__":
    e = erros()
    for x in e:
        print("✗", x)
    print(f"{'ok' if not e else 'FALHOU'}: {len(Q.QUEIXAS)} queixas, {len(e)} problema(s)")
    sys.exit(1 if e else 0)
