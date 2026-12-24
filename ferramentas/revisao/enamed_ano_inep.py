"""ENAMED passa a usar o ano de aplicação do INEP.

A MedCof e a Medway rotulam o ENAMED pelo ano de ingresso na residência: o "ENAMED 2026" do banco (origem
MedCof) é a prova aplicada pelo INEP em 19/10/2025, que o INEP chama de ENAMED 2025. A prova de 13/09/2026
(ENAMED 2026 para o INEP, "2027" na Medway) entra pelo lote recente. Este script troca o ano das questões
antigas de 2026 para 2025 e refaz o código. Rodar uma vez: só mexe em ENAMED 2026 de origem MedCof.

python ferramentas/revisao/enamed_ano_inep.py
"""
import glob, json, os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))
import banco_questoes as BQ  # noqa

n = 0
for f in sorted(glob.glob(os.path.join(BQ.DIR, "*.json"))):
    if f.endswith("indice.json"):
        continue
    qs = json.load(open(f, encoding="utf-8"))
    mudou = False
    for q in qs:
        if q.get("instituicao") == "ENAMED" and q.get("ano") == 2026 and q.get("origem") == "MedCof":
            q["ano"] = 2025
            q["codigo"] = BQ.gerar_codigo(q)
            if q.get("fonte"):
                q["fonte"] = q["fonte"].replace("ENAMED 2026", "ENAMED 2025")
            n += 1
            mudou = True
    if mudou:
        BQ.salvar_json(f, qs)
print("ENAMED 2026 -> 2025:", n)
