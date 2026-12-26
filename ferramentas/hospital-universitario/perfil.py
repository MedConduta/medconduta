"""Sexo e faixa etária de quem fala em cada tema com paciente (queixas.py).

Códigos: f = mulher, m = homem, g = gestante, v = idoso, j = jovem (adolescente ou adulto jovem).
Tema ausente ou vazio: livre (sorteado). Nos temas em que quem fala é mãe ou pai de uma criança ou
de um bebê, o acompanhante é sorteado e a criança aparece ao lado (ver montar.py, campo "pk").
O verificador (verifica_perfil.py) confere cada código contra o setor e as palavras da fala.
"""

PERFIL = {
    "emergencias-toxicologicas-anafilaxia": "m", "acidentes-animais-peconhentos": "m", "cefaleias-primarias": "f",
    "crise-convulsiva-epilepsia": "m", "dpoc-exacerbado": "v", "itu-pielonefrite": "f",
    "iam": "m", "angina-instavel-iamssst": "m", "bradiarritmias": "mv", "choque-cardiogenico-classificacao": "m",
    "avc-isquemico": "v", "disseccao-aorta": "m", "trauma-choque": "m", "trauma-populacoes-especiais": "fg",
    "resposta-endocrino-metabolica-trauma": "m", "disturbios-acido-basicos": "m", "disturbios-calcio-paratireoide": "m",
    "rastreio-cancer": "f", "saude-mental-ab": "m",
    # ginecologia
    "sua": "f", "sop": "fj", "vulvovaginites": "f", "amenorreias": "fj", "endometriose": "f", "miomatose-uterina": "f",
    "polipos-uterinos": "f", "dor-pelvica-cronica-dismenorreia": "fj", "abdome-agudo-ginecologico": "f",
    "sindrome-pre-menstrual": "f", "doencas-vulva": "f", "uroginecologia-incontinencia-prolapso": "f",
    # pré-natal e planejamento
    "pre-natal-baixo-alto-risco": "f", "modificacoes-fisiologicas-gestacao": "fg", "ultrassom-obstetrico": "fg",
    "diabetes-gestacional": "fg", "infeccoes-congenitas-gestacao-torch": "fg", "aloimunizacao-doenca-hemolitica-perinatal": "f",
    "planejamento-familiar": "fj", "climaterio": "f", "infertilidade-conjugal": "f",
    # alto risco obstétrico
    "cancer-gastrico": "m",
    "pre-eclampsia": "fg", "hemorragia-1a-metade": "f", "hemorragia-2a-metade-gestacao": "fg", "tpp-rpm": "fg",
    "gestacao-multipla": "fg", "restricao-crescimento-fetal-obito-fetal": "fg", "cardiotocografia-bem-estar-fetal": "fg",
    "abortamento-repeticao": "f", "infeccoes-ciclo-gravidico-puerperal": "fg",
    # centro obstétrico
    "assistencia-parto-partograma": "fg", "bacia-obstetrica-pelvimetria": "fg", "parto-vaginal-operatorio": "fg",
    "inducao-parto-pos-datismo": "fg", "hemorragia-pos-parto": "f", "puerperio-patologico": "f",
    # infecções
    "malaria": "m", "ists-sifilis": "m", "ists-gonorreia-clamidia-outras": "m", "cervicites": "f", "dip": "f",
    # saúde mental
    "depressao-maior": "f", "transtorno-bipolar": "m", "transtornos-uso-substancias": "m", "transtornos-alimentares": "fj",
    "transtornos-personalidade": "f",
    # UTI e clínica
    "lra": "f", "hiperglicemia-hospitalar": "m", "ic": "m", "fa": "v", "valvopatias": "v", "cardiomiopatias": "j",
    # idoso
    "saude-idoso-pnspi": "mv", "doenca-parkinson": "v", "osteoporose-doenca-paget": "fv", "oncologia-principios-basicos": "m",
    # gastro e cirurgia
    "gastrite-dispepsia-funcional": "m", "cirrose-complicacoes": "m", "hepatopatia-cronica-outras-causas": "j",
    "sindrome-ictericia-colestase": "m", "abdome-agudo-hemorragico": "f", "colecistite-colangite": "m",
    "colelitiase-coledocolitiase": "f", "diverticulite": "v", "hernias-parede-abdominal": "m",
    "isquemia-mesenterica-abdome-vascular": "v", "nutricao-cirurgia-eras": "m", "cicatrizacao-feridas": "m",
    # ortopedia e outros
    "lesoes-ligamentares-joelho": "m", "doencas-coluna-vertebral": "v", "doencas-mao-sindromes-compressivas": "f",
    "medicina-legal-fundamentos": "m", "violencia-sexual-assistencia": "f",
    # faculdade: endócrino, pneumo, nefro, neuro, hemato, reumato, gastro, derma, neonatal, cirurgia, oftalmo, ORL, uro, mama, onco
    "tireoidopatias": "f", "hipofise-hiperprolactinemia": "f", "pneumotorax-espontaneo": "mj", "neoplasias-pulmonares": "v",
    "drc": "m", "doenca-vascular-renal": "j", "doencas-desmielinizantes": "fj", "disturbios-sono": "m",
    "abordagem-anemias": "f", "anemias-carenciais": "f", "mieloma-multiplo-gamopatias": "mv", "les": "fj",
    "artrite-reumatoide": "f", "espondiloartrites": "mj", "osteoartrite": "v", "fibromialgia": "f", "gota": "m",
    "colagenoses-esclerodermia-miopatias": "f", "reumatologia-miscelanea-pmr-acg": "v",
    "artrite-septica-artropatias-infecciosas": "j", "cancer-esofago": "m", "anatomia-fisiologia-pancreas-neoplasias": "m",
    "disturbios-metabolicos-neonatais": "f", "cancer-colorretal": "v", "doenca-arterial-obstrutiva-periferica": "m",
    "insuficiencia-venosa-cronica": "f", "catarata-erros-refrativos": "v", "perda-auditiva": "m",
    "cirurgia-cabeca-pescoco-laringologia-apneia-sono": "m", "cirurgia-cabeca-pescoco-tireoide": "f",
    "cirurgia-cabeca-pescoco-neoplasias-traqueostomia": "m", "torcao-testicular-escroto-agudo": "mj",
    "hiperplasia-prostatica-benigna": "mv", "tumores-urologicos": "m", "nodulo-mama-ca-mama": "f",
    "cancer-colo-utero-hpv": "f", "cancer-endometrio": "fv", "cancer-ovario": "f",
}
