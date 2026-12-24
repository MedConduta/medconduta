"""Tira o rodapé da Medway ("ENAMED - 2027", "INEP - Revalida - 2026", "ENARE 2027"...) que a extração
gruda no fim da última alternativa ou do enunciado. Só mexe em texto que termina em sigla + ano sem ponto final."""
import re

RE_RODAPE = re.compile(
    r"\s+(?:INEP\s*-?\s*)?"
    r"(?:(?:[A-ZÀ-Ú]{3,}|Revalida)(?:\s*-\s*[A-ZÀ-Ú][A-Za-zÀ-ú]+){0,2})"
    r"\s*-?\s*20\d\d(?:[./]\d)?\s*$"
)
RE_LID = re.compile(r"\s+(?:INEP\s+R\s+)?lid(?:\s+20\d\d)?\s*$")


def limpar(txt):
    if not txt:
        return txt
    novo = RE_RODAPE.sub("", txt)
    novo = RE_LID.sub("", novo)
    return novo.rstrip()
