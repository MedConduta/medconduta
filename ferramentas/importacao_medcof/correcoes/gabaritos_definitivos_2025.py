"""Corrige questões já publicadas conforme gabaritos definitivos oficiais.

ENARE 2025/2026 (R+, áreas pediátricas): as questões comuns de puberdade
precoce, reanimação neonatal e cateter nasal de alto fluxo na bronquiolite
foram anuladas no gabarito definitivo (Q51, Q61 e Q73 na maioria dos cadernos).
Também corrige três gabaritos que divergiam do definitivo.
Uso: python -X utf8 ferramentas/importacao_medcof/correcoes/gabaritos_definitivos_2025.py
"""
import glob, json, os, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(RAIZ, "ferramentas"))
from banco_questoes import salvar_json

ANULAR = {
    "puberdade": "Atenção: a FGV anulou esta questão no gabarito definitivo do ENARE 2025/2026; o raciocínio sobre puberdade precoce continua válido para estudo.",
    "reanimacao": "Atenção: a FGV anulou esta questão no gabarito definitivo do ENARE 2025/2026; a sequência da reanimação neonatal descrita continua sendo a recomendada.",
    "cnaf": "Atenção: a FGV anulou esta questão no gabarito definitivo do ENARE 2025/2026 (questão sob recurso); os parâmetros de alto fluxo citados seguem a prática usual.",
}
def tipo(q):
    e = q["enunciado"]
    if e.startswith("Menina de 6 anos e 9 meses é trazida ao consultório por um crescimento acelerado"): return "puberdade"
    if e.startswith("Recém-nascida do sexo feminino, com 38 semanas e pré-natal adequado") and "hipotônica, em apneia" in e: return "reanimacao"
    if e.startswith("Lactente masculino, 8 meses, 8 kg, previamente hígido") and "alto fluxo" in e: return "cnaf"

GAB = {  # id: (gabarito definitivo, novo comentário)
    "q81863": ("A", "Para responder: edema de face e fossas supraclaviculares, circulação colateral em pelerine, varizes sublinguais, cefaleia e piora ao deitar formam a síndrome da veia cava superior. Num homem jovem, não tabagista, com alargamento do mediastino anterossuperior, a causa mais provável é um tumor do mediastino anterior.\nCerta (A): tumor de células germinativas extragonadal. É típico de homens jovens, fica no mediastino anterior e cresce rápido, podendo comprimir a veia cava superior; é a resposta do gabarito definitivo da FGV.\nErradas: B, o bócio mergulhante é mais comum em idosos e costuma ter bócio palpável; C, o carcinoma tímico é raro e incide em idade mais avançada; D, a trombose do tronco braquiocefálico causa edema de um membro superior e da hemiface, sem massa mediastinal; E, o tumor de Pancoast é apical, em tabagistas, com dor no ombro e síndrome de Horner.\nDica: mediastino anterior = os '4 Ts': Timoma, Teratoma (germinativos), Tireoide e 'Terrível' linfoma."),
    "q81864": ("E", "Para responder: o transtorno alimentar restritivo/evitativo (TARE) é a restrição alimentar por características sensoriais (textura, cheiro), medo de consequências aversivas (engasgo, vômito, sintomas digestivos) ou falta de interesse, com perda de peso ou prejuízo, sem distorção da imagem corporal nem medo de engordar. Pode ser desencadeado por estressores.\nCerta (E): transtorno alimentar restritivo/evitativo. O paciente evita alimentos por sintomas digestivos e textura, perdeu peso, não quer emagrecer e teve um estressor (divórcio); é a resposta do gabarito definitivo da FGV.\nErradas: A, a anorexia exige medo de ganhar peso ou distorção da imagem corporal; B, o próprio enunciado diz que não há critérios de depressão maior; C, a bulimia tem compulsão e comportamentos compensatórios, e soluço não é compensatório; D, a compulsão alimentar cursa com ingestão excessiva e ganho de peso.\nDica: TARE = come pouco por medo da comida ou da textura, não por medo de engordar."),
    "q83512": ("B", "Para responder: na espondiloartrite axial ativa apesar de AINE em dose plena, usam-se anti-TNF ou inibidores de IL-17. Em quem tem doença inflamatória intestinal, prefere-se anticorpo monoclonal anti-TNF.\nCerta (B): secucinumabe e ixequizumabe (anti-IL-17A) são eficazes na espondiloartrite axial ativa, inclusive em quem falhou ao anti-TNF; é a resposta do gabarito definitivo da FGV.\nErradas: A, o infliximabe é indicado e até preferido quando há doença inflamatória intestinal; C, o abatacepte não tem eficácia na espondilite anquilosante; D, o rituximabe não é primeira escolha; E, o tocilizumabe não mostrou eficácia na espondilite anquilosante.\nDica: DII associada: anti-TNF monoclonal; anti-IL-17 pode piorar a doença intestinal."),
}

total = 0
for arq in sorted(glob.glob(os.path.join(RAIZ, "data", "questoes", "*.json"))):
    if arq.endswith("indice.json"): continue
    dados = json.load(open(arq, encoding="utf-8")); mudou = False
    for q in dados:
        if q["id"] in GAB:
            g, c = GAB[q["id"]]
            if q["gabarito"] != g or q.get("comentario") != c:
                q["gabarito"], q["comentario"] = g, c; mudou = True; total += 1; print("gabarito", q["id"], g)
        elif q.get("instituicao") == "ENARE" and str(q.get("ano")) == "2026" and "R+" in (q.get("prova") or ""):
            t = tipo(q)
            if t and not q.get("anulada"):
                q["anulada"] = True
                c = q.get("comentario") or ""
                i = c.rfind("\nDica:")
                q["comentario"] = (c[:i] + "\n" + ANULAR[t] + c[i:]) if i >= 0 else (c + "\n" + ANULAR[t])
                mudou = True; total += 1; print("anulada", q["id"], q["prova"], q["numero"], t)
    if mudou: salvar_json(arq, dados)
print("alteradas:", total)
