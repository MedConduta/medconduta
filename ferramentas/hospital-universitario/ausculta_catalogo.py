"""Catálogo dos sons de ausculta do hospital.

Cada som: id, nome, grupo, arquivo (em app/hospital/ausculta/), se é simulação, o que ouvir,
quando aparece (o que a prova cobra), crédito/licença/fonte (para gravações reais) e o padrão
de títulos de tema em que ele aparece. Um som só entra no hospital se o arquivo existir.
"""

COMMONS = "https://commons.wikimedia.org/wiki/File:"
FRAIWAN = "Fraiwan M, Fraiwan L, Khassawneh B, Ibnian A. Lung sounds dataset, Mendeley Data, 2021 (trecho recortado e normalizado)"
FRAIWAN_URL = "https://data.mendeley.com/datasets/jwyy9np4gv/3"

SONS = [
    # ───────── coração: gravações reais ─────────
    dict(id="normal", n="Bulhas normais (B1 e B2)", g="Coração", arq="real-bulhas-normais.mp3", sim=0,
         ouvir="Dois sons por ciclo: B1 (fechamento das valvas mitral e tricúspide, início da sístole) e B2 (fechamento das valvas aórtica e pulmonar, fim da sístole). A sístole, entre B1 e B2, é mais curta que a diástole.",
         prova="É a referência do normal: qualquer som extra, sopro ou ritmo irregular se compara a ela.",
         cred="James Heilman, MD", lic="CC0", fonte=COMMONS + "HROgg.ogg",
         temas=r"Semiologia Card|Insufici[êe]ncia Card|Valvopat|Eletrocardiograma"),
    dict(id="fa", n="Fibrilação atrial de alta resposta", g="Coração", arq="real-fibrilacao-atrial.mp3", sim=0,
         ouvir="Ritmo irregularmente irregular e rápido, sem padrão: os intervalos entre as bulhas mudam o tempo todo e B1 varia de intensidade.",
         prova="Ao ECG: ausência de onda P, linha de base com ondas f e RR irregular. Na ausculta, o ritmo cardíaco irregular com déficit de pulso.",
         cred="James Heilman, MD", lic="CC BY-SA 3.0", fonte=COMMONS + "AfibO.ogg",
         temas=r"Fibrila[çc][ãa]o Atrial|Taquiarritmias|Eletrocardiograma"),
    dict(id="ea", n="Estenose aórtica", g="Coração", arq="real-estenose-aortica.mp3", sim=0,
         ouvir="Sopro sistólico de ejeção, em crescendo-decrescendo (em diamante), mais audível no foco aórtico (2º espaço intercostal direito), com irradiação para as carótidas.",
         prova="Tríade de gravidade: angina, síncope e dispneia. Pulso parvus et tardus; o pico tardio do sopro e a B2 hipofonética indicam estenose grave.",
         cred="Kudriavtsev V, Polyshchuk V, Roy D (BioMedical Engineering OnLine, 2007)", lic="CC BY 2.0",
         fonte=COMMONS + "Heart-energy-signature-spectrogram-for-cardiovascular-diagnosis-1475-925X-6-16-S6.ogg",
         temas=r"Valvopat|Semiologia Card|S[íi]ncope"),
    dict(id="ep", n="Estenose pulmonar", g="Coração", arq="real-estenose-pulmonar.mp3", sim=0,
         ouvir="Sopro sistólico de ejeção no foco pulmonar (2º espaço intercostal esquerdo), que aumenta na inspiração (sinal de Rivero-Carvallo, típico das lesões do lado direito).",
         prova="Cardiopatia congênita acianótica com obstrução da via de saída do ventrículo direito; componente da tetralogia de Fallot.",
         cred="Kudriavtsev V, Polyshchuk V, Roy D (BioMedical Engineering OnLine, 2007)", lic="CC BY 2.0",
         fonte=COMMONS + "Heart-energy-signature-spectrogram-for-cardiovascular-diagnosis-1475-925X-6-16-S7.ogg",
         temas=r"Cardiopatias Cong"),
    dict(id="civ", n="Comunicação interventricular (CIV)", g="Coração", arq="real-civ.mp3", sim=0,
         ouvir="Sopro holossistólico, rude, na borda esternal esquerda baixa, muitas vezes com frêmito.",
         prova="Cardiopatia congênita mais comum. Quanto menor o defeito, mais alto o sopro; CIV pequena costuma fechar sozinha.",
         cred="Kudriavtsev V, Polyshchuk V, Roy D (BioMedical Engineering OnLine, 2007)", lic="CC BY 2.0",
         fonte=COMMONS + "Heart-energy-signature-spectrogram-for-cardiovascular-diagnosis-1475-925X-6-16-S9.ogg",
         temas=r"Cardiopatias Cong"),
    dict(id="t4f", n="Tetralogia de Fallot", g="Coração", arq="real-tetralogia-fallot.mp3", sim=0,
         ouvir="Sopro sistólico de ejeção na borda esternal esquerda alta, causado pela estenose pulmonar (não pela CIV), com B2 única.",
         prova="CIV, estenose pulmonar, dextroposição da aorta e hipertrofia do VD. Crises hipoxêmicas: o sopro diminui ou some durante a crise. Esta gravação é de um caso acianótico ('pink Fallot').",
         cred="Kudriavtsev V, Polyshchuk V, Roy D (BioMedical Engineering OnLine, 2007)", lic="CC BY 2.0",
         fonte=COMMONS + "Heart-energy-signature-spectrogram-for-cardiovascular-diagnosis-1475-925X-6-16-S8.ogg",
         temas=r"Cardiopatias Cong"),
    dict(id="pvm", n="Prolapso da valva mitral com insuficiência mitral", g="Coração", arq="real-prolapso-mitral.mp3", sim=0,
         ouvir="Clique (estalido) mesossistólico seguido de sopro sistólico tardio, no foco mitral.",
         prova="Manobras que diminuem o volume do VE (ficar em pé, Valsalva) antecipam o clique e alongam o sopro; agachar faz o contrário. Gravação de uma adolescente de 16 anos com PVM e insuficiência mitral, sem sintomas.",
         cred="EmilyHopeS", lic="CC BY-SA 4.0", fonte=COMMONS + "Mitral_Valve_Prolapse.wav",
         temas=r"Valvopat|Semiologia Card"),
    dict(id="still", n="Sopro inocente de Still", g="Coração", arq="real-sopro-still.mp3", sim=0,
         ouvir="Sopro sistólico curto, suave e musical ('vibratório'), na borda esternal esquerda baixa, em uma criança pequena.",
         prova="Sopro inocente mais comum da infância (2 a 7 anos). Inocente: sistólico, suave (até 2+/6), sem frêmito, B2 normal, muda com a posição e diminui ao ficar em pé.",
         cred="Lars Erickson, MD", lic="CC BY-SA 3.0", fonte=COMMONS + "Stills_Murmur_in_a_Toddler.ogg",
         temas=r"Cardiopatias Cong|Semiologia Card"),
    dict(id="sopro-carotideo", n="Sopro carotídeo", g="Vascular", arq="real-sopro-carotideo.mp3", sim=0,
         ouvir="Sopro sobre a artéria carótida, a cada batimento, causado pelo fluxo turbulento numa estenose.",
         prova="Gravação de um paciente com estenose de 70% da carótida esquerda. A estenose carotídea sintomática de 70 a 99% tem indicação de endarterectomia.",
         cred="James Heilman, MD", lic="CC BY-SA 3.0", fonte=COMMONS + "MurmurO.ogg",
         temas=r"AVC Isqu|Doen[çc]a Arterial Obstrutiva"),
    # ───────── coração: simulações ─────────
    dict(id="b3", n="Terceira bulha (B3), galope ventricular", g="Coração", arq="sim-b3.mp3", sim=1,
         ouvir="Som grave logo depois de B2, no início da diástole (enchimento rápido): ritmo de três tempos, 'Ken-tu-cky'. Melhor com a campânula, no ápice, em decúbito lateral esquerdo.",
         prova="Sinal de sobrecarga de volume e disfunção sistólica: insuficiência cardíaca. Pode ser normal em crianças, jovens e gestantes.",
         temas=r"Insufici[êe]ncia Card|Semiologia Card|Miocardiopatias|Valvopat"),
    dict(id="b4", n="Quarta bulha (B4), galope atrial", g="Coração", arq="sim-b4.mp3", sim=1,
         ouvir="Som grave logo antes de B1, no fim da diástole (contração atrial contra um ventrículo rígido): 'Te-nes-see'.",
         prova="Ventrículo pouco complacente: hipertensão, hipertrofia, isquemia, estenose aórtica, miocardiopatia hipertrófica. Não existe B4 em fibrilação atrial.",
         temas=r"Insufici[êe]ncia Card|Semiologia Card|Miocardiopatias"),
    dict(id="desd-fis", n="Desdobramento fisiológico de B2", g="Coração", arq="sim-desdobramento-fisiologico.mp3", sim=1,
         ouvir="Na inspiração, B2 se divide em dois componentes (A2 e depois P2); na expiração volta a ser única. Ouça o ciclo respiratório de cerca de 4 segundos.",
         prova="Normal. A inspiração aumenta o retorno venoso ao lado direito e atrasa o fechamento da valva pulmonar. Melhor no foco pulmonar.",
         temas=r"Semiologia Card|Cardiopatias Cong"),
    dict(id="desd-fixo", n="Desdobramento fixo de B2", g="Coração", arq="sim-desdobramento-fixo.mp3", sim=1,
         ouvir="B2 sempre dividida, com o mesmo intervalo na inspiração e na expiração.",
         prova="Sinal clássico da comunicação interatrial (CIA), junto com sopro sistólico de ejeção pulmonar por hiperfluxo.",
         temas=r"Cardiopatias Cong|Semiologia Card"),
    dict(id="em", n="Estenose mitral", g="Coração", arq="sim-estenose-mitral.mp3", sim=1,
         ouvir="B1 hiperfonética, estalido de abertura logo depois de B2 e ruflar diastólico grave, com reforço pré-sistólico antes da B1 seguinte. Melhor no ápice, com a campânula, em decúbito lateral esquerdo.",
         prova="Principal causa: febre reumática. Quanto mais perto o estalido de abertura estiver de B2, mais grave a estenose. O reforço pré-sistólico some na fibrilação atrial.",
         temas=r"Valvopat|Semiologia Card|Febre Reum"),
    dict(id="iao", n="Insuficiência aórtica", g="Coração", arq="sim-insuficiencia-aortica.mp3", sim=1,
         ouvir="Sopro diastólico aspirativo, agudo, em decrescendo, logo depois de B2. Melhor na borda esternal esquerda, com o paciente sentado, inclinado para a frente, em expiração.",
         prova="Pressão de pulso alargada e sinais periféricos (pulso em martelo d'água de Corrigan, sinal de Musset, Quincke). O sopro de Austin Flint é um ruflar mitral funcional da IAo grave.",
         temas=r"Valvopat|Semiologia Card|Endocardite|Dissec"),
    dict(id="im", n="Insuficiência mitral", g="Coração", arq="sim-insuficiencia-mitral.mp3", sim=1,
         ouvir="Sopro holossistólico, em platô, que começa com B1 e vai até B2, no foco mitral, com irradiação para a axila.",
         prova="Aumenta com o handgrip (mais pós-carga). Na IM aguda (ruptura de cordoalha, pós-IAM), o sopro pode ser curto e o quadro é de edema agudo de pulmão.",
         temas=r"Valvopat|Semiologia Card|Endocardite|Infarto"),
    dict(id="atrito-peric", n="Atrito pericárdico", g="Coração", arq="sim-atrito-pericardico.mp3", sim=1,
         ouvir="Som áspero, de couro raspando, com até três componentes por ciclo (sístole atrial, sístole ventricular e enchimento diastólico). Melhor com o paciente sentado e inclinado para a frente.",
         prova="Pericardite aguda: dor torácica que melhora ao inclinar para a frente, atrito e supra de ST difuso com infra de PR.",
         temas=r"Pericardite|Semiologia Card"),
    # ───────── pulmão ─────────
    dict(id="vesicular", n="Murmúrio vesicular normal", g="Pulmão", arq="real-murmurio-vesicular.mp3", sim=0,
         ouvir="Som suave e grave, ouvido em toda a inspiração e só no começo da expiração. A inspiração é mais longa e mais alta que a expiração.",
         prova="É a referência do normal. Murmúrio diminuído ou abolido: derrame pleural, pneumotórax, atelectasia, enfisema.",
         cred=FRAIWAN + ". Homem de 30 anos, sem doença pulmonar, face posterior do tórax", lic="CC BY 4.0", fonte=FRAIWAN_URL,
         temas=r"Semiologia Respirat|Pneumonia|Asma|DPOC|Derrame Pleural|Pneumot[óo]rax|Bronquiolite|Fibrose C"),
    dict(id="estertores", n="Estertores (crepitações) na pneumonia", g="Pulmão", arq="real-estertores.mp3", sim=0,
         ouvir="Estalidos curtos, descontínuos, principalmente na inspiração, como cabelo esfregado perto do ouvido ou velcro.",
         prova="Finos (teleinspiratórios): pneumonia, congestão pulmonar e fibrose. Grossos (início da inspiração e expiração, mudam com a tosse): secreção em vias aéreas, bronquiectasia.",
         cred="James Heilman, MD", lic="CC BY-SA 3.0", fonte=COMMONS + "Crackles_pneumoniaO.ogg",
         temas=r"Pneumonia|Insufici[êe]ncia Card|Semiologia Respirat|Fibrose C"),
    dict(id="sibilos", n="Sibilos", g="Pulmão", arq="real-sibilos.mp3", sim=0,
         ouvir="Sons contínuos, agudos e musicais, como um assobio, sobretudo na expiração.",
         prova="Obstrução de vias aéreas de menor calibre: asma, DPOC, bronquiolite. Tórax silencioso na asma grave é sinal de alarme, não de melhora.",
         cred="James Heilman, MD (ruído reduzido por Natural Philo)", lic="CC BY-SA 3.0", fonte=COMMONS + "Wheeze2O_noise_reduced.ogg",
         temas=r"Asma|DPOC|Bronquiolite|Semiologia Respirat|Anafilax"),
    dict(id="estertores-fibrose", n="Estertores finos em velcro na fibrose pulmonar", g="Pulmão", arq="real-estertores-fibrose.mp3", sim=0,
         ouvir="Estalidos finos, numerosos, no fim da inspiração, como abrir um velcro. Não mudam com a tosse.",
         prova="Fibrose pulmonar idiopática e outras doenças intersticiais: estertores em velcro nas bases, baqueteamento digital e padrão restritivo na espirometria.",
         cred=FRAIWAN + ". Paciente com fibrose pulmonar", lic="CC BY 4.0", fonte=FRAIWAN_URL,
         temas=r"Semiologia Respirat|Intersticia|Fibrose Pulm"),
    dict(id="estertores-ic", n="Estertores na insuficiência cardíaca", g="Pulmão", arq="real-estertores-ic.mp3", sim=0,
         ouvir="Estalidos finos nas bases pulmonares, na inspiração, junto com o murmúrio vesicular.",
         prova="Congestão pulmonar da IC descompensada: estertores bibasais, B3, turgência jugular e edema. Ausência de estertores não exclui congestão crônica.",
         cred=FRAIWAN + ". Paciente com insuficiência cardíaca, base direita", lic="CC BY 4.0", fonte=FRAIWAN_URL,
         temas=r"Insufici[êe]ncia Card|Edema Agudo|Semiologia Respirat"),
    dict(id="sibilos-asma", n="Sibilos na asma", g="Pulmão", arq="real-sibilos-asma.mp3", sim=0,
         ouvir="Assobios contínuos na expiração, repetidos a cada ciclo respiratório, numa expiração prolongada.",
         prova="Asma: sibilos difusos e expiração prolongada; melhoram com broncodilatador. Na crise grave o tórax pode ficar silencioso.",
         cred=FRAIWAN + ". Paciente com asma", lic="CC BY 4.0", fonte=FRAIWAN_URL,
         temas=r"Asma|DPOC|Semiologia Respirat"),
    dict(id="roncos", n="Roncos", g="Pulmão", arq="sim-roncos.mp3", sim=1,
         ouvir="Sons contínuos, graves, como um ronco, que mudam ou somem com a tosse.",
         prova="Secreção em brônquios de grande calibre: bronquite, DPOC, pneumonia, bronquiectasia.",
         temas=r"DPOC|Pneumonia|Semiologia Respirat|Bronquiectasia|Fibrose C"),
    dict(id="estridor", n="Estridor", g="Pulmão", arq="sim-estridor.mp3", sim=1,
         ouvir="Som agudo e alto, na inspiração, audível até sem estetoscópio.",
         prova="Obstrução de via aérea alta: crupe (laringotraqueíte, tosse ladrante), epiglotite, corpo estranho, anafilaxia. Estridor em repouso indica gravidade.",
         temas=r"Crupe|Epiglotite|Laringologia|Anafilax|Semiologia Respirat|Via A[ée]rea"),
    dict(id="atrito-pleural", n="Atrito pleural", g="Pulmão", arq="sim-atrito-pleural.mp3", sim=1,
         ouvir="Ruído rangente e grosseiro, como couro novo, no fim da inspiração e no começo da expiração; não muda com a tosse.",
         prova="Inflamação das pleuras (pleurite), no início de um derrame, na pneumonia e no TEP. Some quando o derrame cresce e separa as pleuras.",
         temas=r"Derrame Pleural|Semiologia Respirat|Tromboembolismo|Pneumonia"),
    # ───────── abdome ─────────
    dict(id="obstrucao", n="Ruídos hidroaéreos na obstrução intestinal", g="Abdome", arq="real-obstrucao-intestinal.mp3", sim=0,
         ouvir="Ruídos aumentados, agudos e metálicos (timbre 'de chuva no telhado'), em salvas.",
         prova="Obstrução intestinal mecânica no início. Na fase tardia ou no íleo paralítico, os ruídos diminuem ou somem.",
         cred="James Heilman, MD", lic="CC BY-SA 3.0", fonte=COMMONS + "SBOOgg.ogg",
         temas=r"Obstru[çc][ãa]o Intestinal|Abdome Agudo"),
]

LICENCAS = {
    "CC0": "https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br",
    "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/deed.pt-br",
    "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/deed.pt-br",
    "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/deed.pt-br",
    "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br",
}


def creditos_md(sons):
    """Nota de licenças e créditos que acompanha os arquivos em app/hospital/ausculta/."""
    l = ["# Sons de ausculta: licenças e créditos", "",
         "Arquivos usados na aba Ausculta e no treino \"Que som é este?\" do Hospital Universitário Dr. Luís Silva.",
         "", "## Gravações reais", "",
         "Alterações feitas em todas: conversão para MP3 mono, ajuste de volume e, em algumas, recorte de um trecho ou repetição "
         "de um ciclo curto para tocar em sequência. Cada trecho derivado de um arquivo CC BY-SA é distribuído sob a mesma licença "
         "do original (CC BY-SA, compartilhamento pela mesma licença).", ""]
    for s in sons:
        if s["sim"]:
            continue
        l.append(f"- `{s['arq']}`: {s['n']}. Autoria: {s['cred']}. Licença: [{s['lic']}]({LICENCAS[s['lic']]}). Fonte: {s['fonte']}")
    l += ["", "## Simulações", "",
          "Gerados por computador com `ferramentas/hospital-universitario/ausculta_sintetica.py`, a partir da descrição dos livros de "
          "semiologia; não são gravações de pacientes e aparecem na tela com o selo \"Simulação\". Feitos para a plataforma MedConduta.", ""]
    for s in sons:
        if s["sim"]:
            l.append(f"- `{s['arq']}`: {s['n']}")
    l += ["", "Banco de Fraiwan et al.: Fraiwan M, Fraiwan L, Khassawneh B, Ibnian A. A dataset of lung sounds recorded from the chest "
          "wall using an electronic stethoscope. Mendeley Data, v3, 2021. doi:10.17632/jwyy9np4gv.3. Os rótulos (som e diagnóstico) de "
          "cada trecho foram conferidos na planilha de anotação do banco.", ""]
    return "\n".join(l)
