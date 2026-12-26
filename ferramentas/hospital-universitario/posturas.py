"""Postura do paciente de cada tema clínico (queixas.py), para não ficarem todos sentados do mesmo jeito.

Códigos (os ângulos de cada pose estão em posturas_angulos.json, calculados por poses_ik.py a partir
de poses_alvos.json: posição da mão de cada lado em metros, no espaço do boneco em pé):

  sentado  colo (mãos no colo), peito (mão no peito), barriga (mãos na barriga, curvado), cabeca (mão na
           testa), rosto (mão no rosto, olho, nariz ou ouvido), costas (mão na lombar), joelho (mão no
           joelho ou na perna), tripe (inclinado para a frente, mãos nos joelhos: falta de ar),
           aflito (curvado, mãos juntas entre os joelhos), segura (uma mão segurando o outro braço),
           rot (consulta de rotina: celular, livro, tablet ou mãos no colo, sorteado pelo tema)
  em pé    p_aflito (mão na boca, nervoso), p_costas (mão na lombar), p_barriga (mãos na barriga),
           p_celular (em pé mexendo no celular)
  deitado  maca (o próprio paciente na maca, com soro), maca_acomp (paciente na maca e quem fala em pé
           ao lado: "Meu pai...", "Ele..."), maca_cri (criança na maca e o acompanhante em pé),
           maca_sent (sentado na beira da maca, inclinado para a frente),
           berco (recém-nascido grave no berço aquecido e o acompanhante em pé)

Tema ausente: colo. Nos temas com bebê no colo (campo "pk" = "bb") quem fala usa "segura".
"""

POSTURAS = {
    "maca": [
        "bradiarritmias",         "micoses-invasivas",         "disturbios-acido-basicos",         "diverticulite",         "abdome-agudo",         "sindrome-febril-ictero-hemorragica",         "neutropenia-febril",         "angina-instavel-iamssst",         "emergencias-toxicologicas-anafilaxia", "crise-convulsiva-epilepsia", "cetoacidose-diabetica", "hda",
        "hemorragia-digestiva-baixa", "pancreatite-aguda", "iam", "choque-cardiogenico-classificacao", "tep",
        "avc-isquemico", "avc-hemorragico", "disseccao-aorta", "trauma-choque", "trauma-toracico",
        "trauma-abdominal", "tce-avaliacao-neurologica", "trauma-vascular-musculoesqueletico",
        "trauma-populacoes-especiais", "queimaduras", "resposta-endocrino-metabolica-trauma",
        "disturbios-hidroeletroliticos", "farmacodermias", "meningite", "terapia-substituicao-renal",
        "hiperglicemia-hospitalar", "sindrome-hepatorrenal-hepatopulmonar", "pre-eclampsia",
        "hemorragia-2a-metade-gestacao", "tpp-rpm", "bacia-obstetrica-pelvimetria", "parto-vaginal-operatorio",
        "hemorragia-pos-parto", "abdome-agudo-ginecologico", "transtornos-uso-substancias",
        "osteoporose-doenca-paget", "abdome-agudo-perfurativo", "abdome-agudo-hemorragico", "colecistite-colangite",
        "obstrucao-intestinal", "isquemia-mesenterica-abdome-vascular", "pre-pos-operatorio",
        "complicacoes-trauma-ortopedico", "trauma-raquimedular-politrauma-ortopedico", "guillain-barre",
        "hemoterapia-hemocomponentes", "torcao-testicular-escroto-agudo", "esquistossomose", "cirrose-complicacoes",
        "vasculites", "anatomia-fisiologia-semiologia-neurologica",
    ],
    "maca_acomp": [
        "lra",         "coma-alteracoes-consciencia", "parada-cardiorrespiratoria-rcp", "politrauma-abcde", "disturbios-sodio",
        "sepse", "sdra",
    ],
    # sentado na beira da maca, inclinado para a frente (alívio clássico da dor da pericardite)
    "maca_sent": ["pericardite-tamponamento"],
    "maca_cri": ["pneumonia-pediatrica", "emergencias-pediatricas-geral", "choque-pediatria"],
    "berco": [
        "reanimacao-neonatal", "prematuridade-rn-baixo-peso", "sepse-neonatal",
        "disturbios-respiratorios-periodo-neonatal", "disturbios-metabolicos-neonatais",
    ],
    "p_aflito": [
        "transtorno-bipolar", "transtornos-ansiosos", "esquizofrenia-psicoses", "psicopatologia-semiologia-psiquiatrica",
        "transtornos-personalidade", "tireoidopatias",
    ],
    "p_costas": ["nefrolitiase", "lombalgia-hernia-disco"],
    "p_barriga": ["assistencia-parto-partograma", "restricao-crescimento-fetal-obito-fetal"],
    "p_celular": [
        "has", "polipos-colonicos-rastreamento", "glaucoma-cronico-angulo-aberto", "doenca-hemorroidaria",
        "afeccoes-anorretais-benignas",
    ],
    "peito": [
        "pac", "taquiarritmias", "fa", "valvopatias", "derrame-pleural",
        "pneumotorax-espontaneo", "doenca-refluxo-gastroesofagico", "puerperio-patologico",
        "nodulo-mama-ca-mama",
    ],
    "tripe": [
        "asma-exacerbada", "dpoc-exacerbado", "ic",
        "doenca-chagas", "doencas-pulmonares-intersticiais",
    ],
    "barriga": [ "abdome-agudo-classificacao", "hernias-parede-abdominal",
        "doenca-ulcerosa-peptica", "gastrite-dispepsia-funcional", "doenca-inflamatoria-intestinal",
        "sindrome-intestino-irritavel", "sindromes-disabsortivas", "colelitiase-coledocolitiase",
        "hepatites-virais", "leishmaniose", "tumores-hepaticos",
        "anatomia-fisiologia-pancreas-neoplasias", "cancer-gastrico", "cancer-ovario", "endometriose",
        "miomatose-uterina", "dor-pelvica-cronica-dismenorreia", "dip", "hemorragia-1a-metade",
        "modificacoes-fisiologicas-gestacao", "gestacao-multipla", "cardiotocografia-bem-estar-fetal",
        "inducao-parto-pos-datismo", "infeccoes-ciclo-gravidico-puerperal",
    ],
    "cabeca": [
        "sincope", "emergencia-hipertensiva", "cefaleias-primarias", "sindromes-respiratorias-virais",
        "neoplasias-endocrinas-multiplas", "reumatologia-miscelanea-pmr-acg", "vertigem-vppb-meniere",
    ],
    "rosto": [
        "trauma-face-cervical", "dengue", "olho-vermelho-diagnostico-diferencial", "trauma-ocular",
        "neuroftalmologia-basica", "rinossinusite-faringite", "urgencias-orl-epistaxe-corpo-estranho",
        "perda-auditiva", "miastenia-gravis", "cirurgia-cabeca-pescoco-neoplasias-traqueostomia",
        "medicina-legal-fundamentos",
    ],
    "costas": [
        "doencas-coluna-vertebral",         "itu-pielonefrite", "manejo-dor-aguda-cronica", "espondiloartrites", "mieloma-multiplo-gamopatias",
    ],
    "joelho": [
        "acidentes-animais-peconhentos", "tvp", "leptospirose", "artrite-septica-osteomielite",
        "lesoes-ligamentares-joelho", "osteoartrite", "gota", "artrite-septica-artropatias-infecciosas",
        "doenca-arterial-obstrutiva-periferica", "insuficiencia-venosa-cronica",
        "piodermites-infeccoes-bacterianas-pele",
    ],
    "segura": [
        "fraturas-luxacoes-comuns", "doencas-ombro-cotovelo", "doencas-mao-sindromes-compressivas",
        "saude-trabalhador-doencas-ocupacionais", "artrite-reumatoide", "colagenoses-esclerodermia-miopatias",
        "arboviroses-zika-chikungunya-febre-amarela", "hanseniase",
    ],
    "aflito": [
        "depressao-maior", "saude-mental-ab", "emergencias-psiquiatricas", "toc", "transtornos-somatoformes",
        "transtornos-alimentares", "violencia-sexual-assistencia", "abortamento-repeticao", "infertilidade-conjugal",
        "fibromialgia", "oncologia-principios-basicos", "hiv-aids", "neoplasias-pulmonares", "malaria", "tuberculose", "demencias",
    ],
    "rot": [
        "diabetes-classificacao-diagnostico", "dislipidemias", "rastreio-cancer", "sindrome-metabolica",
        "obesidade", "dm2", "pre-natal-baixo-alto-risco", "ultrassom-obstetrico", "diabetes-gestacional",
        "infeccoes-congenitas-gestacao-torch", "aloimunizacao-doenca-hemolitica-perinatal", "planejamento-familiar",
        "sop", "amenorreias", "introducao-hepatologia", "semiologia-cardiaca", "histologia-fisiologia-pele-lesoes-elementares",
        "cirurgia-toracica-geral", "via-aerea-dificil", "perioperatorio-controle-glicemico",
        "cirurgia-bariatrica-metabolica", "incongruencia-genero", "anatomia-semiologia-ocular",
        "catarata-erros-refrativos", "dermatoses-inflamatorias", "infeccoes-cutaneas", "cancer-pele-oncologia-cutanea",
        "hiperplasia-prostatica-benigna", "cirurgia-plastica-geral", "doenca-arterial-coronariana-cronica",
        "cirurgia-cabeca-pescoco-laringologia-apneia-sono", "cirurgia-cabeca-pescoco-tireoide",
        "hipofise-hiperprolactinemia", "disturbios-sono",
    ],
}

# criança sentada ao lado de quem fala (pk = "cri"): pose dela; ausente = colo
POSTURA_CRIANCA = {"obesidade-infantil": "celular", "tdah-tea": "tablet"}

# na maca com oxigênio no nariz (os mais graves)
OXIGENIO = {
    "iam", "choque-cardiogenico-classificacao", "tep", "trauma-toracico", "sepse", "sdra", "trauma-choque",
    "emergencias-toxicologicas-anafilaxia", "politrauma-abcde", "choque-pediatria", "sindrome-hepatorrenal-hepatopulmonar",
}

# maca deslocada para o lado (m, no eixo do móvel do tema) onde ela encostaria num móvel vizinho
DESLOCA = {"coma-alteracoes-consciencia": .85}

POSTURA = {t: c for c, ts in POSTURAS.items() for t in ts}
