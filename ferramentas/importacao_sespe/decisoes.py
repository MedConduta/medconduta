# Decisões da revisão manual das questões SES-PE que faltavam no banco (provas oficiais).
# chave "edicao|numero": tema, comentario, e opcionalmente enunciado/alternativas corrigidos ou contexto.

EXCLUIR = {
    "2010|30": "duas alternativas defensáveis (A e D)",
    "2013|83": "desatualizada: Pacto pela Saúde e os seis blocos de financiamento",
    "2013|85": "desatualizada: NASF substituído pelas eMulti",
    "2013|86": "gabarito discutível (SIH cobre a maior parte das internações do SUS)",
    "2013|90": "gabarito discutível: pela incidência, a área C é a mais atingida, não a E",
    "2013|93": "gabarito incoerente: a sentença 3 é a correta, não a incorreta",
    "2015|96": "gabarito discutível e alternativas embaralhadas no PDF",
    "2021|3": "já está no banco (q77940)",
    "2020.2|84": "já está no banco reescrita como questão independente (q28680)",
}

ROSA = ("Texto para as questões 94 a 96: D. Rosa, 64 anos, diabética e com descontrole pressórico, veio para a consulta de rotina na USF. "
        "Relata ao médico que é acompanhada pelo endocrinologista e pelo cardiologista da Policlínica, mas que não sabe como anda sua glicose, "
        "pois apareceu uma ferida na sua perna que não quer cicatrizar. O médico fez o exame minucioso do pé e do ferimento, solicitou exames de rotina, "
        "prescreveu medicações para D. Rosa, encaminhou-a ao cirurgião vascular e marcou seu retorno. Após a consulta, o médico conversou com a ACS sobre "
        "a importância de acompanhar o agendamento e a realização dos exames e da consulta de D. Rosa, bem como realizar visitas domiciliares. Solicitou ao "
        "enfermeiro que orientasse sobre os cuidados com os pés e o ferimento da perna de D. Rosa. Registrou o caso para seu acompanhamento pessoal, incluindo "
        "os nomes dos colegas para que pudesse entrar em contato e conversar sobre as condutas a serem indicadas.")

TABELA_2013 = ("Tabela 1. Distribuição da população, de casos novos e de óbitos de uma doença registrada, por área sanitária, em município de pequeno porte, no ano de 2011.\n"
               "Área A: população 2.000; 16 casos novos; 4 óbitos\n"
               "Área B: população 6.400; 32 casos novos; 4 óbitos\n"
               "Área C: população 4.800; 48 casos novos; 6 óbitos\n"
               "Área D: população 2.800; 20 casos novos; 6 óbitos\n"
               "Área E: população 8.000; 64 casos novos; 16 óbitos\n"
               "Total: população 24.000; 180 casos novos; 36 óbitos")

RETO_2025 = "Caso da questão 35: mulher, 67 anos, hipertensa e diabética, com neoplasia de reto alto na colonoscopia e metástases hepáticas na tomografia de estadiamento."

D = {
"2010|12": dict(tema="hepatites-virais", comentario=
"Certa (B): os vírus B e C são os que cronificam; o D também cronifica, mas só junto com o B.\n"
"Erradas: A, C, D e E, todas incluem o vírus A (ou o E), de transmissão fecal-oral, que não cronifica no imunocompetente.\n"
"Dica: Cronificam B, C e D; A e E não (exceto o E em imunossuprimidos)."),

"2010|75": dict(tema="artrite-idiopatica-juvenil", enunciado=
"No diagnóstico diferencial das patologias pediátricas que cursam com artrite, alguns dados podem ser esclarecedores. Associe a primeira coluna com a segunda e marque a sequência correta.\n"
"1. Exantema discoide + poliartrite + uveíte + FAN positivo\n"
"2. Exantema macular + poliartrite + leucocitose + FAN positivo ou negativo\n"
"3. Eritema marginado + poliartrite migratória + FAN negativo\n"
"4. Eritema migratório + monoartrite + ceratite + FAN negativo\n"
"5. Ausência de exantema + pauciartrite + FAN negativo\n"
"( ) Febre reumática\n( ) Artrite reumatoide juvenil\n( ) Leucemia\n( ) Lúpus eritematoso sistêmico\n( ) Doença de Lyme", comentario=
"Certa (C): febre reumática = eritema marginado e poliartrite migratória (3); AIJ sistêmica = exantema macular com leucocitose (2); leucemia = pauciartrite sem exantema (5); LES = lesão discoide e FAN positivo (1); Lyme = eritema migratório (4).\n"
"Erradas: A, B, D e E, trocam pelo menos uma associação, sobretudo leucemia e Lyme.\n"
"Dica: Dor óssea desproporcional, citopenias e artrite pauciarticular sem exantema: pensar em leucemia antes de AIJ."),

"2011|60": dict(tema="cancer-colo-utero-hpv", comentario=
"Certa (C): lesão macroscópica visível no colo deve ser biopsiada direto, com pinça saca-bocado, para confirmar o diagnóstico.\n"
"Erradas: A, adia o diagnóstico de provável câncer; B, citologia e colposcopia são para colo sem lesão visível; D, conização não é a conduta inicial de lesão vegetante; E, histerectomia radical exige diagnóstico e estadiamento antes.\n"
"Dica: Lesão visível no colo: biópsia direta; citologia é exame de rastreio, não de diagnóstico."),

"2011|61": dict(tema="cuidados-neonatais-essenciais", comentario=
"Certa (C): a bossa serossanguínea é edema do couro cabeludo que cruza as suturas e regride sozinha em poucos dias; basta observar.\n"
"Erradas: A, não se drena (risco de infecção); B, a bossa não exige fototerapia; D e E, manitol e dexametasona não têm indicação.\n"
"Dica: Bossa cruza suturas e some em dias; cefalo-hematoma respeita as suturas e demora semanas."),

"2012|14": dict(tema="doenca-inflamatoria-intestinal", comentario=
"Certa (C): a sacroileíte e a espondilite anquilosante evoluem de forma independente da atividade da colite.\n"
"Erradas: A, B, D e E, artrite periférica, eritema nodoso, úlceras orais e tromboembolismo acompanham a atividade inflamatória intestinal.\n"
"Dica: Independem da atividade: sacroileíte/espondilite, colangite esclerosante e uveíte (em parte)."),

"2012|15": dict(tema="cefaleias-primarias", comentario=
"Certa (E): o etinilestradiol não previne enxaqueca e aumenta o risco de AVC, sobretudo na enxaqueca com aura.\n"
"Erradas: A, B, C e D, betabloqueador e antidepressivos são usados na profilaxia (a sertralina com evidência menor).\n"
"Dica: Enxaqueca com aura contraindica contraceptivo com estrogênio."),

"2012|29": dict(tema="farmacologia-anestesicos-locais-gerais", comentario=
"Certa (B): é a incorreta. A adrenalina causa vasoconstrição, reduz a absorção e, portanto, diminui a toxicidade sistêmica, além de prolongar o efeito.\n"
"Erradas: A, bloqueiam os canais de sódio; C, a bupivacaína é mais potente, dura mais e começa mais devagar; D, a bupivacaína é mais cardiotóxica; E, o pH ácido reduz a forma não ionizada.\n"
"Dica: Intoxicação por anestésico local: tratar com emulsão lipídica a 20%."),

"2012|92": dict(tema="indicadores-saude", comentario=
"Certa (D): estão corretas 1, 2, 3 e 5. A sentença 4 está errada porque esse cálculo é o da letalidade, não do coeficiente de morbidade.\n"
"Erradas: A, B, C e E, ou excluem sentenças corretas ou incluem a 4.\n"
"Dica: Letalidade = óbitos pela doença / doentes; mortalidade = óbitos / população."),

"2012|93": dict(tema="estudos-epidemiologicos", enunciado=
"Quadro-padrão para análise de dados dicotômicos em Epidemiologia (fator x doença ou agravo):\n"
"Expostos: acometidos a; não acometidos b; total a+b\n"
"Não expostos: acometidos c; não acometidos d; total c+d\n"
"Total: a+c; b+d; a+b+c+d\n"
"Abaixo estão listadas cinco sentenças referentes às possibilidades de análise com as representações do quadro:\n"
"1. Para estudos de coorte, uma das medidas de associação seria calculada pela seguinte fórmula: (a/a+b) dividido por (c/c+d).\n"
"2. Nos estudos de correlação ecológica, não são possíveis as mensurações a, b, c e d.\n"
"3. A razão entre a/c dividida pela razão de b/d forneceria a odds ratio, no caso de um estudo tipo caso-controle.\n"
"4. A multiplicado por d dividido por b multiplicado por c seria uma maneira de se calcular a medida de associação nos estudos tipo caso-controle.\n"
"5. Em um estudo de coorte, a taxa de incidência da doença ou agravo na população de estudo, considerando o intervalo de tempo de observação, seria obtida mediante o resultado da soma de a+c, dividido pelo resultado da soma de a+b+c+d e pelo intervalo de tempo de observação.\n"
"Assinale a alternativa CORRETA.", comentario=
"Certa (E): todas estão corretas: risco relativo na coorte (1), ecológico usa dados agregados (2), odds ratio = (a/c)/(b/d) = ad/bc (3 e 4) e incidência = casos novos / população / tempo (5).\n"
"Erradas: A, B, C e D, apontam como incorreta alguma sentença verdadeira.\n"
"Dica: Coorte mede risco relativo; caso-controle mede odds ratio (ad/bc)."),

"2012|96": dict(tema="testes-diagnosticos-acuracia", comentario=
"Certa (A): com 70 casas com larvas, 56 relatadas: sensibilidade 56/70 = 80% e 56 verdadeiros positivos; dos 40 que negaram, 26 sem larva: VPN 26/40 = 65%.\n"
"Erradas: B, C, D e E, a especificidade é 26/30 = 87%, não 80%, então o item 2 é falso e os itens 1, 3 e 4 são verdadeiros.\n"
"Dica: Monte a tabela 2x2 com o padrão-ouro (larva encontrada) nas colunas antes de calcular."),

"2013|12": dict(tema="tep", comentario=
"Certa (B): é a incorreta. O D-dímero é sensível, com alto valor preditivo negativo, mas pouco específico.\n"
"Erradas: A, troponina elevada indica pior prognóstico; C, HBPM ou fondaparinux tratam o TEP estável; D, a alta suspeita justifica anticoagular antes da confirmação; E, taquipneia e taquicardia são os achados mais comuns.\n"
"Dica: D-dímero normal afasta TEP só em probabilidade baixa ou intermediária."),

"2013|46": dict(tema="cancer-colo-utero-hpv", comentario=
"Certa (A): a colposcopia é insatisfatória (hoje, zona de transformação tipo 3) quando a junção escamocolunar não é vista por inteiro.\n"
"Erradas: B, pode e deve ser feita na gestação; C, o ácido acético usado é de 3% a 5%; D, não substitui a citologia no rastreio; E, vasos atípicos sugerem lesão de alto grau ou invasão.\n"
"Dica: Na gestação a colposcopia é segura; a biópsia só se houver suspeita de invasão."),

"2013|70": dict(tema="cuidados-neonatais-essenciais", enunciado=
"O tocotraumatismo é caracterizado por uma deficiência da função ou estrutura corporal do recém-nascido causada por eventos adversos que ocorrem ao nascimento, evitáveis ou não. Relacione a coluna I com os respectivos tocotraumatismos listados na coluna II.\n"
"Coluna I:\n1- Crepitação palpada no tórax superior\n2- Edema em couro cabeludo, não respeita suturas\n3- Segunda fratura óssea mais frequente\n4- Paralisia braquial superior\n5- Pega do fórceps\n"
"Coluna II:\nA. Erb-Duchenne\nB. Fratura de úmero\nC. Fratura de clavícula\nD. Baudelocque\nE. Bossa serossanguínea\n"
"Assinale a alternativa que contém a sequência CORRETA.", comentario=
"Certa (B): crepitação no tórax superior = fratura de clavícula; edema que cruza suturas = bossa; segunda fratura mais comum = úmero; paralisia braquial superior (C5-C6) = Erb-Duchenne; pega do fórceps = Baudelocque.\n"
"Erradas: A, C, D e E, trocam clavícula e úmero ou a bossa com a lesão do fórceps.\n"
"Dica: A clavícula é a fratura mais comum do parto; Erb-Duchenne dá a postura de \"gorjeta de garçom\"."),

"2013|71": dict(tema="abdome-agudo", comentario=
"Certa (B): na suspeita de apendicite aguda: jejum, hidratação venosa, analgesia (que não mascara o diagnóstico) e antibiótico venoso antes da cirurgia.\n"
"Erradas: A, não se deve negar analgesia; C e D, dieta, hidratação e antibiótico orais não cabem em abdome cirúrgico; E, plano B e evitar analgésico são inadequados.\n"
"Dica: Analgesia não atrapalha o diagnóstico de abdome agudo e deve ser feita."),

"2013|78": dict(tema="diarreia-infantil", comentario=
"Certa (C): a criança está hidratada (bom estado, prega que volta rápido, sem olhos encovados), então é plano A em casa com orientação dos sinais de alerta.\n"
"Erradas: A, não há indicação de internar; B e E, plano B é para desidratação; D, gastróclise é para quem falha na reidratação oral.\n"
"Dica: Plano A = sem desidratação; plano B = desidratado; plano C = desidratação grave.\n"
"Atenção: pelo manual do Ministério da Saúde, diarreia com sangue (disenteria) recebe antibiótico oral (ciprofloxacino) mesmo no plano A; a banca não incluiu essa opção."),

"2013|81": dict(tema="marcos-legais-sus", comentario=
"Certa (E): os itens 2 e 3 estão corretos; na verdade os cinco itens reproduzem competências do SUS no art. 200 da Constituição.\n"
"Erradas: A, B, C e D, afirmam que algum item está incorreto ou que só um está correto.\n"
"Dica: O art. 200 da CF lista as competências do SUS, incluindo vigilância, saúde do trabalhador, saneamento e formação de recursos humanos."),

"2013|88": dict(tema="vigilancia-epidemiologica", comentario=
"Certa (A): todas estão corretas: a definição de caso não inclui a exposição em estudo, usa critérios clínicos, laboratoriais e epidemiológicos, começa sensível e é analisada por tempo, lugar e pessoa.\n"
"Erradas: B, C, D e E, consideram incorreta alguma sentença verdadeira.\n"
"Dica: Incluir a exposição suspeita na definição de caso cria viés na análise do surto."),

"2013|89": dict(tema="indicadores-saude", contexto=TABELA_2013, comentario=
"Certa (E): 3, 4 e 5 estão corretas: média 180/5 = 36 e mediana 32; incidência na área C 48/4.800 = 10/1.000; mortalidade na área E 16/8.000 = 2/1.000.\n"
"Erradas: A, B, C e D, a sentença 1 é falsa (são casos novos, logo incidência, não prevalência) e a 2 também (letalidade em A = 4/16 = 25%).\n"
"Dica: Casos novos medem incidência; letalidade usa os doentes no denominador."),

"2013|95": dict(tema="estudos-epidemiologicos", contexto=
"Estudo da questão 94: foram convidadas 400 pessoas, com risco de desenvolver determinada doença, para participar de um estudo epidemiológico. Dentre elas, 50 tiveram o diagnóstico da doença no processo de recrutamento para o estudo. Após quatro anos de observação, outras 7 pessoas desenvolveram a doença.",
 enunciado="O estudo referido pode ser classificado como", comentario=
"Certa (A): pessoas sem a doença acompanhadas no tempo para ver quem adoece: coorte, observacional, longitudinal e prospectiva.\n"
"Erradas: B, o seguimento é para frente; C, não houve intervenção; D, não é descrição de casos; E, seccional mede em um só momento.\n"
"Dica: Os 50 já doentes no recrutamento saem da coorte; só os 7 casos novos entram na incidência."),

"2013|99": dict(tema="etica-medica-bioetica", comentario=
"Certa (B): Maria é população vulnerável (baixa escolaridade, internada, convidada por quem a assiste) e não deu consentimento livre e esclarecido.\n"
"Erradas: A e E, igualdade não é um dos quatro princípios clássicos; C e D, não é a única sentença correta, já que a autonomia também foi violada.\n"
"Dica: Princípios da bioética: autonomia, beneficência, não maleficência e justiça."),

"2015|93": dict(tema="politica-saude", comentario=
"Certa (B): o modelo médico-assistencial privatista é centrado na doença e no hospital, valoriza procedimentos especializados e não dá conta das necessidades de saúde da população.\n"
"Erradas: A, planejamento epidemiológico é do modelo sanitarista e da vigilância; C, inverte sujeito e objeto; D, é ambulatorial e barato, o oposto; E, não prioriza a prevenção.\n"
"Dica: Paim opõe o modelo privatista e o sanitarista à proposta da vigilância da saúde."),

"2015|94": dict(tema="aps-esf", contexto=ROSA, comentario=
"Certa (C): articular a equipe (ACS, enfermeiro, colegas especialistas) e registrar o caso para acompanhá-lo é coordenação do cuidado.\n"
"Erradas: A, integralidade é oferecer todos os serviços necessários; B, continuidade é o vínculo ao longo do tempo; D e E, não são atributos da APS de Starfield.\n"
"Dica: Atributos essenciais da APS: acesso de primeiro contato, longitudinalidade, integralidade e coordenação."),

"2015|95": dict(tema="imunizacoes", contexto=ROSA, comentario=
"Certa (B): adulto sem vacina há mais de 10 anos: dT e hepatite B; a gripe é feita na campanha anual para quem tem 60 anos ou mais e doença crônica.\n"
"Erradas: A, a pneumocócica 10-valente é do calendário infantil; C, DPT é pediátrica; D, tetraviral não se aplica e dTpa é para gestantes e profissionais; E, febre amarela não é indicada aos 64 anos sem risco.\n"
"Dica: dT a cada 10 anos; reforço em 5 anos só em ferimento de alto risco."),

"2015|99": dict(tema="indicadores-saude", contexto=
"Dados da questão anterior: a obesidade é considerada hoje um dos maiores problemas de saúde pública. Estudo publicado na revista The Lancet (vol. 384, agosto de 2014) estima que, em 2010, o sobrepeso e a obesidade causaram 3,4 milhões de mortes e foram responsáveis pela redução de 3,9% na expectativa de vida. The Lancet traz em tabela os percentuais de pessoas acima do peso em 188 países, em 2013. Comentando esse artigo, a Revista Exame cita que o Brasil é o 5º lugar em número de pessoas acima do peso, atrás de EUA, China, Índia e Rússia.",
 enunciado="Ainda em relação a esses dados, é CORRETO afirmar que", comentario=
"Certa (D): obesidade é condição crônica medida por prevalência; estratificar por idade e sexo explica melhor a situação e orienta políticas.\n"
"Erradas: A, expectativa de vida é expressa em anos; B, letalidade usaria só os doentes no denominador; C, obesidade se compara por prevalência, não incidência; E, dado de um ano específico não significa casos novos.\n"
"Dica: Comparar países por números absolutos só reflete o tamanho da população; use taxas."),

"2017.2|45": dict(tema="hemorragia-1a-metade", comentario=
"Certa (E): abortamento infectado em curso (febre, bolsa rota com conteúdo purulento, colo dilatado): antibiótico, ocitócico para esvaziar e curetagem após a expulsão.\n"
"Erradas: A e B, não se mantém gravidez com infecção intrauterina; C, microcesárea não é a via de esvaziamento; D, aspiração após 12 semanas não é adequada.\n"
"Dica: Antibiótico de amplo espectro (clindamicina + gentamicina) e esvaziamento uterino resolvem o abortamento infectado."),

"2019.2|12": dict(tema="tep", comentario=
"Certa (B): é a incorreta. A angiotomografia tem alta sensibilidade e especificidade e é o exame de escolha.\n"
"Erradas: A, pâncreas, pulmão e TGI têm forte associação com trombose; C, D-dímero tem alto VPN; D, alta suspeita justifica anticoagular; E, o ecocardiograma sugere sobrecarga de VD mas não confirma.\n"
"Dica: Instável com suspeita de TEP e sem acesso à angio-TC: ecocardiograma à beira do leito."),

"2019.2|36": dict(tema="sepse", contexto=
"Caso da questão 35: homem, 44 anos, na terceira semana de tratamento de pancreatite aguda, com necrose pancreática infectada na tomografia de abdome.",
 enunciado="O paciente passou a ser conduzido na UTI. Em relação ao cálculo do SOFA (Sequential Organ Failure Assessment), qual das alternativas abaixo NÃO é usada nesse escore?", comentario=
"Certa (A): o SOFA usa plaquetas para a coagulação, não o INR.\n"
"Erradas: B, creatinina (renal); C, bilirrubina (fígado); D, PaO2/FiO2 (respiratório); E, Glasgow (neurológico).\n"
"Dica: SOFA = respiratório, coagulação, fígado, cardiovascular, neurológico e renal; aumento de 2 pontos define sepse."),

"2019.2|81": dict(tema="sistemas-informacao-saude", comentario=
"Certa (B): quatro estão corretas. No VIGITEL 2017 cerca de 10% dos adultos fumavam, mais homens, menos nos extremos de idade e mais entre os de baixa escolaridade.\n"
"Erradas: A, C, D e E, a sentença V é falsa, porque em todas as faixas etárias os homens fumam mais que as mulheres.\n"
"Dica: Tabagismo no Brasil caiu de cerca de 15% (2006) para cerca de 10% dos adultos nas capitais."),

"2020.2|66": dict(tema="seguranca-prevencao-acidentes-infancia", comentario=
"Certa (E): todas estão corretas: dos 5 aos 9 anos predominam as mortes no trânsito como pedestre, a criança ainda não julga o tráfego com segurança, o afogamento segue importante e as quedas lideram as internações.\n"
"Erradas: A, B, C e D, deixam de fora alguma afirmativa verdadeira.\n"
"Dica: Abaixo de 1 ano predomina a sufocação; de 1 a 4 anos, afogamento; depois, trânsito."),

"2020.2|67": dict(tema="anemias-carenciais", enunciado=
"A anemia por deficiência de ferro corresponde a cerca de 60% dos casos de anemia na população pediátrica, em todo o mundo. Visando diminuir os casos de anemia, ampliaram-se as recomendações de suplementação profilática de ferro pela SBP. Sobre essas indicações (condição clínica x intervenção preconizada), analise os itens abaixo:\n"
"1. RN a termo, peso AIG, em aleitamento materno exclusivo\n"
"2. RN a termo, peso AIG, uso restrito de fórmula artificial (até 500 ml/dia)\n"
"3. RN a termo com peso < 2.500 g\n"
"4. RN pré-termo com peso entre 1.500 e 2.500 g\n"
"A. Não necessita de suplementação.\n"
"B. 1 mg/kg de peso de ferro elementar/dia a partir do 3º mês até o 24º mês.\n"
"C. 2 mg/kg de peso de ferro elementar/dia a partir de 30 dias durante 1 ano.\n"
"D. 3 mg/kg de peso de ferro elementar/dia a partir de 30 dias durante 1 ano.\n"
"Assinale a alternativa que melhor correlaciona essas indicações.", comentario=
"Certa (C): pela SBP (2018), todo RN a termo AIG recebe 1 mg/kg/dia do 3º ao 24º mês, em aleitamento exclusivo ou não; termo com baixo peso e pré-termo de 1.500 a 2.500 g recebem 2 mg/kg/dia a partir de 30 dias por 1 ano.\n"
"Erradas: A, B e E, dizem que o termo em aleitamento exclusivo não precisa de ferro; D, dá 3 mg/kg ao pré-termo de 1.500 a 2.500 g, dose reservada a pesos menores.\n"
"Dica: Pré-termo de 1.000 a 1.500 g recebe 3 mg/kg/dia; abaixo de 1.000 g, 4 mg/kg/dia."),

"2020.2|84": dict(tema="estudos-epidemiologicos", contexto=
"Estudo da questão 83: dos 320 participantes de um estudo epidemiológico, 120 pertenciam ao grupo dos expostos ao fator de risco em investigação, dos quais 6 desenvolveram a doença durante o período de observação. Não se detectou o surgimento da doença em 309 participantes.",
 enunciado="Assinale a alternativa que apresenta o tipo de estudo epidemiológico descrito.", comentario=
"Certa (E): grupos definidos pela exposição e acompanhados até o surgimento da doença: coorte prospectiva.\n"
"Erradas: A e D, transversal e seccional medem exposição e doença num só momento; B, não parte de registros passados; C, ecológico usa dados agregados.\n"
"Dica: Na coorte calcula-se o risco relativo: aqui (6/120)/(5/200) = 2."),

"2020|17": dict(tema="complicacoes-trauma-ortopedico", contexto=
"Caso da questão 16: um paciente foi trazido para a emergência após ter sido vítima do desabamento do edifício onde morava. Ficou retido nos escombros por oito horas antes de ser resgatado. À admissão, foi diagnosticada uma fratura no fêmur direito e várias escoriações pelo corpo; a urina era muito escura, com sangue no sumário de urina e sedimentoscopia normal.",
 enunciado="O paciente evoluiu com melhora clínica após as medidas iniciais, mas 48 horas depois passou a apresentar dispneia e confusão mental. Ao ser reavaliado pelo plantonista da UTI, foram observadas hipoxemia e rash petequial em pescoço e face anterior do tórax. Qual o diagnóstico mais provável para o quadro atual?", comentario=
"Certa (A): fratura de osso longo seguida, em 24 a 72 horas, de hipoxemia, confusão e petéquias no tórax e pescoço é a tríade da embolia gordurosa.\n"
"Erradas: B, sepse não explica as petéquias típicas; C, hemorragia intracraniana não causa hipoxemia nem rash; D, não houve inalação; E, pneumotórax não dá petéquias nem confusão isolada.\n"
"Dica: Fixação precoce da fratura de fêmur reduz o risco de embolia gordurosa."),

"2020|77": dict(tema="rinossinusite-faringite", enunciado=
"De acordo com o IV Consenso Brasileiro de Rinites, assinale a alternativa que melhor correlaciona a classificação da rinite e seu respectivo tratamento.\n"
"1. Rinite intermitente leve\n2. Rinite intermitente moderada/grave\n3. Rinite persistente leve\n4. Rinite persistente moderada/grave\n"
"A. Anti-histamínico oral (AH1)\nB. Antileucotrieno\nC. Corticoide tópico nasal\nD. Corticoide oral\n"
"Assinale a alternativa que indica a associação CORRETA.", comentario=
"Certa (B): no escalonamento do consenso, a intermitente leve usa anti-histamínico oral; a intermitente moderada/grave admite antileucotrieno; as persistentes usam corticoide tópico nasal.\n"
"Erradas: A, C, D e E, colocam corticoide oral como base ou trocam as etapas; corticoide oral é só resgate de curta duração.\n"
"Dica: O corticoide tópico nasal é o tratamento mais eficaz da rinite persistente."),

"2020|85": dict(tema="marcos-legais-sus", enunciado=
"O Programa Mais Médicos (PMM), além do eixo de provimento emergencial de médicos para a Atenção à Saúde (Projeto Mais Médicos para o Brasil) e do eixo de ações de Melhoria da Infraestrutura da Atenção Básica, atua no eixo da Educação Médica. Sobre esse eixo, leia as sentenças abaixo relativas a objetivos e normas estabelecidas pelo PMM.\n"
"I. Ampliar a inserção do médico em formação nas unidades de atendimento do SUS, desenvolvendo seu conhecimento sobre a realidade da saúde da população brasileira.\n"
"II. Fortalecer a política de educação permanente com a integração ensino-serviço por meio da atuação das instituições de educação superior na supervisão acadêmica das atividades desempenhadas pelos médicos.\n"
"III. Promover a troca de conhecimentos e experiências entre profissionais da saúde brasileiros e médicos formados em instituições estrangeiras.\n"
"IV. A autorização para o funcionamento de curso de graduação em Medicina, por instituição de educação superior privada, será precedida de chamamento público pelo Ministro de Estado da Educação, com pré-seleção dos Municípios para a autorização de funcionamento de cursos ouvindo o Ministério da Saúde.\n"
"V. Ao menos 30% (trinta por cento) da carga horária do internato médico na graduação serão desenvolvidos na Atenção Básica e em Serviço de Urgência e Emergência do SUS, respeitando-se o tempo mínimo de 2 (dois) anos de internato, a ser disciplinado nas diretrizes curriculares nacionais.\n"
"Assinale a alternativa CORRETA.",
 alternativas=["I, II, III, IV e V estão corretas.", "Apenas I, II, III e IV estão corretas.", "Existem, apenas, duas incorretas.", "Existem três incorretas.", "Apenas IV está incorreta."], comentario=
"Certa (A): todas as sentenças reproduzem a Lei 12.871/2013, que criou o Mais Médicos, incluindo o chamamento público para novos cursos e os 30% do internato na atenção básica e na urgência.\n"
"Erradas: B, C, D e E, consideram falsa alguma sentença que está no texto da lei.\n"
"Dica: Os três eixos do PMM são provimento emergencial, infraestrutura das UBS e formação médica."),

"2025|36": dict(tema="transplante-hepatico", contexto=RETO_2025,
 enunciado="A paciente questionou seu médico se não seria possível fazer um transplante hepático. O médico esclareceu que ela não está nas condições previstas pelo Ministério da Saúde para o transplante. Dentre as opções abaixo, também NÃO está contemplado pelo MS para o transplante:", comentario=
"Certa (E): o colangiocarcinoma não está entre as indicações de transplante hepático do Ministério da Saúde, pela alta recidiva.\n"
"Erradas: A, hepatocarcinoma dentro dos critérios de Milão é indicação; B e C, cirrose por vírus C e por álcool são indicações clássicas; D, polineuropatia amiloidótica familiar também é indicação.\n"
"Dica: Critérios de Milão: nódulo único até 5 cm ou até 3 nódulos de até 3 cm, sem invasão vascular."),

"2025|37": dict(tema="polipos-colonicos-rastreamento", contexto=RETO_2025,
 enunciado="A paciente possui um filho do sexo masculino, com 40 anos. Ele tem indicação de realizar colonoscopia para screening de câncer de cólon agora?", comentario=
"Certa (D): parente de primeiro grau com câncer colorretal antes dos 60 anos: colonoscopia aos 40 anos ou 10 anos antes da idade do caso índice, o que vier primeiro, e repetir a cada 5 anos.\n"
"Erradas: A, na população geral se começa aos 45 a 50 anos; B, a regra é o que vier primeiro, e 57 anos daria início depois dos 40; C, história em outros parentes também conta; E, a mãe teve o diagnóstico antes dos 60.\n"
"Dica: Parente de primeiro grau com câncer colorretal ou adenoma avançado antecipa o rastreio."),

"2025|39": dict(tema="trauma-toracico", contexto=
"Caso da questão 38: menor de 17 anos, sexo masculino, vítima de atropelamento, trazido por familiares não responsivo, abrindo os olhos à dor, com sons incompreensíveis e extensão dos membros à dor (Glasgow 6), FC 130 bpm, PA 90x50 mmHg, murmúrio vesicular abolido em hemitórax esquerdo e múltiplas escoriações.",
 enunciado="Para a correta estabilização do paciente foram necessárias uma série de medidas, uma delas foi a drenagem de tórax. Sobre esse procedimento, em relação ao contexto do paciente, é CORRETO afirmar que", comentario=
"Certa (C): no trauma com possível hemotórax/pneumotórax a drenagem é feita no 5º espaço intercostal, entre as linhas axilares anterior e média, com dreno calibroso em selo d'água.\n"
"Erradas: A e D, o 2º espaço é para punção de alívio, não drenagem no trauma; B, sonda Foley não é dreno torácico; E, pigtail fino não drena sangue adequadamente.\n"
"Dica: Hemotórax maciço = mais de 1.500 ml na drenagem ou mais de 200 ml/h por 2 a 4 horas: toracotomia."),

"2025|43": dict(tema="hemorragia-pos-parto", comentario=
"Certa (A): na estimativa visual, uma poça de cerca de 50 cm de diâmetro no lençol corresponde a aproximadamente 500 ml.\n"
"Erradas: B, C, D e E, superestimam; poça de 100 cm corresponde a cerca de 1.000 a 1.500 ml.\n"
"Dica: A estimativa visual subestima a perda; combine com o índice de choque (FC/PAS ≥ 0,9)."),

"2025|49": dict(tema="aloimunizacao-doenca-hemolitica-perinatal", comentario=
"Certa (B): gestante Rh negativo: se o pai for Rh negativo não há risco de aloimunização, por isso a banca pede a tipagem paterna como próximo passo.\n"
"Erradas: A, Coombs direto é feito no RN; C, doppler da artéria cerebral média só em gestante já sensibilizada; D, ultrassom não define incompatibilidade; E, ver a observação abaixo.\n"
"Dica: Rh negativo com Coombs indireto negativo: imunoglobulina anti-D com 28 semanas e até 72 h após o parto se o RN for Rh positivo.\n"
"Atenção: o Ministério da Saúde manda pedir o Coombs indireto (pesquisa de anticorpos irregulares, alternativa E) para toda gestante Rh negativo, independentemente do pai; a banca escolheu a tipagem paterna."),

"2025|52": dict(tema="amenorreias", comentario=
"Certa (C): sangramento após progesterona mostra que há estrogênio suficiente para proliferar o endométrio e trato de saída pérvio; a causa é anovulação.\n"
"Erradas: A, B, D e E, incluem ovulação (que produziria progesterona própria) ou hipoestrogenismo (que impediria o sangramento).\n"
"Dica: Teste da progesterona negativo: fazer estrogênio + progesterona para separar hipoestrogenismo de causa uterina."),

"2025|62": dict(tema="anemias-hemoliticas", contexto=
"Caso da questão 61: escolar de 7 anos internada com pneumonia adquirida na comunidade à direita, que evoluiu com derrame pleural drenado e febre persistente; a tomografia de tórax mostrou pneumonia necrosante e o antibiótico foi trocado.",
 enunciado="No quarto dia após a nova conduta ter sido adotada, a paciente evoluiu com palidez importante. Hemograma de controle mostrou: Hb 6,1 g/dL; VCM 82 fL; HCM 27 pg; presença de esquizócitos. Chamou atenção também uma contagem de plaquetas de 77.000/mm³ e uma desidrogenase lática (DHL) 5 vezes superior ao valor de referência. Por achar que a menor está com redução do volume urinário, o pediatra solicitou também ureia (159 mg/dL) e creatinina (2,9 mg/dL), ambos bem acima do limite superior da normalidade. A cultura do líquido pleural foi positiva para pneumococo. Sobre a principal hipótese diagnóstica, qual dos exames abaixo deverá ser solicitado para corroborar tal hipótese?", comentario=
"Certa (A): anemia hemolítica microangiopática, plaquetopenia e lesão renal após pneumonia pneumocócica = SHU por pneumococo; a neuraminidase expõe o antígeno T e o Coombs direto fica positivo.\n"
"Erradas: B, avalia síndrome nefrótica; C, complemento é útil na SHU atípica e na GNPE; D, IgA sérica não confirma; E, biópsia renal não é necessária.\n"
"Dica: Na SHU pneumocócica evite plasma e use hemácias lavadas, porque o plasma contém anticorpos anti-T."),

"2025.2|28": dict(tema="iras-infeccao-sitio-cirurgico", contexto=
"Caso da questão 26: mulher, 56 anos, portadora de megaesôfago grau IV, admitida com desnutrição grave, que desenvolveu síndrome de realimentação após dieta por sonda nasoenteral.",
 enunciado="A paciente não tolerou a dieta enteral e precisou iniciar NPT. Após uma semana, evoluiu com febre, calafrio e sinais flogísticos no sítio de punção. Qual o microrganismo que mais comumente causa essa infecção?",
 alternativas=["Klebsiella", "Candida sp", "Haemophilus", "Estafilococo", "Diplococo"], comentario=
"Certa (D): infecção de cateter venoso central com sinais no sítio de inserção é causada principalmente por estafilococos (coagulase-negativo e S. aureus), da pele.\n"
"Erradas: A, gram-negativos são menos frequentes; B, Candida aumenta com NPT, mas não é a mais comum; C e E, não são agentes típicos de cateter.\n"
"Dica: Infecção de cateter com S. aureus ou Candida: retirar o cateter."),

"2025.2|34": dict(tema="cancer-gastrico", enunciado=
"Na questão anterior, sobre causas de obstrução intestinal de delgado, a alternativa C descrevia: \"Homem, 66 anos, GIST próximo ao Treitz\". Em relação a esse quadro, qual o marcador tumoral e o quimioterápico usados para tratar esse senhor de 66 anos?", comentario=
"Certa (E): o GIST expressa CD117 (c-KIT) e é tratado com imatinibe, inibidor de tirosina quinase.\n"
"Erradas: A, HER2 e trastuzumabe são de mama e estômago; B, APC é gene da polipose; C, K-ras não é alvo de gencitabina; D, E-caderina é do gástrico difuso.\n"
"Dica: GIST: CD117 e DOG1 positivos; ressecção sem linfadenectomia, que raramente é necessária."),
}

# limpezas de texto de alternativas que vieram com lixo do PDF (sufixo a remover)
CORTAR_ALT = {
    "2011|60": " PEDIATRIA",
    "2013|88": " Para responder as questões 89 e 90",
    "2015|93": " Texto para as questões de 94 a 96",
}
