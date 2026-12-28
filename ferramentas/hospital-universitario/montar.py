# -*- coding: utf-8 -*-
"""
Monta o Hospital Universitário Dr. Luís Silva (app/hospital/universitario.html).

Parte do modelo 3D que o Guilherme mandou (Hospital Universitário Ishtar, feito para
enfermagem) e troca os assuntos pelos da plataforma: os 343 temas, com as seções do
resumo virando cartões de aula, os flashcards virando "Pense antes" e as questões
comentadas (de provas reais primeiro, SES-PE e ENAMED na frente) virando os casos dos
pacientes. Nada de conteúdo médico é escrito aqui: tudo vem de data/.

Uso:  python ferramentas/hospital-universitario/montar.py
(rodar de novo quando temas, flashcards ou questões mudarem)
"""
import gzip
import html
import json
import os
import re
import sys
from collections import defaultdict
from html.parser import HTMLParser

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
DATA = os.path.join(RAIZ, "data")
SAIDA = os.path.join(RAIZ, "app", "hospital", "universitario.html")
sys.path.insert(0, AQUI)
import setores as S  # noqa: E402

QUESTOES_POR_TEMA = 10
BANCAS_ALVO = ("SES-PE", "ENAMED")
EXTRAS = {}
AUSC_INFO = {}
REF_AULA = re.compile(r"MEDCURSO|Medcurso|aulas? b[ôo]nus|meio de curso", re.I)
IMAGEM_FALTANDO = []
FLASH_POR_TEMA = 8
CHAVE_SALVO = "medconduta.hu.v1"


# ───────────────────────── HTML das seções → cartões ─────────────────────────
class Conversor(HTMLParser):
    """Transforma o HTML de uma seção em linhas (**negrito** mantido) e tabelas {h, r}."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocos = []
        self.buf = []
        self.tabela = None
        self.linha = None
        self.celula = None
        self.cabeca = False

    def _alvo(self):
        return self.celula if self.celula is not None else self.buf

    def handle_starttag(self, tag, attrs):
        if tag in ("b", "strong"):
            self._alvo().append("**")
        elif tag == "br":
            self._alvo().append(" ")
        elif tag in ("p", "li", "h4", "ul", "ol") and self.tabela is None:
            self._fecha()
            if tag == "h4":
                self.buf.append("**")
        elif tag == "table":
            self._fecha()
            self.tabela = {"h": [], "r": []}
        elif tag == "tr" and self.tabela is not None:
            self.linha = []
        elif tag in ("td", "th") and self.tabela is not None:
            self.celula = []
            self.cabeca = tag == "th"

    def handle_endtag(self, tag):
        if tag in ("b", "strong"):
            self._alvo().append("**")
        elif tag == "h4" and self.tabela is None:
            self.buf.append("**")
            self._fecha()
        elif tag in ("p", "li") and self.tabela is None:
            self._fecha()
        elif tag in ("td", "th") and self.tabela is not None and self.celula is not None:
            txt = limpa("".join(self.celula))
            if self.cabeca and not self.tabela["r"] and self.linha is not None and not self.tabela.get("_corpo"):
                self.tabela["h"].append(txt)
            elif self.linha is not None:
                self.linha.append(txt)
            self.celula = None
        elif tag == "tr" and self.tabela is not None:
            if self.linha:
                self.tabela["r"].append(self.linha)
            self.linha = None
        elif tag == "thead" and self.tabela is not None:
            self.tabela["_corpo"] = True
        elif tag == "table" and self.tabela is not None:
            t = self.tabela
            t.pop("_corpo", None)
            if not t["h"] and t["r"]:
                t["h"] = t["r"].pop(0)
            if t["h"] and t["r"]:
                n = len(t["h"])
                t["r"] = [(r + [""] * n)[:n] for r in t["r"]]
                self.blocos.append(t)
            self.tabela = None

    def handle_data(self, data):
        self._alvo().append(data)

    def _fecha(self):
        txt = limpa("".join(self.buf))
        self.buf = []
        if txt and txt != "****":
            self.blocos.append(txt)

    def close(self):
        super().close()
        self._fecha()
        return self.blocos


def limpa(t):
    t = html.unescape(t or "")
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"\*\*\s*\*\*", "", t)  # negrito vazio
    # tira só os espaços de dentro do negrito ("** x **" -> "**x**"), sem colar o negrito na palavra seguinte
    t = re.sub(r"\*\*\s*(.*?)\s*\*\*", lambda m: "**" + m.group(1) + "**", t) if t.count("**") % 2 == 0 else t.replace("**", "")
    return t.strip()


def quebra_paragrafo(p, limite=520):
    """Parágrafos muito longos viram pedaços de frases inteiras (para caber no celular)."""
    if len(p) <= limite:
        return [p]
    frases = re.split(r"(?<=[.!?;])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9(*])", p)
    partes, atual = [], ""
    for f in frases:
        if atual and len(atual) + len(f) > limite:
            partes.append(atual.strip())
            atual = ""
        atual += f + " "
    if atual.strip():
        partes.append(atual.strip())
    # negrito aberto de um pedaço para o outro: tira o negrito do pedaço
    return [x if x.count("**") % 2 == 0 else x.replace("**", "") for x in partes]


def cartoes(tema):
    mnem = [m for m in (tema.get("mnemonicos") or []) if m.get("palavra") and m.get("explicacao")]
    lista = []
    for sec in tema.get("secoes") or []:
        conv = Conversor()
        conv.feed(sec.get("conteudo") or "")
        blocos = []
        for b in conv.close():
            if isinstance(b, str):
                blocos.extend(quebra_paragrafo(b))
            else:
                blocos.append(b)
        if not blocos:
            continue
        titulo = limpa(sec.get("titulo") or "") or tema["titulo"]
        c = {"t": titulo, "b": blocos, "f": tema.get("fonteCurta") or "Resumo da plataforma MedConduta"}
        if re.search(r"prova|cai|pegadinha", titulo, re.I):
            c["g"] = "Cai muito"
        # cartão que só indica onde está a aula do curso: fica como referência, nunca vira pergunta
        if REF_AULA.search(titulo):
            c["ref"] = 1
            c.pop("g", None)
        lista.append(c)
    como = tema.get("comoCai") or []
    if isinstance(como, str):  # em 5 temas é um texto corrido: vira uma frase por linha, não uma letra por linha
        como = re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-Ú\"“])", como)
    como = [limpa(x) for x in como if limpa(x)]
    if como:
        lista.append({"t": "Como cai na prova", "g": "Cai muito", "s": "O que as bancas mais cobram neste tema",
                      "b": como, "f": "Resumo da plataforma MedConduta"})
    alvos = [c for c in lista if not c.get("ref")]
    for i, m in enumerate(mnem):
        if alvos:
            alvo = alvos[i % len(alvos)]
            if "m" not in alvo:
                alvo["m"] = f"{limpa(m['palavra'])}: {limpa(m['explicacao'])}"
    return lista


# ───────────────────────── questões ─────────────────────────
def eh_prova_real(q):
    return bool(q.get("instituicao")) and bool(q.get("ano")) and q.get("origem") != "MedGustavo"


def nota(q):
    inst = q.get("instituicao") or ""
    return (
        0 if eh_prova_real(q) else 1,
        0 if inst in ("SES-PE", "ENAMED") else (1 if inst in ("ENARE", "Revalida") else 2),
        -int(str(q.get("ano") or 0)[:4] or 0) if str(q.get("ano") or "0")[:4].isdigit() else 0,
    )


def rotulo(q):
    if eh_prova_real(q):
        prova = (q.get("prova") or "").split("—")[0].strip()
        base = f"{q['instituicao']} {str(q['ano'])[:4]}"
        return f"{base} · {prova}" if prova and prova not in base else base
    return "Questão comentada da plataforma (não é de prova)"


PALAVRA = re.compile(r"[a-zà-ú0-9]{5,}")


def tokens(t):
    t = re.sub(r"\*\*", "", t.lower())
    return set(PALAVRA.findall(t))


def texto_cartao(c):
    partes = [c["t"]]
    for b in c["b"]:
        if isinstance(b, str):
            partes.append(b)
        else:
            partes.extend(b["h"])
            for r in b["r"]:
                partes.extend(r)
    return " ".join(partes)


def melhor_cartao(q, tok_cartoes):
    tq = tokens(q["enunciado"] + " " + q.get("comentario", ""))
    melhor, nota_m = 0, -1
    for i, tc in enumerate(tok_cartoes):
        if not tc:
            continue
        n = len(tq & tc)
        if n > nota_m:
            melhor, nota_m = i, n
    return melhor


def carregar_questoes(ids):
    pasta = os.path.join(DATA, "questoes")
    por_tema = defaultdict(list)
    for nome in sorted(os.listdir(pasta)):
        if nome == "indice.json" or not nome.endswith(".json"):
            continue
        for q in json.load(open(os.path.join(pasta, nome), encoding="utf-8")):
            if not isinstance(q, dict) or q.get("temaId") not in ids:
                continue
            if q.get("anulada") or q.get("repetidaDe") or q.get("soNaProva"):
                continue
            imgs = q.get("imagens") or []
            if imgs and not all(os.path.exists(os.path.join(RAIZ, i)) for i in imgs):
                IMAGEM_FALTANDO.append(q.get("id"))
                continue
            # com imagem ou enunciado longo: só no arquivo extra (as 10 primeiras de cada tema não mudam)
            q["_extra"] = bool(imgs) or len(q["enunciado"]) > 1400
            alts = q.get("alternativas") or []
            if not q.get("comentario") or not q.get("gabarito") or len(alts) < 2:
                continue
            if not re.fullmatch(r"[A-E]", str(q["gabarito"]).strip()):
                continue
            if ord(str(q["gabarito"]).strip()) - 65 >= len(alts):
                continue
            por_tema[q["temaId"]].append(q)
    return por_tema


# ───────────────────────── temas → formato do modelo ─────────────────────────
def montar_temas():
    temas = json.load(open(os.path.join(DATA, "temas.json"), encoding="utf-8"))
    por_id = {t["id"]: t for t in temas}
    flash = defaultdict(list)
    for c in json.load(open(os.path.join(DATA, "flashcards.json"), encoding="utf-8")):
        flash[c["temaId"]].append(c)
    setor_de = {}
    for sid, (_, _, ids, _) in S.SETORES.items():
        for i in ids:
            setor_de[i] = sid
    for andar in S.FACULDADE:
        for sala in andar[4]:
            for i in sala[5]:
                setor_de[i] = sala[0]
    questoes = carregar_questoes(set(setor_de))
    wc = []
    ordem = [i for v in S.SETORES.values() for i in v[2]] + [i for a in S.FACULDADE for s in a[4] for i in s[5]]
    for tid in ordem:
        t = por_id[tid]
        cs = cartoes(t)
        if not cs:
            cs = [{"t": t["titulo"], "b": [limpa(t.get("resumo") or "")], "f": "Resumo da plataforma MedConduta"}]
        tok = [set() if c.get("ref") else tokens(texto_cartao(c)) for c in cs]
        def formato(q):
            alts = [re.sub(r"^\s*[A-E]\s*[\)\.\-]\s+", "", limpa(a)) for a in q["alternativas"]]
            o = {"s": limpa(q["enunciado"]), "a": alts, "g": str(q["gabarito"]).strip(),
                 "e": limpa(q["comentario"]), "f": rotulo(q), "c": melhor_cartao(q, tok), "id": q.get("id")}
            if q.get("imagens"):
                o["im"] = q["imagens"]
            return o
        ordenadas = sorted(questoes[tid], key=nota)
        # as 10 primeiras ficam no arquivo do hospital (a ordem não muda, o progresso salvo usa a posição);
        # todas as outras da SES-PE e do ENAMED vão para questoes-extra.json, carregado depois, e entram no fim
        base = [q for q in ordenadas if not q["_extra"]][:QUESTOES_POR_TEMA]
        qs = [formato(q) for q in base]
        ids_base = {id(q) for q in base}
        resto = sorted((q for q in ordenadas if id(q) not in ids_base and q.get("instituicao") in BANCAS_ALVO),
                       key=lambda q: str(q.get("id")))
        if resto:
            EXTRAS[tid] = [formato(q) for q in resto]
        titulos = [c["t"] for c in cs]
        d = " · ".join(titulos[:3]) + (f" e mais {len(titulos) - 3}" if len(titulos) > 3 else "")
        tema = {"n": tid, "sec": setor_de[tid], "t": t["titulo"], "d": d, "c": cs, "q": qs,
                "op": [[limpa(f["frente"]), limpa(f["verso"])] for f in flash[tid] if f.get("frente") and f.get("verso")][:FLASH_POR_TEMA],
                "cat": t.get("categoria"),
                "ns": sum(1 for q in questoes[tid] if q.get("instituicao") in BANCAS_ALVO)}
        resumo = limpa(t.get("resumo") or "")
        if resumo:
            frases = re.split(r"(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9(*])", resumo)
            eye = ""
            for f in frases:
                if eye and len(eye) + len(f) > 420:
                    break
                eye += f + " "
            tema["eye"] = eye.strip()
        wc.append(tema)
    return wc


# ───────────────────────── equipe, faculdade ─────────────────────────
def pessoa(p, dica=None):
    n, papel, cor, extra = p
    o = {"n": n, "p": papel, "u": cor}
    o.update(extra)
    if dica:
        o["dica"] = dica
    return o


def dicas_do_setor(ids, temas_por_id):
    """Mnemônicos dos próprios temas viram as dicas dos colegas (conteúdo da plataforma)."""
    out = []
    for i in ids:
        for m in temas_por_id[i].get("mnemonicos") or []:
            if m.get("palavra") and m.get("explicacao"):
                txt = f"{limpa(m['palavra'])}: {limpa(m['explicacao'])}"
                if len(txt) <= 260:
                    out.append(txt)
    return out


def escrita_inspecao(temas):
    """Lê e confere inspecao_escrita.json: 4 ou 5 afirmações curtas por inspeção, uma errada, sem ano nem banca."""
    d = json.load(open(os.path.join(AQUI, "inspecao_escrita.json"), encoding="utf-8"))
    proibido = re.compile(r"\b(?:19|20)\d{2}\b|\b(?:SES-PE|ENAMED|ENARE|USP|UNICAMP|MEDCURSO)\b|\b[Aa]ulas?\b")
    out = {}
    for tid, lista in d.items():
        if tid.startswith("_"):
            continue
        assert tid in temas, f"inspeção escrita para tema inexistente: {tid}"
        for s in lista:
            frases = s["v"] + [s["f"]]
            assert 3 <= len(s["v"]) <= 4, (tid, s["f"])
            assert len(set(frases)) == len(frases), (tid, s["f"])
            for x in frases + [s["certo"], s["porque"]]:
                assert x.strip() and len(x) <= 190, (tid, x)
                assert not proibido.search(x), (tid, x)
            assert s["certo"] not in s["v"], (tid, s["certo"])
        out[tid] = [{k: s[k] for k in ("v", "f", "certo", "porque")} for s in lista]
    return out


def js(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def lousa(dicas, nome):
    """Texto do quadro-negro: um mnemônico do setor em até 5 linhas curtas."""
    if not dicas:
        return nome.upper(), ["Boas-vindas à aula."]
    dica = min(dicas, key=len)
    titulo, _, resto = dica.partition(": ")
    palavras, linhas, atual = resto.split(), [], ""
    for p in palavras:
        if len(atual) + len(p) + 1 > 30:
            linhas.append(atual.strip())
            atual = ""
        atual += p + " "
    if atual.strip():
        linhas.append(atual.strip())
    if len(linhas) > 5:
        linhas = linhas[:5]
        linhas[-1] = linhas[-1].rstrip(".,;") + "…"
    return titulo.upper()[:34], linhas


# ───────────────────────── montagem ─────────────────────────
def personagens(novo):
    """Personagens com acabamento melhor (personagens.js): esqueleto com coluna, punhos e tornozelos; mãos relaxadas;
    malha subdividida de perto; costuras de pele sem linha; respiração; e a animação nova de andar, parar e gesticular."""
    src = open(os.path.join(AQUI, "personagens.js"), encoding="utf-8").read()
    partes = dict(re.findall(r"//@@(\w+)\n(.*?)(?=//@@)", src, re.S))
    sa_a = novo.index("function SA(E,s,X,AA){")
    sa_b = novo.index("const fA=new u.Vector3,FA=", sa_a)
    novo = novo[:sa_a] + partes["SA"].strip() + novo[sa_b:]
    for velho, nv in [
        ("const LA=$.buffer", partes["topo"] + "const LA=$.buffer"),
        ("huMolda(E,KA[E]),", "huMolda(E,KA[E]),huManga(E,KA[E]),"),
        # dedos relaxados
        ("const eA=Z(kA.n),OA=lA(eA,s),zA=eA.i[AA].length?eA.i[AA]:null;",
         'const eA=Z(kA.n),OA=lA(eA,s),zA=eA.i[AA].length?eA.i[AA]:null;kA.n==="mao"&&huDedos(OA);'),
        ("function Q({L:E,M:s,os:X},AA,V){", "function Q({L:E,M:s,os:X},AA,V,huSub){const HJ=huJ(X),HF=Math.random()*255|0;"),
        ("}let j=0;for(const kA of PA){const eA=new Int32Array(kA.n).fill(-1);",
         "}B=huRefina(PA,huSub);let j=0;for(const kA of PA){const eA=new Int32Array(kA.n).fill(-1);"),
        ("w:new Uint8Array(j*4)}", "w:new Uint8Array(j*4),re:new Uint8Array(j*4)}"),
        ("V&&V(QA,q,VA,gB,_A/255),c.p.set(QA,pA*3);", "huW(VA,gB,_A/255,QA,HJ);V&&V(QA,q,VA,gB,_A/255,HB,HW),c.p.set(QA,pA*3);"),
        ("c.s[pA*4]=VA,c.s[pA*4+1]=gB,c.w[pA*4]=255-_A,c.w[pA*4+1]=_A}",
         "c.s.set(HB,pA*4);{const w1=Math.round(HW[1]*255),w2=Math.round(HW[2]*255),w3=Math.round(HW[3]*255);"
         "c.w[pA*4]=255-w1-w2-w3,c.w[pA*4+1]=w1,c.w[pA*4+2]=w2,c.w[pA*4+3]=w3}"
         "c.re[pA*4]=Math.round(huRes(QA,HJ)*255),c.re[pA*4+1]=HF}"),
        ('cA("aC2",c.c2,4,!0),', 'cA("aC2",c.c2,4,!0),cA("aRe",c.re,4,!0),'),
        # esqueleto: 5 ossos novos no fim (os índices antigos não mudam); HO é a ordem pai antes de filho
        ('h=["raiz","corpo","cabeca","olhos","be","cote","bd","cotd","pe","joe","pd","jod"],EA=[-1,0,1,2,1,4,1,6,0,8,0,10]',
         'h=["raiz","corpo","cabeca","olhos","be","cote","bd","cotd","pe","joe","pd","jod","peito","pue","pud","toe","tod"],'
         'EA=[-1,0,12,2,12,4,12,6,0,8,0,10,1,5,7,9,11],HO=[0,1,12,2,3,4,5,13,6,7,14,8,9,15,10,11,16]'),
        ("h.forEach((j,c)=>{const J=new u.Matrix4().makeRotationFromEuler(new u.Euler(...X[j]||[0,0,0])),[o,e,QA]=G[c],",
         "HO.forEach(c=>{const j=h[c],J=new u.Matrix4().makeRotationFromEuler(new u.Euler(...X[j]||[0,0,0])),[o,e,QA]=G[c],"),
        ("h.forEach((j,c)=>{const J=new u.Matrix4().makeRotationFromEuler(new u.Euler(...X[j]||[0,0,0]));J.setPosition(...G[c]);",
         "HO.forEach(c=>{const j=h[c],J=new u.Matrix4().makeRotationFromEuler(new u.Euler(...X[j]||[0,0,0]));J.setPosition(...G[c]);"),
        # boneco parado (sentado, deitado): cada ponto segue até 4 ossos
        ("(j,c,J,o,e)=>{FA.fromArray(j).applyMatrix4(v[o]),fA.fromArray(j).applyMatrix4(v[J]).lerp(FA,e),P.fromArray(c).transformDirection(v[e>.5?o:J]),fA.toArray(j),P.toArray(c)}",
         "(j,c,J,o,e,b4,w4)=>{fA.set(0,0,0);let mx=-1,bi=0;for(let i=0;i<4;i++){if(!w4[i])continue;FA.fromArray(j).applyMatrix4(v[b4[i]]);"
         "fA.addScaledVector(FA,w4[i]);w4[i]>mx&&(mx=w4[i],bi=b4[i])}P.fromArray(c).transformDirection(v[bi]),fA.toArray(j),P.toArray(c)}"),
        # de perto (o próprio jogador e o retrato), a malha é subdividida
        ("V||(V=Q(s,X),", "V||(V=Q(s,X,void 0,HS),"),
        ("X=E.npc&&!E.perto?1:0,AA=JSON.stringify([s.L,s.M,X]);",
         "X=E.npc&&!E.perto?1:0,HS=!E.npc&&window.__huSub!==0?1:0,AA=JSON.stringify([s.L,s.M,X,HS]);"),
        ("malha:v},E.h&&", "malha:v,peito:B[12],pue:B[13],pud:B[14],toe:B[15],tod:B[16]},E.h&&"),
        # respiração no shader (vale também para quem está sentado ou deitado, que não tem esqueleto)
        ("s.uniforms.pelos={value:H},",
         's.uniforms.pelos={value:H},s.uniforms.huT=HT,s.vertexShader=s.vertexShader.replace("#include <common>",`#include <common>\n'
         'attribute vec4 aRe;\nuniform float huT;`).replace("#include <begin_vertex>",`#include <begin_vertex>\n'
         'transformed+=objectNormal*aRe.x*sin(huT*1.45+aRe.y*6.2832)*.0045;`),'),
        ('E.customProgramCacheKey=()=>"gente2"', 'E.customProgramCacheKey=()=>"gente3"'),
        # textura do rosto e das roupas mais nítida vista de lado (Full HD)
        ("X.flipY=!1,X.anisotropy=4,", "X.flipY=!1,X.anisotropy=8,"),
        # crachá um pouco mais à frente: com a malha lisa e a respiração, a blusa atravessava o crachá
        ('oA("cracha","#f7f8f8",{r:.35,em:E.jaleco?.016:.004})', 'oA("cracha","#f7f8f8",{r:.35,em:E.jaleco?.02:.011})'),
    ]:
        assert novo.count(velho) == 1, velho[:70]
        novo = novo.replace(velho, nv)
    return novo


FALAS_RECEPCAO = [
    "Bom plantão! Os pacientes de hoje já estão nos setores.",
    "Classificação de risco: vermelho é atendimento imediato; laranja, em até 10 minutos.",
    "Na classificação de risco, amarelo é em até 60 minutos, verde em até 120 e azul em até 240.",
    "Dor torácica na chegada: o ECG sai em até 10 minutos.",
    "Procurando um setor? O mapa no canto da tela leva você até lá.",
    "Higiene das mãos nos cinco momentos, em todo atendimento.",
    "Notificação compulsória imediata: em até 24 horas.",
]


def acabamento(texto):
    """Acertos de acabamento achados na revisão visual dos setores."""
    # painel de TV visto por trás era um bloco preto: ganha tampa clara com friso na cor do setor
    velho = 'painel:(o,a)=>{o.box(0,1.25,0,1.75,1.15,.07,"#101a2b",{r:.04,m:"liso"}),'
    assert texto.count(velho) == 1, "painel"
    texto = texto.replace(velho, velho + 'o.box(0,1.25,-.045,1.72,1.12,.03,"#e3e8ed",{r:.035,m:"liso"}),o.box(0,.74,-.06,1.6,.03,.01,a.cor),')
    # setor da faculdade cheio (leitos extras no centro): o posto sai, mas o quadro de vidro da parede fica
    velho = "if(!j){let da;ma.at(0,0,7.6,0,()=>{da=BE[w.centro](ma,w)}),ea.obst.push([0,7.6,da[0],da[1]])}"
    assert texto.count(velho) == 1, "centro do setor"
    texto = texto.replace(velho, velho + "else if(/^cu/.test(w.centro))ma.at(0,0,7.6,0,()=>BE[w.centro](ma,{...w,soQuadro:1}));")
    # lençol aceita o relevo do corpo (alt): onde joelho, pé ou mão ficariam acima do pano, ele sobe por cima
    velho = "grav:B=0,y:v=0}={}){const n=(j,c)=>{"
    assert texto.count(velho) == 1, "lençol"
    texto = texto.replace(velho, "grav:B=0,y:v=0,alt:ZZ=null}={}){const n=(j,c)=>{")
    velho = "const eA=e-V;let OA=Math.sign(J)*Math.min(e,V+.012);return eA>0"
    assert texto.count(velho) == 1, "lençol 2"
    texto = texto.replace(velho, "const eA=e-V;let OA=Math.sign(J)*Math.min(e,V+.012);ZZ&&eA<=0&&(kA=Math.max(kA,ZZ(OA,o)-v-.012));ZZ&&j>.999&&(kA=-.13);return eA>0")
    # tela de transição ("Bom plantão", elevador, ir para um setor): cartão central com marca, título e barra de progresso
    css = ("#fade{flex-direction:column;font:400 16px var(--T);color:#fff;background:radial-gradient(120% 90% at 50% 0%,#1f4296 0%,#122a68 48%,#0a1838 100%)}"
           "#fade::before{content:'';position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px);background-size:44px 44px;"
           "-webkit-mask-image:radial-gradient(60% 55% at 50% 50%,#000,transparent);mask-image:radial-gradient(60% 55% at 50% 50%,#000,transparent)}"
           ".hu-ld{position:relative;display:flex;flex-direction:column;align-items:center;padding:0 24px;max-width:620px;opacity:0;transform:translateY(10px);transition:opacity .35s,transform .5s cubic-bezier(.2,.7,.2,1)}"
           "#fade.on .hu-ld{opacity:1;transform:none}"
           ".hu-ld-m{width:56px;height:56px;margin-bottom:24px;filter:drop-shadow(0 10px 28px rgba(56,208,230,.35))}"
           ".hu-ld-m rect{fill:rgba(255,255,255,.07);stroke:rgba(255,255,255,.22);stroke-width:1.5}.hu-ld-m path{fill:#38d0e6}"
           ".hu-ld-s{font:600 12px/1.4 var(--T);letter-spacing:.2em;text-transform:uppercase;color:#a9bde0;margin-bottom:10px}"
           ".hu-ld-t{font:700 clamp(28px,5.2vw,46px)/1.12 var(--T);color:#fff;text-wrap:balance}"
           ".hu-ld-b{width:200px;height:3px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden;margin-top:28px}"
           ".hu-ld-b i{display:block;width:40%;height:100%;border-radius:3px;background:linear-gradient(90deg,#38d0e6,#e8cd86);animation:huLd 1.15s ease-in-out infinite}"
           "@keyframes huLd{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}"
           "#fade .hu-ld .hu-carr{margin-top:12px;font:500 13px var(--T);letter-spacing:.03em;color:#a9bde0;opacity:1;animation:none}"
           "#fade .hu-tenta{font-size:15px}"
           "@media (prefers-reduced-motion:reduce){.hu-ld{transition:none}.hu-ld-b i{animation-duration:2.6s}}")
    assert texto.count("#fade.on{opacity:1}") == 1, "fade css"
    texto = texto.replace("#fade.on{opacity:1}", "#fade.on{opacity:1}" + css)
    # placa de parede das salas do 4º andar: o rótulo do tema ficava por cima dela, e o nome da sala já está no letreiro da porta
    velho = "o.box(0,3.12,.2,5.6,.96,.24,'#5e3b25',{m:'liso'});f.poe(local(o,0,3.12,.33),5.4,.9,a)"
    assert texto.count(velho) == 1, "placa do 4º andar"
    texto = texto.replace(velho, "void a")
    return texto


def recepcao(texto):
    """Quem atende nos balcões de recepção também fala, num balão como o dos pacientes."""
    velho = "o.at(0,.0,-.32,0,()=>X.gente().sentada(o,X.He(X.Ne.PELES),['#1f7a8c','#7a5bb8','#2f6fc4'][i%3],X.He(X.Ne.CAB)))"
    assert texto.count(velho) == 1, "balcão de recepção"
    novo = (velho + ";{const e=o.top.elements,y=1.5,z=-.32,F=window.__huRecepF,L=window.__huRecep||(window.__huRecep=[]);"
            "L.push({tm:{pq:F[(L.length+(window.__huRecepN=(window.__huRecepN||0)+1))%F.length],huB:[e[4]*y+e[8]*z+e[12],e[5]*y+e[9]*z+e[13],e[6]*y+e[10]*z+e[14]]}})}")
    novo = novo.replace("['#1f7a8c','#7a5bb8','#2f6fc4'][i%3],X.He(X.Ne.CAB))", "'#2b3550',X.He(X.Ne.CAB),{recep:1,fem:Math.random()<.7})")
    assert "recep:1" in novo, "atendente"
    texto = texto.replace(velho, novo)  # atendente com roupa social de recepção (tailleur ou terno)
    velho = "H.clear(),P.length=0,r.est=[],"
    assert texto.count(velho) == 1, "troca de andar"
    texto = texto.replace(velho, "H.clear(),P.length=0,window.__huRecep=[],r.est=[],")
    texto = texto.replace("<script", "<script>window.__huRecepF=" + json.dumps(FALAS_RECEPCAO, ensure_ascii=False) + ";</script><script", 1)
    return texto



def desempenho(novo):
    """Vidros e outros materiais transparentes de dois lados: o three.js desenha cada um duas vezes
    e marca o material como alterado a cada quadro, o que o obriga a refazer a escolha de shader
    de dezenas de objetos por quadro. Desenhar numa passada só tira esse custo (a diferença visual
    em vidro fino é imperceptível)."""
    a = "X.transparent===!0&&X.side===Wo&&X.forceSinglePass===!1?"
    assert novo.count(a) == 1, "trecho do three.js para vidros mudou"
    return novo.replace(a, "!1?")


def rocketbox(novo):
    """Personagens realistas (rocketbox.js + app/hospital/gente/pacote.js, Microsoft Rocketbox, MIT): substituem os
    bonecos de peças. Sem o pacote (ou com ?rb=0 no endereço), volta o boneco antigo."""
    rb = open(os.path.join(AQUI, "rocketbox.js"), encoding="utf-8").read()
    velho = "return{limpa:()=>{b.forEach(E=>E.solta()),b.clear()},avatar:aA,anda:SA,"
    assert novo.count(velho) == 1
    nv = ("const RBX=window.__huRB&&window.__huRB(u,{Cg:MA,HUP,lencol:t,old:{avatar:aA,anda:SA,paciente:a,sentada:K,empe:huPe}});window.__huRBX=RBX;"
          "return{limpa:()=>{b.forEach(E=>E.solta()),b.clear()},avatar:RBX?RBX.avatar:aA,anda:RBX?RBX.anda:SA,")
    novo = novo.replace(velho, nv)
    velho = "paciente:a,sentada:K,empe:huPe,"
    assert novo.count(velho) == 1
    novo = novo.replace(velho, "paciente:RBX?RBX.paciente:a,sentada:RBX?RBX.sentada:K,empe:RBX?RBX.empe:huPe,")
    return rb + "\n" + novo


def main():
    modelo = os.path.join(AQUI, "modelo.html.gz")
    base = gzip.open(modelo, "rt", encoding="utf-8").read()
    L = base.split("\n")
    temas_por_id = {t["id"]: t for t in json.load(open(os.path.join(DATA, "temas.json"), encoding="utf-8"))}
    wc = montar_temas()
    # objeto 3D de cada tema (simbolos.py): o modelo escolhia por palavra do título e errava
    from simbolos import SIMBOLOS
    faltam = [t["n"] for t in wc if t["n"] not in SIMBOLOS]
    assert not faltam, f"tema sem objeto em simbolos.py: {faltam}"
    for t in wc:
        t["simb"] = SIMBOLOS[t["n"]]
    _ei = base[base.index("Ei={"):base.index("RP=Object.keys(Ei)")]
    _vazios = {"dna", "onda", "xicara", "escova"}
    for nome in set(SIMBOLOS.values()):
        assert re.search(r"[{,}]\s*" + nome + r"\(o[,)]", _ei) and nome not in _vazios, f"objeto inexistente ou vazio: {nome}"
    # paciente com a queixa típica (queixas.py) no lugar do objeto, nos temas clínicos
    from queixas import QUEIXAS
    from perfil import PERFIL
    from posturas import POSTURA, POSTURA_CRIANCA, OXIGENIO, DESLOCA
    import zlib
    ANGULOS = json.load(open(os.path.join(AQUI, "posturas_angulos.json"), encoding="utf-8"))
    assert not set(POSTURA) - set(QUEIXAS), f"postura de tema sem paciente: {set(POSTURA) - set(QUEIXAS)}"
    import verifica_perfil
    _ep = verifica_perfil.erros()
    assert not _ep, "perfil do paciente não bate com o tema: " + "; ".join(_ep[:5])
    ids = {t["n"] for t in wc}
    assert not set(QUEIXAS) - ids, f"queixa de tema inexistente: {set(QUEIXAS) - ids}"
    for t in wc:
        if t["n"] in QUEIXAS:
            t["pq"] = QUEIXAS[t["n"]]
            if PERFIL.get(t["n"]):
                t["pp"] = PERFIL[t["n"]]
            q = QUEIXAS[t["n"]]
            if re.match(r"(Meu|Minha) bebê", q):
                t["pk"] = "bb"  # acompanhante com o bebê no colo
            elif re.match(r"(Meu filho|Minha filha|Ela caiu do sofá)", q):
                t["pk"] = "cri"  # criança sentada ao lado de quem fala
            # postura do paciente conforme a queixa (posturas.py): sentado, em pé ou deitado na maca
            po = POSTURA.get(t["n"]) or ("segura" if t.get("pk") == "bb" else "colo")
            if po == "rot":  # consulta de rotina: celular, livro, tablet ou mãos no colo, fixo por tema
                po = ["celular", "livro", "tablet", "celular", "colo2", "livro"][zlib.crc32(t["n"].encode()) % 6]
            assert po in ANGULOS or po in ("maca", "maca_acomp", "maca_cri", "maca_sent", "berco"), po
            t["po"] = po
            if t["n"] in POSTURA_CRIANCA:
                t["pc"] = POSTURA_CRIANCA[t["n"]]
            if t["n"] in OXIGENIO:
                t["o2"] = 1
            if t["n"] in DESLOCA:
                t["mx"] = DESLOCA[t["n"]]

    # 1) título
    L[1] = re.sub(r"<title>.*?</title>", f"<title>{S.NOME_LONGO} · MedConduta</title>", L[1], count=1)

    # 2) faculdade: mantém o bloco UNI (ícones, móveis e lousas) e troca os dois andares
    i_uni = next(i for i, l in enumerate(L) if l.startswith("const UNI=(()=>{"))
    i_fim_uni = next(i for i in range(i_uni, len(L)) if L[i].startswith("return{icones,simbolos,moveis,tamanhos,centros}})();"))
    # quadro de vidro pequeno, com moldura e pés de alumínio, encostado na parede da entrada, com piloto azul, vermelho e amarelo (no lugar da lousa da sala de aula)
    L[i_fim_uni] = (
        "const vidroDes=(t,l)=>(g,w,h)=>{const F='\"Saira Semi Condensed\",sans-serif';g.fillStyle='#f3f8fa';g.fillRect(0,0,w,h);"
        "g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.moveTo(w*.55,0);g.lineTo(w*.72,0);g.lineTo(w*.42,h);g.lineTo(w*.25,h);g.fill();"
        "g.textBaseline='middle';g.textAlign='left';let n=60;do{g.font=`700 ${n}px ${F}`;n-=2}while(g.measureText(t).width>w-80);"
        "const tw=g.measureText(t).width;g.fillStyle='rgba(242,194,48,.55)';g.fillRect(34,62,tw+12,28);g.fillStyle='#cf2f2f';g.fillText(t,40,56);"
        "l.forEach((x,i)=>{let k=48;g.fillStyle='#1d58b8';do{g.font=`600 ${k}px ${F}`;k-=2}while(g.measureText(x).width>w-110);"
        "const y=140+i*(h-170)/Math.max(5,l.length);g.fillText(x,70,y);g.fillStyle='#e8b820';g.beginPath();g.arc(46,y,9,0,7);g.fill()})};\n"
        "const vidro=(ch,t,l)=>(o,w,{X,quadro})=>{const r=w.soQuadro?null:X.BE.posto(o,w);o.at(-9.6,0,6.2,PI,()=>{"
        "o.box(0,1.55,.05,1.58,.98,.02,'#e9f3f6',{m:'liso',r:.008});"
        "for(const sx of[-1,1]){o.box(sx*.84,1.04,.06,.035,2.08,.035,'#c3ccd4',{m:'metal'});o.box(sx*.84,.025,.06,.06,.05,.5,'#9aa6b0',{m:'metal'})}"  # pés de alumínio: quadro móvel encostado na parede

        "for(const sy of[-1,1])o.box(0,1.55+sy*.5,.06,1.72,.03,.03,'#c3ccd4',{m:'metal'});"
        "o.box(0,1.02,.09,1.0,.025,.08,'#c3ccd4',{m:'metal'});"
        "['#1d58b8','#cf2f2f','#e8b820'].forEach((c,i)=>{o.box(-.3+i*.15,1.047,.09,.12,.024,.024,'#f2f2f2');o.box(-.25+i*.15,1.047,.09,.03,.026,.026,c)});"
        "quadro(o,0,1.55,.064,1.5,.9,ch,900,540,vidroDes(t,l))});return r};\n"
        "return{icones,simbolos,moveis,tamanhos,centros,turma,vidro}})();"
    )
    i_corr = next(i for i, l in enumerate(L) if l.startswith("window.__vdnCorr="))
    andares_js = []
    for nome, sub, cor, cor2, salas in S.FACULDADE:
        centros, setores_js = [], []
        for k, (sid, sn, sd, scor, icone, ids, eq) in enumerate(salas):
            dicas = dicas_do_setor(ids, temas_por_id)
            tit, linhas = lousa(dicas, sn)
            centros.append(f"c{sid}:UNI.vidro('c{sid}',{js(tit)},{js(linhas)})")
            resp, fala, cols = eq
            setores_js.append({
                "id": sid, "n": sn, "d": sd, "cor": scor, "icone": icone,
                "piso": ["madeira", "vinil", "tapete"][k % 3],
                # sem sala de aula no meio dos pacientes: no centro fica um posto de atendimento, e a dica vai num quadro de vidro na parede
                "A": [["leitoSoro", "mesa", "leitoMon"], ["leitoMon", "mesa", "leitoSoro"], ["mesa", "leitoSoro", "leitoMon"]][k % 3],  # estante e painel de costas viravam blocos no meio da sala
                "I": ["mesa"], "centro": f"c{sid}",
                "equipe": {"m": pessoa(resp), "fala": fala,
                           "eq": [pessoa(c, dicas[(j + 1) % len(dicas)] if dicas else None) for j, c in enumerate(cols)]},
            })
        cartazes = []
        for sid, sn, sd, scor, icone, ids, eq in salas[:6]:
            cartazes.append([sn, sd.split(",")[0][:34], icone, scor])
        tema = {"cor": cor, "cor2": cor2, "piso": "#ece7da", "pinta": "#d8cfba", "parede": "#fbf9f2", "barra": "#d9e8dc",
                "metal": "#c3ccd4", "mad": "#c9a274", "navy": "#173a2c" if cor == "#2f7d5b" else "#3a1620", "adm": 0, "uni": 1}
        andares_js.append(
            f"__vdnAndares.push({{nome:{js(nome)},sub:{js(sub)},tema:{js(tema)},icones:{{...UNI.icones,relogioU:(g,s)=>{{g.lineWidth=s*.09;g.strokeStyle=g.fillStyle;g.beginPath();g.arc(0,0,s*.38,0,7);g.stroke();g.beginPath();g.moveTo(0,-s*.22);g.lineTo(0,0);g.lineTo(s*.17,s*.1);g.stroke()}}}},simbolos:UNI.simbolos,moveis:UNI.moveis,tamanhos:UNI.tamanhos,\n"
            f"centros:{{...UNI.centros,{','.join(centros)}}},corredor:(o,{{pos,M,X}})=>{{pos(-11,0,2.7,1.7,0,o=>M.balcao(o,4.4,{js(cor)},'#c9a274',2));\n"
            " for(const[x,z,r]of[[-28,-1.1,0],[-28,1.1,Math.PI]])pos(x,z,1.5,.45,r,o=>M.longarina(o,5,'#c77a1f',.5));\n"
            " for(const x of[-18.5,18.5])pos(x,0,1.2,.3,Math.PI/2,o=>{M.estante(o,2.3,1.7,x>0?3:0);o.at(0,0,-.36,Math.PI,()=>M.estante(o,2.3,1.7,5))});\n"
            " for(const s of[-1,1])pos(29,s*1.05,1.4,.5,s>0?Math.PI:0,o=>X.Pa.sofa(o,'#3f74b8',2.4))},"
            f"cartazes:{js(cartazes)},falas:{js(S.FALAS_FACULDADE)},\nsetores:{js(setores_js)},\ntemas:[]}});\n"
        )
    L[i_fim_uni + 1:i_corr] = ["/* andares da Faculdade de Medicina (gerado por ferramentas/hospital-universitario/montar.py) */"] + andares_js
    # extensões do conteúdo de enfermagem: vazias
    for i, l in enumerate(L):
        for nome in ("__vdnCorr", "__vdnMais", "__vdnNovos", "__vdnLimpa", "__vdnDica"):
            if l.startswith(f"window.{nome}="):
                L[i] = f"window.{nome}=[];"

    texto = "\n".join(L)

    # 3) app: temas, setores, nomes dos andares, chave do salvo, capa
    a = texto.index("var wc=[")
    b = texto.index(";var wo=[", a)
    texto = texto[:a] + "var wc=" + js(wc) + texto[b:]
    a = texto.index("var wo=[")
    b = texto.index("];var ke=Array.isArray", a) + 1
    wo = []
    andar_de = {}
    ordem_ids = list(S.SETORES)
    for k, sid in enumerate(ordem_ids):
        andar_de[sid] = 0 if k < 8 else 1 if k < 16 else 2 if k < 24 else 3
    for sid, (n, d, ids, _) in S.SETORES.items():
        wo.append({"id": sid, "n": n, "a": andar_de[sid], "d": d, "f": ids})
    texto = texto[:a] + "var wo=" + js(wo) + texto[b:]
    velhos = '["1º andar · Emergência e portas abertas","2º andar · Mulher, criança e infecções","3º andar · Internação, UTI e cirurgia","4º andar · Administração, leis e Conselho"]'
    assert velhos in texto
    texto = texto.replace(velhos, js([f"{a} · {b}" for a, b in S.ANDARES]), 1)
    texto = texto.replace('$u="hospital3d.v1"', f'$u="{CHAVE_SALVO}"').replace("'hospital3d.v1'", f"'{CHAVE_SALVO}'")
    capa_velha = 'questões para as provas do Cofen e do Coren-SP. No alto fica a Casa de Nabu, a nossa universidade.'
    assert capa_velha in texto
    texto = texto.replace(capa_velha, "questões da sua plataforma, para a SES-PE e o ENAMED. Os pacientes procurarão atendimento, o mentor acompanha o que você precisa estudar hoje e, nos andares superiores, fica a Faculdade de Medicina.")
    texto = texto.replace("Atravesse o portão e aprenda em cada sala.", "Boas-vindas ao seu hospital universitário.")
    texto = texto.replace("`<span>Chamado em ${ie(Vo[a.tm.sec].n)}: ${ie(a.tm.t)}</span>",
                          "`<span>Paciente aguardando atendimento em ${ie(Vo[a.tm.sec].n)}: ${ie(a.tm.t)}</span>")
    texto = texto.replace('"Certo ou Errado (estilo Quadrix)"', '"Certo ou Errado"').replace("É assim que a Quadrix conta.", "")
    # prática de dimensionamento de enfermagem sai dos setores
    texto = texto.replace('{id:"dim",n:"Quantas pessoas no plantão?",sec:["adm","uti","cli"]',
                          '{id:"dim",n:"Quantas pessoas no plantão?",sec:[]')
    texto = texto.replace('{id:"gotas",n:"Gotejamento na câmara",sec:["far","pro","cli"]',
                          '{id:"gotas",n:"Gotejamento na câmara",sec:[]')
    texto = texto.replace('{id:"lixo",n:"Cada resíduo no seu lugar",sec:["tra","cme","vac"]',
                          '{id:"lixo",n:"Cada resíduo no seu lugar",sec:["sci"]')
    # CME vira sala de anestesia: tira as autoclaves
    texto = re.sub(r'cme:\{cor:"#4c7f94",piso:"epoxi",A:\[[^\]]*\]', 'cme:{cor:"#4c7f94",piso:"epoxi",A:["maca","carro","leitoMon","painel"]', texto, count=1)
    # nome do hospital (sem mexer no identificador __vdnIshtar)
    texto = texto.replace('<p class="fonte">Folha de origem: ${ie(a.n)}</p>', '<p class="fonte">Da sua plataforma MedConduta · ${ie(a.cat||"")}</p>')
    texto = texto.replace("ISHTAR DA BABILÔNIA", S.NOME.upper())
    texto = re.sub(r"(?<!__vdn)Ishtar da Babilônia", S.NOME, texto)
    texto = re.sub(r"(?<!__vdn)(?<![A-Za-z_])Ishtar\b", S.NOME, texto)

    # 4) camada de jogo: equipe, mentora, falas
    equipe = {}
    for sid, (n, d, ids, (resp, fala, cols)) in S.SETORES.items():
        dicas = dicas_do_setor(ids, temas_por_id)
        equipe[sid] = {"m": pessoa(resp), "fala": fala,
                       "eq": [pessoa(c, dicas[j % len(dicas)] if dicas else "Vamos estudar juntos.") for j, c in enumerate(cols)]}
    a = texto.index("const EQ={\n")
    b = texto.index("\n};\nconst PELES=", a) + 3
    texto = texto[:a] + "const EQ=" + js(equipe) + ";" + texto[b:]
    texto = texto.replace("const LUX={n:'Madrinha Pablo Vittar',p:'Sua mentora',u:'#8b5cf6'};", "const LUX=" + js(S.MENTORA) + ";")
    texto = re.sub(r"const FESTA=\[[^\]]*\];", "const FESTA=" + js(S.FESTA) + ";", texto, count=1)
    texto = re.sub(r"const COLO=\[[^\]]*\];", "const COLO=" + js(S.COLO) + ";", texto, count=1)
    texto = re.sub(r"const OI=\[[^\]]*\];", "const OI=" + js(S.OI) + ";", texto, count=1)
    texto = re.sub(r"const OI4=\[[^\]]*\],OIV=\[[^\]]*\];", "const OI4=" + js(S.OI4) + ",OIV=" + js(S.OIV) + ";", texto, count=1)
    texto = texto.replace("Madrinha Pablo Vittar", S.MENTORA["n"]).replace("Pablo Vittar", S.MENTORA["n"])
    texto = texto.replace("<small>Madrinha</small>", "<small>Sua mentora</small>").replace("A madrinha ", "A mentora ").replace("a madrinha ", "a mentora ").replace("a madrinha'", "a mentora'")
    texto = texto.replace("Hoje você será a enfermeira circulante.", "Hoje você participa como residente do campo.")
    texto = texto.replace("Você é a enfermeira circulante: vai acompanhar", "Você participa como residente de cirurgia e vai acompanhar")

    # interior tecnológico: sem leões, estrelas, tijolo azul nem ameias (pedido do Guilherme)
    a = texto.index("window.__vdnIshtar=(()=>{")
    b = texto.index("})();", a) + 5
    texto = texto[:b] + "\n" + open(os.path.join(AQUI, "tecnologico.js"), encoding="utf-8").read() + texto[b:]
    a = texto.index("med=(x,y,q)=>{for(const[a,c]of[[1,IS.COR.ouro]")
    b = texto.index("};", a) + 2
    texto = texto[:a] + ("med=(x,y,q)=>{g.fillStyle=IS.COR.fundo;g.beginPath();g.arc(x,y,q,0,7);g.fill();g.strokeStyle=IS.COR.ouro;g.lineWidth=q*.045;"
        "for(const a of[.94,.68]){g.beginPath();g.arc(x,y,q*a,0,7);g.stroke()}for(let i=0;i<12;i++){const a=i*PI/6;g.fillStyle=IS.COR.turq;g.beginPath();"
        "g.arc(x+Math.cos(a)*q*.81,y+Math.sin(a)*q*.81,q*.035,0,7);g.fill()}IS.astro(g,x,y,q*.42,IS.COR.claro)};") + texto[b:]
    for velho, novo in [
        ("for(const s of[-1,1])for(let k=-3;k<=3;k++){o.box(k*.5,3.36,s*.72,.3,.18,.2,IS.COR.lapis,{m:'liso'});o.box(k*.5,3.5,s*.72,.15,.12,.2,IS.COR.ouro,{m:'liso'})}",
         "for(const s of[-1,1]){o.box(0,3.36,s*.72,3.5,.14,.2,'#1b2632',{m:'liso'});o.box(0,3.36,s*.83,3.3,.04,.02,IS.COR.ouro,{m:'luz'})}"),
        ("for(let k=0;k<4;k++){o.box(d*(3.7+k*2.05),2.77,0,.62,.22,.2,'#1d419c',{m:'liso'});o.box(d*(3.7+k*2.05),2.95,0,.32,.14,.2,'#dba83c',{m:'liso'})}",
         "o.box(d*6.85,2.76,0,8.1,.1,.18,'#1b2632',{m:'liso'});for(const z of[-1,1])o.box(d*6.85,2.76,z*.1,8.1,.035,.02,cor,{m:'luz'});"),
        ("g.fillStyle='#122a68';g.fillRect(0,0,W,H);g.strokeStyle='#dba83c';g.lineWidth=8;g.strokeRect(7,7,W-14,H-14);",
         "g.fillStyle='#0d2338';g.fillRect(0,0,W,H);g.strokeStyle='#38d0e6';g.lineWidth=8;g.strokeRect(7,7,W-14,H-14);"),
    ]:
        assert texto.count(velho) == 1, velho[:60]
        texto = texto.replace(velho, novo)
    texto = texto.replace("Desenho nosso, inspirado no Portão de Dr. Luís Silva (tijolo azul esmaltado, leões em relevo, rosetas e estrela de oito pontas).",
                          "Por fora e por dentro, o visual é de hospital universitário moderno (fachada.js e tecnologico.js).")

    # 4º andar e placas dos andares: textos de medicina (o modelo trazia Cofen/enfermagem) e metais prateados
    for velho, novo in [
        ("const cadm=[['Lei 7.498/1986','exercício da enfermagem','livro','#6a2f3c'],['Decreto 94.406/1987','regulamenta a lei','livro','#23365c'],['Lei 5.905/1973','cria o Cofen e os Corens','predio','#1c3f66'],['Código de Ética','Res. Cofen 564/2017','balanca','#4a2d5e'],['Fiscalização','orientar, prevenir e corrigir','lupa','#1f4f6e'],['Processo de Enfermagem','Res. Cofen 736/2024','chapeu','#7c4a34']];",
         "const cadm=[['Constituição de 1988','saúde, direito de todos e dever do Estado','livro','#1c3f66'],['Lei 8.080/1990','Lei Orgânica da Saúde','livro','#23365c'],['Lei 8.142/1990','participação social e financiamento','predio','#2f5f6e'],['Código de Ética Médica','Resolução CFM 2.217/2018','balanca','#4a2d5e'],['Vigilância','notificar, investigar e controlar','lupa','#1f4f6e'],['Medicina baseada em evidências','pergunta, busca e leitura crítica','chapeu','#2e5f4a']];"),
        ("const txt={sis:['PLENÁRIO','Sistema Cofen e Corens'],eti:['SALA DE JULGAMENTO','Código de Ética e processo ético'],lei:['BIBLIOTECA DE NORMAS','Leis, decretos e resoluções'],fis:['CENTRAL DE FISCALIZAÇÃO','Da denúncia à inspeção'],adm:['GERÊNCIA DE ENFERMAGEM','Dimensionamento, qualidade e segurança'],epi:['SALA DE SITUAÇÃO','Notificar, investigar e controlar'],esc:['SALA DE AULA','Processo, teorias, história e pesquisa']}[id];",
         "const txt={sis:['SAÚDE DO TRABALHADOR','Nexo, notificação e prevenção'],eti:['COMISSÃO DE ÉTICA MÉDICA','Código de Ética Médica e bioética'],lei:['BIBLIOTECA DO SUS','Leis 8.080 e 8.142 e a história do SUS'],fis:['MEDICINA LEGAL','Lesões, documentos e perícia'],adm:['GESTÃO DO SUS','Financiamento, regionalização e políticas'],epi:['SALA DE SITUAÇÃO','Notificar, investigar e controlar'],esc:['SALA DE AULA','Estudos, testes diagnósticos e bioestatística']}[id];"),
        ("s:'Emergência e portas abertas'", "s:" + repr(S.ANDARES[0][1])),
        ("s:'Internação, UTI e cirurgia'", "s:" + repr(S.ANDARES[2][1])),
        ("s:'Administração, leis e Conselho'", "s:" + repr(S.ANDARES[3][1])),
    ]:
        assert texto.count(velho) == 1, velho[:60]
        texto = texto.replace(velho, novo)
    texto = texto.replace("metal:'#d2a648'", "metal:'#b8c4cc'").replace("metal:'#c9a24b'", "metal:'#aab6bf'")

    # editor do personagem: corpo, altura, pele do mais claro ao mais escuro, olhos, cortes masculinos e
    # femininos, barba, bigode, batom, óculos, roupa e acessórios (visual.js monta as peças extras)
    a = texto.index("/* Pessoas do hospital:")
    texto = texto[:a] + open(os.path.join(AQUI, "visual.js"), encoding="utf-8").read() + "\n" + texto[a:]
    for velho, novo in [
        ('av:{pele:1,cab:0,cabelo:"longo",uni:0,jaleco:1,oculos:0}',
         'av:{pele:3,cab:0,cabelo:"longo",uni:0,jaleco:1,oculos:0,fem:1,barba:0,bigode:0,batom:0,iris:1,sorriso:1,corpo:1,altura:1,calca:-1,cbarba:-1,sapato:0,esteto:1,touca:0,armacao:0}'),
        ("if(c==='careca')c=fem?'afro':'raspado';", "if(c==='careca')c=o.livre?'nada':fem?'afro':'raspado';"),
        ("if(c==='cacho'&&!fem)c='lateral';if(c==='curto'&&fem)c='chanel';", "if(!o.livre){if(c==='cacho'&&!fem)c='lateral';if(c==='curto'&&fem)c='chanel'}"),
        ("iris=['#5b3a20'", "iris=o.iris||['#5b3a20'"),
        ("lab=fem?mistura(pele,'#c2304a',.5):mistura(pele,'#8e3b34',.38);", "lab=o.batom||(fem?mistura(pele,'#c2304a',.5):mistura(pele,'#8e3b34',.38));"),
        ("if(b===1||b===2)p('barba',mistura(cab,pele,b===1?.14:.5))}", "if(b===1||b===2)p('barba',mistura(cab,pele,b===1?.14:.5));if(o.bigode)p('bigode',mistura(cab,pele,.08))}"),
        ("else{p(c,cab);", "else{if(c!=='nada')p(c,cab);"),
        ("par('sapato',visita?['#7a4b32','#2c3444','#8d94a3'][sorte(3)]:'#f5f6f8')", "par('sapato',visita?['#7a4b32','#2c3444','#8d94a3'][sorte(3)]:(o.sapato||'#f5f6f8'))"),
        ("if(o.oculos)p('oculos','#23293a');", "if(o.oculos)p('oculos',o.armacao||'#23293a');"),
        ("const ch=JSON.stringify([L,fem]);", "const ch=JSON.stringify([L,fem,o.corpo||1]);"),
        ("geo=monta(L,forma(fem),true);", "geo=monta(L,window.__huVisual.larg(forma(fem),o.corpo||1),true);"),
        ("const[,corpo,cabeca,olhos,be,cote,bd,cotd,pe,joe,pd,jod]=bs;", "const[,corpo,cabeca,olhos,be,cote,bd,cotd,pe,joe,pd,jod]=bs;if(o.extra)window.__huVisual.poe(o,cabeca,ga);"),
    ]:
        assert texto.count(velho) == 1, velho
        texto = texto.replace(velho, novo)
    a = texto.index("gb=()=>({pele:Ne.PELES[Oa.av.pele]")
    b = texto.index("});", a) + 2
    texto = texto[:a] + "gb=()=>window.__huVisual.opcoes(Oa.av,Ne)" + texto[b:]
    a = texto.index('o.innerHTML=`<label><h3>Nome no crachá</h3>')
    b = texto.index('<div class="lin"><button class="bt o" data-fecha="1">Pronto</button></div>`', a)
    meio = texto[a:b]
    fim = meio[meio.index('<p class="meta" style="margin-top:14px">'):]
    V = "window.__huVisual"
    cores = lambda k, lista: '${' + V + '.' + lista + '.map((r,s)=>i("' + k + '",s,r,"cor")).join("")}'
    botoes = lambda k, lista: '${' + V + '.' + lista + '.map(([v,n])=>i("' + k + '",v,n,"pl")).join("")}'
    h = lambda titulo, corpo: '<h3>' + titulo + '</h3><div class="lin">' + corpo + '</div>'
    html = ('o.innerHTML=`<label><h3>Nome no crachá</h3><input type="text" maxlength="24" value="${ie(Oa.nome)}"></label><canvas id="pv" width="1" height="1" hidden></canvas>'
        + h('Personagem', '${i("fem",1,"Feminino","pl")}${i("fem",0,"Masculino","pl")}')
        + h('Tom de pele', cores('pele', 'PELES'))
        + h('Corpo', botoes('corpo', 'CORPO')) + h('Altura', botoes('altura', 'ALTURA'))
        + h('Cor dos olhos', cores('iris', 'IRIS'))
        + h('Expressão', '${i("sorriso",1,"Sorrindo","pl")}${i("sorriso",0,"Séria","pl")}')
        + h('Cortes masculinos', botoes('cabelo', 'CORTES_M')) + h('Cortes femininos', botoes('cabelo', 'CORTES_F'))
        + h('Cor do cabelo', cores('cab', 'CAB'))
        + '${e.fem?`' + h('Batom', cores('batom', 'BATOM')) + '`:`'
        + h('Barba e bigode', '${i("barba",0,"Sem barba","pl")}${i("barba",1,"Barba cheia","pl")}${i("barba",2,"Barba rala","pl")}<button class="pl ${e.bigode?"on":""}" data-t="bigode">Bigode</button>') + '`}'
        + h('Óculos', botoes('oculos', 'OCULOS'))
        + '${e.oculos?`' + h('Cor da armação', cores('armacao', 'ARM')) + '`:""}'
        + h('Uniforme', '${Ne.UNI.map((r,s)=>i("uni",s,r,"cor")).join("")}')
        + h('Calça', '${i("calca",-1,"Igual ao uniforme","pl")}' + cores('calca', 'CALCA'))
        + h('Sapato', cores('sapato', 'SAPATO'))
        + h('Acessórios', '<button class="pl ${e.jaleco?"on":""}" data-t="jaleco">Jaleco</button><button class="pl ${e.esteto?"on":""}" data-t="esteto">Estetoscópio</button><button class="pl ${e.touca?"on":""}" data-t="touca">Touca cirúrgica</button>')
        + fim)
    # com os personagens realistas, as peças do editor não se aplicam: no lugar delas, uma galeria dos personagens prontos
    galeria = ('${window.__huRBX?`<h3>Escolha o seu personagem</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px">'
        '${(()=>{const sel=e.rb||gb().rb;return window.__huRBX.galeria().map(g=>`<button data-rb="${g.k}" aria-label="${g.n}" style="padding:0;border:2px solid ${sel===g.k?"#d4a72c":"transparent"};border-radius:10px;background:#eef2f6;overflow:hidden;cursor:pointer;text-align:center;color:#1d2b3a">'
        '<img src="gente/retratos/${g.f}.webp" alt="" loading="lazy" style="display:block;width:100%;aspect-ratio:4/5;object-fit:cover"><small style="display:block;padding:4px 3px 6px;font-size:.72em;line-height:1.2">${g.n}</small></button>`).join("")})()}</div>'
        + '`:`')
    cab = '<canvas id="pv" width="1" height="1" hidden></canvas>'
    i0 = html.index(cab) + len(cab)
    html = html[:i0] + galeria + html[i0:-len(fim)] + '`}' + fim
    texto = texto[:a] + html + texto[b:]
    velho = 'o.querySelectorAll("[data-t]").forEach(r=>r.onclick=()=>{e[r.dataset.t]=e[r.dataset.t]?0:1,Ho(),zg(),a()})};return a(),Vr.style'
    assert texto.count(velho) == 1
    texto = texto.replace(velho, velho.replace('})};return a()', '}),o.querySelectorAll("[data-rb]").forEach(r=>r.onclick=()=>{e.rb=r.dataset.rb,Ho(),zg(),a()})};return a()'))
    # Prática: tira as duas práticas de enfermagem sem setor (gotejamento e dimensionamento) que travavam a tela
    a = texto.index(',{id:"gotas",'); b = texto.index('},{id:"', a + 5) + 1
    texto = texto[:a] + texto[b:]
    a = texto.index(',{id:"dim",'); b = texto.index('}];var wc=[', a) + 1
    texto = texto[:a] + texto[b:]
    for velho, novo in [
        ('style="--c:${ji[a.sec[0]].cor}" data-l=', 'style="--c:${(ji[a.sec[0]]||{cor:"#1f7a8c"}).cor}" data-l='),
        ('go("Prática: aprender fazendo",o=>{o.innerHTML=`<div class="gr">',
         'go("Prática: aprender fazendo",o=>{o.innerHTML=`<p style="margin-bottom:12px">Simulações rápidas de procedimentos e decisões que caem na prova. Escolha uma, faça e veja a sua nota.</p><div class="gr">'),
        # botão Início: volta para a tela de abertura com o hospital inteiro
        ('[["mapa","Mapa"],["busca","Buscar"]', '[["inicio","Início"],["mapa","Mapa"],["busca","Buscar"]'),
        ('#menu button{min-width:44px;padding:7px 5px;font-size:.68em}', '#menu button{min-width:44px;padding:7px 5px;font-size:.68em}@media(max-width:520px){#menu{left:6px;right:6px;justify-content:space-between}#menu button{min-width:0;flex:1;padding:6px 1px;font-size:.6em}#menu svg{width:19px;height:19px}}'),
        ('function ip(o){te("#capa").style.display="none",', 'function ip(o){document.body.classList.remove("hu-capa"),te("#capa").style.display="none",'),
        ('kE={mapa:', 'kE={inicio:"M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",mapa:'),
        ('te("#menu").onclick=o=>{let a=o.target.closest("[data-p]");a&&Qi(a.dataset.p)};',
         'te("#menu").onclick=o=>{let a=o.target.closest("[data-p]");a&&(a.dataset.p==="inicio"?window.__huInicio():Qi(a.dataset.p))};'),
        ('te("#cpe").onclick=()=>ip(()=>Qi("eu"));',
         'te("#cpe").onclick=()=>ip(()=>Qi("eu"));window.__huInicio=()=>{te("#hud").classList.add("off");ja.fora&&ja.fora();{const x=te("#prox");x&&(x.className="",x.innerHTML="")}if(!te("#hu-capa-css")){const s=document.createElement("style");s.id="hu-capa-css";s.textContent=".hu-capa #vdn-acao,.hu-capa #vdn-miss,.hu-capa #hu-plantao,.hu-capa #chips{display:none!important}";document.head.append(s)}document.body.classList.add("hu-capa"),document.body.classList.remove("hu-aula");te("#capa").style.display="";uo="capa";te("#ent").textContent="Voltar ao plantão"};'),
    ]:
        assert texto.count(velho) == 1, velho[:70]
        texto = texto.replace(velho, novo)
    # hospital de referência: nenhum paciente esperando no corredor (maca, leito e cadeira de rodas ocupada saem)
    for velho, novo in [
        ("pos(30,0,1.2,.6,0,o=>{gn.maca(o,{cor:'#d8453f'})},.95);pos(33.4,.2,.4,.6,.3,o=>M.cadeiraRodas(o,0));pos(27.3,0,.4,.6,-.3,o=>M.cadeiraRodas(o,1));",
         "pos(33.4,.2,.4,.6,.3,o=>M.cadeiraRodas(o,0));pos(29,0,.5,.5,0,o=>Pa.planta(o,1.5,1));"),
        ("pos(-36,0,.5,.6,.4,o=>M.cadeiraRodas(o,1));", "pos(-36,0,.5,.6,.4,o=>M.cadeiraRodas(o,0));"),
        ("pos(x,z,1.2,.45,ry,o=>M.longarina(o,4,'#d8453f',.5));", "pos(x,z,1.2,.45,ry,o=>M.longarina(o,4,'#d8453f',0));"),
        ("pos(x,z,1.2,.45,ry,o=>M.longarina(o,4,x<0?'#c25a86':'#7a5bb8',.5));", "pos(x,z,1.2,.45,ry,o=>M.longarina(o,4,x<0?'#c25a86':'#7a5bb8',0));"),
        ("pos(-28,0,.6,1.2,0,o=>gn.maca(o,{cor:'#2c6fa8'}));pos(28,0,.6,1.2,0,o=>gn.leitoMon(o,{cor:'#2c6fa8'}));",
         "pos(-28,0,.5,.5,0,o=>Pa.planta(o,1.5,1));pos(28,0,.5,.5,0,o=>Pa.planta(o,1.5,1));"),
    ]:
        assert texto.count(velho) == 1, velho[:70]
        texto = texto.replace(velho, novo)
    # rodada "mais humano": cabeça proporcional, rosto masculino, homens com cortes masculinos, cor da barba, sombra no chão
    for velho, novo in [
        ("function monta(L,f,ossos){", "function monta(L,f,ossos,fem){const hv=window.__huVisual.cabeca(fem,peca);"),
        ("const xy=f(p.pos[i*3]/1e4*sg,p.pos[i*3+1]/1e4);P[o*3]=xy[0];P[o*3+1]=xy[1];P[o*3+2]=p.pos[i*3+2]/1e4;",
         "let X0=p.pos[i*3]/1e4*sg,Y0=p.pos[i*3+1]/1e4,Z0=p.pos[i*3+2]/1e4;{const b1=p.ex[i*5+2],b2=p.ex[i*5+3],w2=p.ex[i*5+4],hw=((b1===2||b1===3)?255-w2:0)/255+((b2===2||b2===3)?w2:0)/255;if(hw>0)[X0,Y0,Z0]=hv(n,X0,Y0,Z0,Math.min(1,hw))}const xy=f(X0,Y0);P[o*3]=xy[0];P[o*3+1]=xy[1];P[o*3+2]=Z0;"),
        ("geo=monta(L,window.__huVisual.larg(forma(fem),o.corpo||1),true);", "geo=monta(L,window.__huVisual.larg(forma(fem),o.corpo||1),true,fem);"),
        ("if(!o.livre){if(c==='cacho'&&!fem)c='lateral';if(c==='curto'&&fem)c='chanel'}",
         "if(!o.livre){if(c==='cacho'&&!fem)c='lateral';if(c==='curto'&&fem)c='chanel'}"
         "if(!fem&&!o.livre&&!o.capuz&&!o.touca&&/^(curto|lateral|cacho|afro|longo|chanel|rabo|coque)$/.test(c)){const k=o.corteM||(/^(cacho|afro)$/.test(c)?'crespon':['social','degrade','militar','topete','social'][sorte(5)]);o.extra={corte:k==='militar'?'':k,cab:k==='degrade'?mistura(cab,pele,.5):cab,pele,oculos:0};c='raspado'}"),
        ("if(b===1||b===2)p('barba',mistura(cab,pele,b===1?.14:.5));if(o.bigode)p('bigode',mistura(cab,pele,.08))",
         "const cb=o.corbarba||cab;if(b===1||b===2)p('barba',mistura(cb,pele,b===1?.14:.5));if(o.bigode)p('bigode',mistura(cb,pele,.08))"),
        ("i.environmentIntensity=.36,", "i.environmentIntensity=.46,"),
        ("m.castShadow=m.receiveShadow=false;g.add(m);",
         "m.castShadow=m.receiveShadow=false;g.add(m);g.add(window.__huVisual.sombra(ga));"),
        ("<button class=\"pl ${e.bigode?\"on\":\"\"}\" data-t=\"bigode\">Bigode</button></div>",
         "<button class=\"pl ${e.bigode?\"on\":\"\"}\" data-t=\"bigode\">Bigode</button></div>${e.barba||e.bigode?`<h3>Cor da barba</h3><div class=\"lin\">${i(\"cbarba\",-1,\"Igual ao cabelo\",\"pl\")}${window.__huVisual.CAB.map((r,s)=>i(\"cbarba\",s,r,\"cor\")).join(\"\")}</div>`:\"\"}"),
    ]:
        assert texto.count(velho) == 1, velho[:70]
        texto = texto.replace(velho, novo)
    velho = 'e[s]=s==="cabelo"?r.dataset.v:+r.dataset.v,Ho(),zg(),a()'
    assert texto.count(velho) == 1
    texto = texto.replace(velho, 'e[s]=s==="cabelo"?r.dataset.v:+r.dataset.v,s==="fem"&&(e.cabelo=e.fem?"longo":"social"),s==="fem"&&e.fem&&(e.barba=0,e.bigode=0),Ho(),zg(),a()')

    # 5) ponte com a plataforma e plantão de 12 horas
    # parte externa: fachada branca com faixas de janela e marquise azul (pedido do Guilherme)
    a = texto.index("/* ---- frente do prédio ---- */")
    b = texto.index("/* ---- por dentro:", a)
    texto = texto[:a] + open(os.path.join(AQUI, "fachada.js"), encoding="utf-8").read() + texto[b:]
    i0 = texto.index("function q(y){let K=new we,ca=0;")
    i1 = texto.index("return ua.position.y=y*5,ua}", i0)
    casca = texto[i0:i1]
    for velho, novo in [
        ('"#1b3a86"', '"#bfdcc9"'),
        ('K.box(-Ii+ia*2,1.9,R*21.6,ia%4===0?.5:.14,3.8,.22,ia%4===0?"#e8d0a0":"#dba83c",{m:"liso"})',
         'K.box(-Ii+ia*2,ia%4===0?1.9:2.2,R*21.6,ia%4===0?.5:.12,ia%4===0?3.8:1.5,.22,ia%4===0?"#bfdcc9":"#8fb09c",{m:"liso"})'),
        ('(ia*7+y*3+(R>0?2:0))%5<2&&ia<44&&K.box(-Ii+ia*2+1,1.9,R*21.51,1.7,3.2,.04,"#ffe3a6",{m:"luz"})',
         'ia<44&&K.box(-Ii+ia*2+1,2.2,R*21.51,2,1.5,.04,"#3f6e60",{m:"liso"})'),
        ('ia%4===0?"#e8d0a0":"#dba83c"', 'ia%4===0?"#bfdcc9":"#8fb09c"'),
        ('"#e8d0a0"', '"#dcece1"'), ('"#dba83c"', '"#7fa38e"'),
    ]:
        assert velho in casca, velho
        casca = casca.replace(velho, novo)
    texto = texto[:i0] + casca + texto[i1:]
    arv = "for(let ca=0;ca<9;ca++)y.at(-34+ca*8.4,.2,15*(ca%2?1:-1),0,()=>Pa.arvore(y,2.4));"
    assert arv in texto
    texto = texto.replace(arv, "")  # sem árvores soltas no telhado

    # mentor (Dr. Osvaldinho): textos no masculino e boneco masculino
    texto = texto.replace("const luxBoneco=()=>X._c({npc:1,fem:1,cabelo:'longo',pele:PELES[1],cab:'#35215a',", "const luxBoneco=()=>X._c({npc:1,fem:0,cabelo:'lateral',corteM:'social',barba:0,pele:PELES[1],cab:'#4a2c1c',")
    for velho, novo in [("Sua mentora", "Seu mentor"), ("sua mentora", "seu mentor"), ("A mentora", "O mentor"),
                        ("a mentora", "o mentor"), ("da mentora", "do mentor"), ("com ela,", "com ele,")]:
        texto = texto.replace(velho, novo)
    extra = open(os.path.join(AQUI, "plantao.js"), encoding="utf-8").read()
    i = texto.rindex("</body>") if "</body>" in texto else len(texto)
    texto = texto[:i] + "<script>\n" + extra + "\n</script>\n" + texto[i:]
    sons = open(os.path.join(AQUI, "sons.js"), encoding="utf-8").read()
    i = texto.rindex("</body>") if "</body>" in texto else len(texto)
    texto = texto[:i] + "<script>\n" + sons + "\n</script>\n" + texto[i:]

    # aprendizado para a prova: filtro por banca, sessão do dia, "acertei no chute", ritmo e temas para revisar no simulado
    SESSAO = ('window.__huSessaoDia=()=>{const Q=[],vis=new Set(),poe=x=>{if(x&&!vis.has(x.k)){vis.add(x.k);Q.push(x)}},qs=t=>t.q.map((q,c)=>({t,q,k:t.i+"."+c}));'
        'Cn(Object.keys(Oa.erro)).slice(0,6).forEach(k=>{const[a,b]=k.split(".").map(Number);ke[a]&&ke[a].q[b]&&poe({t:ke[a],q:ke[a].q[b],k})});'
        'Cn(ke.filter(t=>t.q.length&&Oa.rev[t.i]&&Oa.rev[t.i].d<=_s())).slice(0,5).forEach(t=>poe(Cn(qs(t))[0]));'
        'const peso=window.__vdnPesoTema||(()=>1),visto=x=>((Oa.t[x.t.i]||{}).q||{})[x.k.split(".")[1]]!==void 0,banca=x=>/^(SES-PE|ENAMED)/.test(x.q.f||"")?1:0;'
        'const temas=ke.filter(t=>t.q.length).map(t=>({t,p:peso(t)*Math.pow(Math.random(),.7)})).sort((a,b)=>b.p-a.p),por={};'
        'for(const{t}of temas){if(Q.length>=20)break;if((por[t.sec]||0)>=2)continue;const c=Cn(qs(t).filter(x=>!visto(x))).sort((a,b)=>banca(b)-banca(a))[0]||Cn(qs(t))[0];if(c&&!vis.has(c.k)){por[t.sec]=(por[t.sec]||0)+1;poe(c)}}'
        'return Cn(Q).slice(0,20)};')
    RESUMO = ('${(()=>{const sg=Math.round((Date.now()-i)/1e3/o.length),T=[...new Set(o.filter((f,h)=>e[h]!==f.q.g).map(f=>f.t))];'
        'T.forEach(t=>{Oa.rev[t.i]&&Oa.rev[t.i].d<=_s()+1||(Oa.rev[t.i]={d:_s()+1,n:0})});Ho();'
        'return`<p style="margin:10px 0">Tempo médio: ${Math.floor(sg/60)} min ${sg%60} s por questão ${sg>180?"(acima do ritmo de prova, que é de cerca de 3 minutos)":"(dentro do ritmo de prova)"}.</p>'
        '${T.length?`<h3>Temas para revisar (${T.length})</h3><p class="meta">Eles entram na revisão espaçada de amanhã. Toque para abrir a aula agora.</p>${T.slice(0,20).map(t=>`<button class="tl" data-aula="${t.i}"><i class="m"></i><span>${ie(t.t)}<small>${ie(Vo[t.sec].n)}</small></span></button>`).join("")}`:""}`})()}')
    for velho, novo in [
        ('<h3>Tipo</h3><div class="lin">${[["todas","Todas"],["ce","Certo ou Errado"],["me","Múltipla escolha"]]',
         '<h3>Prova</h3><div class="lin">${[["todas","Todas"],["SES-PE","SES-PE"],["ENAMED","ENAMED"],["ENARE","ENARE"],["outras","Outras bancas"]]'),
        ('.filter(n=>r.tp==="todas"||r.tp==="ce"==!n.q.a)',
         '.filter(n=>{const b=n.q.f||"";return r.tp==="todas"||(r.tp==="outras"?!/^(SES-PE|ENAMED|ENARE)/.test(b):b.startsWith(r.tp))})'),
        ('(i?[20,50,80,120]:[10,20,40])', '(i?[20,50,100,120]:[10,20,40])'),
        ("Em Certo ou Errado, cada erro anula um acerto. Na dúvida total, deixe em branco. O gabarito só aparece no final.",
         "100 questões é o tamanho da prova da SES-PE. Ritmo de prova: cerca de 3 minutos por questão. O gabarito comentado só aparece no final, com os temas que você precisa revisar."),
        ('o.innerHTML=`<h3>Quantas questões</h3>',
         'o.innerHTML=`${i?"":`<div class="lin"><button class="bt o" data-dia="1">Sessão do dia: 20 questões escolhidas para você</button></div><p class="meta">Mistura questões que você errou, temas com revisão vencida e os seus pontos fracos, com prioridade para o que cai na SES-PE e no ENAMED, e vários setores intercalados.</p><h3 style="margin-top:18px">Ou monte o seu treino</h3>`}<h3>Quantas questões</h3>'),
        ('o.querySelector("[data-go]").onclick=',
         'o.querySelector("[data-dia]")&&(o.querySelector("[data-dia]").onclick=()=>{const q=window.__huSessaoDia();q.length&&go("Sessão do dia",x=>Us(x,q),820)}),o.querySelector("[data-go]").onclick='),
        ('function hb(o,a,e,i){', SESSAO + 'function hb(o,a,e,i){'),
        ('window.__vdnEscolhe=lista=>{', 'window.__vdnPesoTema=pesoTema;window.__vdnEscolhe=lista=>{'),
        ('l.innerHTML=_b(n,m)+(e.curto',
         'l.innerHTML=(u?\'<div class="lin" style="margin:0 0 8px"><button class="bt c" data-chute="1" style="padding:6px 12px">Acertei no chute: guardar para revisar</button></div>\':"")+_b(n,m)+(e.curto'),
        ('let p=l.querySelector("[data-nx]");',
         'let ch=l.querySelector("[data-chute]");ch&&(ch.onclick=()=>{Oa.erro[n.k]=0,Ho(),ch.disabled=!0,ch.textContent="Guardada no Banco de Erro"});let p=l.querySelector("[data-nx]");'),
        ('<h3>Gabarito comentado</h3>${o.map((f,h)=>', RESUMO + '<h3>Gabarito comentado</h3>${o.map((f,h)=>'),
    ]:
        assert texto.count(velho) == 1, velho[:70]
        texto = texto.replace(velho, novo)

    # incidência: cada tema mostra se cai muito, bem ou pouco na SES-PE e no ENAMED (pelo banco de provas reais)
    INC = ('var huInc=o=>{if(!huInc.m){const v=ke.map(t=>t.q.filter(q=>/^(SES-PE|ENAMED)/.test(q.f||"")).length),s=[...v].sort((a,b)=>b-a);'
           'huInc.m={v,a:Math.max(1,s[Math.floor(s.length*.25)]),b:Math.max(1,s[Math.floor(s.length*.6)])}}const n=huInc.m.v[o.i]||0;'
           'return n>=huInc.m.a?["Cai muito","#c0392b",n]:n>=huInc.m.b?["Cai bem","#c27c0e",n]:["Cai pouco","#7f8c8d",n]};')
    for velho, novo in [
        ('var tP=o=>{let a=lr(o);', INC + 'var tP=o=>{let a=lr(o),ic=huInc(o);'),
        ('<small>${o.c.length} cartões · ${o.q.length} questões${a.r?',
         '<small><b style="color:${ic[1]}">${ic[0]}</b> · ${o.c.length} cartões · ${o.q.length} questões${a.r?'),
        ('<span class="set">${ie(Vo[o.sec].n)} · ${js[Vo[o.sec].a]}</span>',
         '<span class="set">${ie(Vo[o.sec].n)} · ${js[Vo[o.sec].a]} · ${(c=>`<b style="background:${c[1]};color:#fff;padding:1px 8px;border-radius:99px;white-space:nowrap;display:inline-block" title="${c[2]} questões da SES-PE e do ENAMED neste tema">${c[0]} na prova</b>`)(huInc(o))}</span>'),
    ]:
        assert texto.count(velho) == 1, velho[:70]
        texto = texto.replace(velho, novo)

    # todas as questões da SES-PE e do ENAMED: as que passam de 10 por tema chegam depois, num arquivo à parte
    texto = texto.replace(
        'const n=huInc.m.v[o.i]||0;', 'const n=o.ns||0;', 1)
    texto = texto.replace(
        'const v=ke.map(t=>t.q.filter(q=>/^(SES-PE|ENAMED)/.test(q.f||"")).length)', 'const v=ke.map(t=>t.ns||0)', 1)
    assert 'const v=ke.map(t=>t.ns||0)' in texto and 'const n=o.ns||0;' in texto
    EXTRA = ('fetch("questoes-extra.json").then(r=>r.ok?r.json():{}).then(d=>{ke.forEach(t=>{const x=d[t.n];'
             'x&&!t.qx&&(t.qx=x.length,t.q.push(...x))});window.__huExtras=ke.reduce((s,t)=>s+(t.qx||0),0)}).catch(()=>{});')

    # opções de resetar (com confirmação) e progresso salvo na conta
    VELHO_OA = ';try{let o=JSON.parse(localStorage.getItem($u));'
    assert texto.count(VELHO_OA) == 1
    texto = texto.replace(VELHO_OA, ';var huPadrao=JSON.parse(JSON.stringify(Oa));try{let o=JSON.parse(localStorage.getItem($u));')
    RESET = ('var huReset=s=>{if(!s.dataset.ok){document.querySelectorAll("[data-rs]").forEach(b=>{b.dataset.ok&&(b.dataset.ok="",b.textContent=b.dataset.n,b.classList.remove("perigo"))});'
             's.dataset.n=s.textContent,s.dataset.ok=1,s.textContent="Toque de novo para confirmar",s.classList.add("perigo");return}'
             'const k=s.dataset.rs,cl=x=>x===void 0?x:JSON.parse(JSON.stringify(x));clearTimeout(Ju);window.__huApagando=1;'
             'try{if(k==="pl"||k==="tu")localStorage.removeItem("medconduta.hu.plantao");if(k==="tu")localStorage.removeItem($u);else if(k!=="pl"){'
             'if(k==="er")Oa.erro={},Oa.rev={};if(k==="av")Oa.av=cl(huPadrao.av);'
             'if(k==="es")for(const x of Object.keys(Oa))["nome","av","cfg","erro","rev"].includes(x)||(x in huPadrao?Oa[x]=cl(huPadrao[x]):delete Oa[x]);'
             'localStorage.setItem($u,JSON.stringify(Oa))}}catch{}location.reload()};')
    ini = texto.index('o.querySelector("[data-ex]").onclick=')
    fim = texto.index('location.reload()}};a()},680)', ini) + len('location.reload()}};a()},680)')
    texto = texto[:ini] + 'o.querySelectorAll("[data-rs]").forEach(s=>s.onclick=()=>huReset(s))};a()},680)' + texto[fim:]
    AJ_V = ('<h3>Como andar</h3><p>Setas ou W, A, S, D para caminhar, Shift para correr. Clique no chão ou em um leito para ir até ele. Arraste para girar a câmera, role para aproximar. Tecla E abre a aula; M abre o mapa; B abre a busca.</p>'
            '<h3>Meu progresso</h3><div class="lin"><button class="bt c" data-ex="1">Salvar uma cópia</button><button class="bt c" data-im="1">Carregar uma cópia</button><button class="bt c" data-ze="1">Recomeçar do zero</button></div><p class="meta">O progresso fica neste navegador. A cópia serve para levar a outro aparelho.</p>')
    AJ_N = ('<h3>Como andar</h3><p>${matchMedia("(pointer:coarse)").matches'
            '?"Use o controle redondo no canto da tela para caminhar. Toque no chão ou em um leito para ir até ele. Arraste com um dedo para girar a câmera e afaste dois dedos para aproximar. O menu no alto abre o mapa, a busca, o treino e o simulado."'
            ':"Setas ou W, A, S, D para caminhar e Shift para correr. Clique no chão ou em um leito para ir até ele. Arraste para girar a câmera e role para aproximar. A tecla E abre a aula, M abre o mapa e B abre a busca."}</p>'
            '<h3>Meu progresso</h3><p class="meta">Seu progresso é salvo sozinho na sua conta e vale em qualquer aparelho em que você entrar. Apagar algo aqui não mexe nas respostas e estatísticas da plataforma.</p>'
            '<div class="lin hu-reset">${[["pl","Recomeçar o plantão de hoje"],["er","Apagar erros e revisões"],["es","Apagar temas estudados e missões"],["av","Voltar o personagem ao padrão"],["tu","Apagar tudo do hospital"]]'
            '.map(([k,n])=>`<button class="bt c" data-rs="${k}">${n}</button>`).join("")}</div>')
    assert texto.count(AJ_V) == 1
    texto = texto.replace(AJ_V, AJ_N)
    assert texto.count('var tP=o=>{let a=lr(o),ic=huInc(o);') == 1
    texto = texto.replace('var tP=o=>{let a=lr(o),ic=huInc(o);', EXTRA + RESET + 'var tP=o=>{let a=lr(o),ic=huInc(o);')

    # janelas sem a estrela de oito pontas e sem a faixa colorida (decoração antiga): cruz médica e linha simples
    FAIXA = "border-bottom:7px solid;border-image:repeating-linear-gradient(90deg,#dba83c 0 7px,#2ea9b5 7px 15px,#fbf0d2 15px 18px,#2ea9b5 18px 26px) 7"
    assert texto.count(FAIXA) >= 1
    texto = texto.replace(FAIXA, "border-bottom:3px solid #2ea9b5")
    ESTRELA = "%3Cpath fill='%23f2cf78' d='M0-10 1.6-3.9 7.1-7.1 3.9-1.6 10 0 3.9 1.6 7.1 7.1 1.6 3.9 0 10-1.6 3.9-7.1 7.1-3.9 1.6-10 0-3.9-1.6-7.1-7.1-1.6-3.9z'/%3E"
    assert texto.count(ESTRELA) >= 1
    texto = texto.replace(ESTRELA, "%3Crect x='-9' y='-9' width='18' height='18' rx='4' fill='%23ffffff'/%3E%3Cpath fill='%23e04848' d='M-2.6-6.5h5.2v3.9h3.9v5.2h-3.9v3.9h-5.2v-3.9h-3.9v-5.2h3.9z'/%3E")
    texto = texto.replace("</style>", ".hu-reset .bt.perigo{background:#c0392b!important;color:#fff!important;border-color:#c0392b!important}</style>", 1)

    # pacientes nos temas: sentado diante do móvel do tema (ou deitado no leito); a fala aparece num balão
    # com o texto da queixa sobre o paciente quando o jogador chega perto, e também no cartão "E"
    HU_PAC = ('const huCor=yu.filter(c=>c!=="#7d7a78"&&c!=="#d8d4cf");function huLongo(t){for(let k=0;k<64;k++){let h=2166136261;for(const c of t+k)h=Math.imul(h^c.charCodeAt(0),16777619);h=Math.imul(h^h>>>13,1597334677);h^=h>>>15;if((h>>>0)%4===0)return""+k}return""}function huBalao(b,sa,x,y,z){const v=new ga.Vector3(x,y,z).applyMatrix4(b.top);sa.huB=[v.x,v.y,v.z]}'
              # maca de pronto-socorro (comprida no eixo x, cabeceira em -x, com soro) e berço aquecido
              'function huMaca(b,sg){b.box(0,.6,0,1.96,.06,.64,"#cfd6dc",{m:"metal",r:.02});b.box(0,.68,0,1.9,.1,.6,"#e8eef3",{r:.045});b.box(-.74,.76,0,.34,.07,.44,"#ffffff",{r:.03});'
              'for(const i of[-1,1]){if(!(sg&&i>0)){b.box(.1,.8,i*.33,1.3,.025,.025,"#c3ccd4",{m:"metal"});for(const k of[-.5,.7])b.box(k,.7,i*.33,.02,.2,.02,"#c3ccd4",{m:"metal"})}'
              'for(const k of[-.85,.85]){b.cyl(k,.33,i*.26,.022,.5,"#aeb7c0",{m:"metal"});b.cyl(k,.06,i*.26,.055,.04,"#2d333c",{rz:1.57})}}b.at(-1.12,0,.34,0,()=>Pa.soro(b))}'
              'function huBerco(b){b.box(0,.42,0,.76,.84,.5,"#e9edf0",{r:.03,m:"liso"});b.box(0,.87,0,.7,.06,.46,"#ffffff",{r:.02});'
              'for(const i of[-1,1]){b.box(0,1,i*.235,.7,.2,.012,"#cfe9f2",{m:"gel"});b.box(i*.345,1,0,.012,.2,.46,"#cfe9f2",{m:"gel"})}'
              'b.cyl(-.42,1.37,0,.022,1.05,"#cfd6dc",{m:"metal"});b.box(-.3,1.9,0,.26,.04,.04,"#cfd6dc",{m:"metal"});b.box(-.12,1.9,0,.56,.07,.4,"#eceff1",{r:.02});b.box(-.12,1.862,0,.46,.008,.3,"#ffb36b",{m:"luz"})}'
              'function huPaciente(b,sa){if(sa.mx&&!b.huMx){b.huMx=1;b.at(sa.mx,0,0,0,()=>huPaciente(b,sa));b.huMx=0;return}let h=7;for(const c of sa.n)h=Math.imul(h^c.charCodeAt(0),16777619);const r=n=>{h=Math.imul(h^(h>>>13),1597334677);return(h>>>0)%n};'
              'const ROU=["#c9743e","#5b7fb5","#e6dcc9","#7fa38a","#b05a6a","#8f6bb5"],pele=Ns[r(Ns.length)],pp=sa.pp||"",vel=pp.includes("v"),cab=vel?["#d8d4cf","#7d7a78"][r(2)]:huCor[r(huCor.length)];'
              'const fm=pp.includes("f")?1:pp.includes("m")?0:r(2),op=Object.assign({fem:fm,cabelo:fm?"longo":["curto","lateral","topete","afro",vel?"careca":"curto"][r(5)]},vel?{idade:"velho"}:{},pp.includes("g")?{grav:1}:{});'
              'const rou=ROU[r(6)],po=sa.po||"colo",G=gente();if(op.cabelo==="longo")op.id=huLongo(pele+cab+rou+"longo");'
              # deitado na maca: o próprio paciente, ou alguém da família (ou a criança) com quem fala em pé ao lado
              'if(po==="maca_sent"){huMaca(b,1);b.at(.1,.2,.14,0,()=>G.sentada(b,pele,"#c9dbe6",cab,{...op,pose:"tripe"}));huBalao(b,sa,.1,1.82,.14);return}'
              'if(po.startsWith("maca")){huMaca(b);const eu=po==="maca",pac={pele:eu?pele:Ns[r(Ns.length)],roupa:"#c9dbe6",manta:["#8fb9c9","#9fb7d8","#a9c9b5"][r(3)],o2:sa.o2?1:0};'
              'if(eu)Object.assign(pac,{cab,fem:fm,cabelo:op.cabelo,idade:vel?"velho":void 0,barriga:pp.includes("g")?1:0});else if(po==="maca_cri")pac.idade="cri";'
              'else if(/^(Meu pai|Minha mãe)/.test(sa.pq||""))Object.assign(pac,{idade:"velho",cab:["#d8d4cf","#7d7a78"][r(2)]});'
              'b.at(0,.72,0,Math.PI/2,()=>G.paciente(b,pac));if(eu){huBalao(b,sa,0,1.5,0);return}'
              # quem fala fica em pé na frente da maca, virado de lado para o paciente
              'b.at(.45,0,.68,Math.PI+.55,()=>G.empe(b,pele,rou,cab,{...op,pose:"p_aflito"}));huBalao(b,sa,.45,2.02,.68);return}'
              'if(po==="berco"){huBerco(b);b.at(.03,.91,0,Math.PI/2,()=>G.bebe(b,Ns[r(Ns.length)],["#f3d6e0","#cfe3f3","#f6f0d8"][r(3)],1));'
              'b.at(.85,0,.18,-Math.PI/2,()=>G.empe(b,pele,rou,cab,{...op,pose:"p_aflito"}));huBalao(b,sa,.85,2.02,.18);return}'
              # em pé ao lado da cadeira
              'if(po.startsWith("p_")){b.at(-.42,0,-.05,0,()=>Pa.cadeira(b,"#5b7fb5"));b.at(.14,0,.06,0,()=>G.empe(b,pele,rou,cab,{...op,pose:po}));huBalao(b,sa,.14,2.02,.06);return}'
              'if(sa.pk==="cri"){b.at(-.34,0,0,0,()=>{Pa.cadeira(b,"#5b7fb5");b.at(0,.02,0,0,()=>G.sentada(b,pele,rou,cab,{fem:1,pose:po}))});'
              'b.at(.34,0,0,0,()=>{Pa.cadeira(b,"#5b7fb5");b.at(0,.02,0,0,()=>G.sentada(b,pele,ROU[r(6)],huCor[r(huCor.length)],{idade:"cri",fem:r(2),pose:sa.pc||"colo"}))});huBalao(b,sa,-.22,1.62,0);return}'
              'Pa.cadeira(b,"#5b7fb5");b.at(0,.02,0,0,()=>G.sentada(b,pele,rou,cab,{...op,pose:po}));'
              'if(sa.pk==="bb")b.at(0,.68,.2,0,()=>G.bebe(b,pele,["#f3d6e0","#cfe3f3","#f6f0d8"][r(3)],1));'
              'huBalao(b,sa,0,1.62,0)}'
              # área ocupada (para o jogador não atravessar): retângulos no espaço local do paciente, girados para o mundo
              'function huOcupa(sa){const po=sa.po||"colo",m=sa.mx||0;return po==="maca_sent"?[[m,.12,1.05,.55]]:po.startsWith("maca")?(po==="maca"?[[m,0,1.05,.4]]:[[m,0,1.05,.4],[m+.45,.68,.3,.3]]):po==="berco"?[[0,0,.45,.32],[.85,.18,.3,.3]]:po.startsWith("p_")?[[-.14,0,.62,.36]]:sa.pk==="cri"?[[0,0,.7,.32]]:[[0,0,.32,.32]]}'
              'function huObst(ea,x,z,r,sa){const c=Math.cos(r),s=Math.sin(r);for(const[lx,lz,hx,hz]of huOcupa(sa))ea.obst.push([x+lx*c+lz*s,z-lx*s+lz*c,Math.abs(hx*c)+Math.abs(hz*s),Math.abs(hx*s)+Math.abs(hz*c)])}')
    for velho, novo in [
        ('function gente(){return __gp||(__gp=window.__vdnPessoas({ga,Ns,yu,Cg}))}',
         'function gente(){return __gp||(__gp=window.__vdnPessoas({ga,Ns,yu,Cg}))}' + HU_PAC),
        ('ea.obst.push([da.u,da.w,ta?O[1]:O[0],ta?O[0]:O[1]]);let ha=da.L==="I"?.95:O[1]+.75,',
         'ea.obst.push([da.u,da.w,ta?O[1]:O[0],ta?O[0]:O[1]]);let huDt=/leito|maca|parto|uti|iso|gest|berco/i.test(Ba),huPq=sa.pq&&!huDt,huD=O[1]+(/^maca/.test(sa.po||"")?.95:/^berco/.test(sa.po||"")?.7:.45),huX=da.u+Math.sin(da.r)*huD,huZ=da.w+Math.cos(da.r)*huD;'
         'if(huPq){ma.at(huX,0,huZ,da.r,()=>huPaciente(ma,sa));huObst(ea,huX,huZ,da.r,sa)}else if(sa.pq&&!sa.huB)ma.at(da.u,0,da.w,da.r,()=>huBalao(ma,sa,0,1.5,0));'
         'let ha=(da.L==="I"?.95:O[1]+.75)+(huPq?.95:0),'),
        ('Ua.obj=b(ca,Ua.k,Ba==="vitrine"?.36:.34,Da,Ba==="vitrine"?1.5:2.5,oe)',
         'Ua.obj=sa.pq?null:b(ca,Ua.k,Ba==="vitrine"?.36:.34,Da,Ba==="vitrine"?1.5:2.5,oe)'),
        # pericardite num leito: o leito vem sem o paciente deitado, e ele fica sentado na beira, inclinado para a frente
        ('ma.at(da.u,0,da.w,da.r,()=>gn[Ba](ma,w));',
         'window.__huSemPac=sa.po==="maca_sent"&&/leito|uti|iso/i.test(Ba);ma.at(da.u,0,da.w,da.r,()=>gn[Ba](ma,w));'
         'if(window.__huSemPac){window.__huSemPac=0;ma.at(da.u,0,da.w,da.r,()=>{ma.at(.3,.08,.75,Math.PI/2,()=>gente().sentada(ma,Ns[sa.n.length%Ns.length],"#c9dbe6",yu[sa.n.length%yu.length],{pose:"tripe"}));huBalao(ma,sa,.3,1.72,.75)})}'),
        ('Vs=(o,a)=>{Pa.leito(o,{cor:a.cor,p:', 'Vs=(o,a)=>{Pa.leito(o,{cor:a.cor,pac:window.__huSemPac?0:1,p:'),
        ('<small>${f.tm.c.length} cartões · ${f.tm.q.length} questões</small></span>`',
         '<small>${f.tm.c.length} cartões · ${f.tm.q.length} questões</small>${f.tm.pq?`<em class="huqa">“${ie(f.tm.pq)}”</em>`:""}</span>`'),
    ]:
        assert texto.count(velho) == 1, velho[:60]
        texto = texto.replace(velho, novo)
    texto = texto.replace("</style>", "#acao .huqa{display:block;margin-top:5px;font-weight:500;font-style:italic;font-size:.86em;line-height:1.3;color:#fdf3d6}</style>", 1)

    # balões de fala com a queixa escrita, sobre os pacientes mais próximos (até 3, a menos de 8 m)
    HU_FALA = (
        'let huS=new Map(),huTk=0;'
        'function huBalaoTx(t){const c=document.createElement("canvas"),g=c.getContext("2d"),F=\'italic 600 30px "Saira Semi Condensed",sans-serif\';c.width=512;g.font=F;'
        'const L=[];let l="";for(const w of("“"+t+"”").split(" ")){const n=l?l+" "+w:w;if(g.measureText(n).width>452&&l){L.push(l);l=w}else l=n}L.push(l);'
        'c.height=L.length*36+58;g.font=F;g.fillStyle="#ffffff";g.strokeStyle="#1d3f7a";g.lineWidth=4;g.beginPath();g.roundRect(4,4,504,c.height-34,22);g.fill();g.stroke();'
        'g.beginPath();g.moveTo(236,c.height-32);g.lineTo(256,c.height-4);g.lineTo(276,c.height-32);g.closePath();g.fill();g.beginPath();g.moveTo(236,c.height-31);g.lineTo(256,c.height-4);g.lineTo(276,c.height-31);g.stroke();'
        'g.fillStyle="#1b2a44";g.textBaseline="top";L.forEach((x,i)=>g.fillText(x,26,20+i*36));'
        'const tx=new ga.CanvasTexture(c);tx.colorSpace=ga.SRGBColorSpace;tx.anisotropy=4;'
        'const sp=new ga.Sprite(new ga.SpriteMaterial({map:tx,transparent:!0,fog:!1,toneMapped:!1,depthWrite:!1}));const w=1.75;sp.scale.set(w,w*c.height/512,1);sp.userData.a=c.height/512;sp.center.set(.5,0);sp.renderOrder=6;return sp}'
        'let huFM=null;function huFaixas(){for(const q of ja.par){const m=q.m;if(!m||m.userData.huF)continue;m.userData.huF=1;const bb=new ga.Box3().setFromObject(m);if(bb.isEmpty())continue;const top=bb.max.y,h=4.06-top;if(h<.05||top<2)continue;huFM=huFM||new ga.MeshLambertMaterial({color:"#eef0ee"});const tx=bb.max.x-bb.min.x,tz=bb.max.z-bb.min.z,f=new ga.Mesh(new ga.BoxGeometry(tx,h,tz),huFM);f.position.copy(m.worldToLocal(new ga.Vector3((bb.min.x+bb.max.x)/2,top+h/2,(bb.min.z+bb.max.z)/2)));m.add(f)}}'
        'function huFala(){if(huTk++%3)return;try{huFaixas()}catch(e){}huCamIni();huAbre();huLimAviso();const on=uo==="mundo"&&!te("#modal").classList.contains("on");'
        'const L=on?ja.est.concat(window.__huRecep||[]).filter(e=>e.tm.pq&&e.tm.huB).map(e=>[e,Math.hypot(e.tm.huB[0]-Fa.x,e.tm.huB[2]-Fa.z)]).filter(a=>a[1]<8).sort((a,b)=>a[1]-b[1]).slice(0,Oa.cfg&&Oa.cfg.cam==="l"?1:3):[];'
        'const q=new Set(L.map(a=>a[0]));for(const[e,sp]of huS)if(!q.has(e)){ja.cena.remove(sp);sp.material.map.dispose();sp.material.dispose();huS.delete(e)}'
        'for(const[e,d]of L){let sp=huS.get(e);if(!sp){sp=huBalaoTx(e.tm.pq);sp.position.set(...e.tm.huB);ja.cena.add(sp);huS.set(e,sp)}const dc=sp.position.distanceTo(ti.position),dh=Math.hypot(sp.position.x-ti.position.x,sp.position.z-ti.position.z),dj=Math.hypot(Fa.x-ti.position.x,Fa.z-ti.position.z),lv=2*dc*Math.tan(ti.fov*Math.PI/360)*ti.aspect;sp.material.opacity=dh<dj*.8?0:Math.min(1,(8-d)/1.5,Math.max(0,(dc-1.3)/.9));sp.visible=sp.material.opacity>.02;const k=Math.min(1.3*Math.max(1,Math.min(1.8,re.dd/8)),dc*.42,lv*.34);sp.scale.set(k,k*sp.userData.a,1)}}')
    # nomes dos temas nunca por baixo do menu, do cartão da ala, dos painéis ou do minimapa:
    # desce o rótulo para logo abaixo do painel; se ainda colidir ou sair da tela, esconde
    HU_CHIPS = (
        'let huPR=[],huPT=0;function huChips(){for(const c of Wc)c.e&&c.style.display!=="none"&&(c.style.transform=window.huK(c.e.x,3.15,c.e.z));if(!(huPT%10))huArruma();if(!(huPT%30))huLimPos();if(!(huPT++%30))huPR=["#placar","#onde","#menu","#prox","#mini","#vdn-miss","#hu-plantao","#acao","#vdn-acao","#chama","#hu-lim"]'
        '.map(q=>document.querySelector(q)).filter(e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden").map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);'
        'const bate=(a,b)=>a.left<b.right+6&&a.right>b.left-6&&a.top<b.bottom+6&&a.bottom>b.top-6,vis=Wc.filter(c=>c.style.display!=="none"),ok=[];'
        'for(const c of vis){c.huDy=0;let r=c.getBoundingClientRect();for(let k=0;k<3;k++){const p=huPR.find(b=>bate(r,b));if(!p)break;const dy=p.bottom+8-r.top;c.huDy+=dy;c.style.top=(parseFloat(c.style.top)+dy)+"px";r=c.getBoundingClientRect()}'
        'if(c.huDy>110||huPR.some(b=>bate(r,b))||ok.some(b=>bate(r,b))||r.left<4||r.right>innerWidth-4||r.bottom>innerHeight-8)c.style.display="none";else ok.push(r)}'
        # etiquetas da equipe (Otto, Nara...) somem quando ficariam por baixo de um painel, do botão Painéis ou do chamado
        'for(const t of document.querySelectorAll(".vtag")){if(t.style.display==="none")continue;const r=t.getBoundingClientRect();t.style.visibility=huPR.some(b=>bate(r,b))?"hidden":""}}')
    # menos "desenho": exposição menor, grão discreto em piso, paredes e móveis (ruído em espaço de mundo)
    # e sombra de contato na base de tudo que é vertical (paredes, balcões, armários), sem custo de luz extra
    HU_REAL = (
        'Mi.toneMapping=ga.ACESFilmicToneMapping;Mi.toneMappingExposure=.86;'
        '{const C=ga.ShaderChunk;C.common="varying vec3 vHuW;\\n"+C.common;'
        'C.project_vertex+="\\nvec4 huW=vec4(transformed,1.0);\\n#ifdef USE_BATCHING\\nhuW=batchingMatrix*huW;\\n#endif\\n#ifdef USE_INSTANCING\\nhuW=instanceMatrix*huW;\\n#endif\\nvHuW=(modelMatrix*huW).xyz;\\n";'
        'C.color_fragment+="\\n#if (defined(STANDARD)||defined(LAMBERT))&&!defined(USE_SKINNING)\\n'
        'vec3 huNw=normalize(cross(dFdx(vHuW),dFdy(vHuW)));float huH=abs(huNw.y);'
        'float huA=fract(sin(dot(floor(vHuW*30.0),vec3(12.9898,78.233,37.719)))*43758.5453);'
        'float huB=fract(sin(dot(floor(vHuW*2.5),vec3(39.346,11.135,83.155)))*24634.634);'
        'diffuseColor.rgb*=0.95+0.07*huA+0.06*(huB-0.5);'
        'float huY=vHuW.y-floor(vHuW.y/5.0+0.02)*5.0;'
        'diffuseColor.rgb*=mix(1.0,mix(0.5,1.0,smoothstep(0.0,0.6,huY)),(1.0-huH)*step(huY,0.8));'
        'if(huH>0.9&&huY<0.03){vec2 huT=vHuW.xz/0.6,huE=fwidth(huT)*1.5,huF=fract(huT);vec2 huS=smoothstep(vec2(0.0),huE,huF)*smoothstep(vec2(0.0),huE,1.0-huF);float huI=fract(sin(dot(floor(huT),vec2(17.13,61.77)))*9137.31);diffuseColor.rgb*=0.84*mix(0.8,1.0,min(huS.x,huS.y))*(0.96+0.07*huI);}\\n#endif\\n"}')
    for velho, novo in [
        ("function aP(){", HU_FALA + HU_CHIPS + "function aP(){"),
        ("Mi.toneMapping=ga.ACESFilmicToneMapping;Mi.toneMappingExposure=1;", HU_REAL),
        ('for(;r<6;r++)Wc[r].style.display="none"}', 'for(;r<6;r++)Wc[r].style.display="none";huChips()}'),
        ("aP(),Mi.render(ja.cena,ti)", "aP(),huFala(),Mi.render(ja.cena,ti)"),
        # câmera sempre abaixo do forro (y <= 3,6 m) e mais perto: o hospital é visto por dentro
        ("let p=Math.cos(re.pit)*re.dd;ti.position.set(re.x+Math.sin(re.yaw)*p,1.25+Math.sin(re.pit)*re.dd,re.z+Math.cos(re.yaw)*p)",
         "re.d>huCM()&&!re.fix&&(re.d=huCM());let huT=Math.max(0,Math.min(1,(re.dd-9)/3)),huP=Math.min(re.pit,Math.asin(Math.min(1,2.35/re.dd)))*(1-huT)+Math.max(re.pit,.95)*huT,p=Math.cos(huP)*re.dd;ti.position.set(re.x+Math.sin(re.yaw)*p,1.25+Math.sin(huP)*re.dd,re.z+Math.cos(re.yaw)*p)"),
        # forro de hospital por baixo de cada telhado: placas de 60 cm e luminárias de LED acesas
        ("function telhado(y,setores,K){",
         "let HUF=null;function huForro(w,h){const ga=X.ga;if(!HUF){const mk=(e)=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');"
         "g.fillStyle=e?'#3c3e40':'#eceeed';g.fillRect(0,0,512,512);if(!e)for(let i=0;i<9000;i++){g.fillStyle=`rgba(90,96,104,${Math.random()*.09})`;g.fillRect(Math.random()*512,Math.random()*512,2,2)}"
         "g.strokeStyle=e?'#202122':'#b8bdc2';g.lineWidth=5;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*128,0);g.lineTo(i*128,512);g.stroke();g.beginPath();g.moveTo(0,i*128);g.lineTo(512,i*128);g.stroke()}"
         "for(const[x,y]of[[128,128],[256,256]]){g.fillStyle=e?'#3c3e40':'#d6dade';g.fillRect(x+5,y+5,118,118);g.fillStyle='#ffffff';g.fillRect(x+14,y+14,100,100)}"
         "const t=new ga.CanvasTexture(c);t.colorSpace=ga.SRGBColorSpace;t.wrapS=t.wrapT=ga.RepeatWrapping;t.anisotropy=8;return t};"
         "HUF=new ga.MeshLambertMaterial({map:mk(0),emissive:'#ffffff',emissiveMap:mk(1),emissiveIntensity:1})}"
         "const g=new ga.PlaneGeometry(w+.24,h+.34),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/2.4,uv.getY(i)*h/2.4);"
         "const f=new ga.Mesh(g,HUF);f.rotation.x=Math.PI/2;f.position.y=-.116;f.userData.forro=1;return f}"
         "function telhado(y,setores,K){"),
        ("m.userData.telha=1;", "m.userData.telha=1;m.add(huForro(w,h));"),
    ]:
        assert texto.count(velho) == 1, velho[:60]
        texto = texto.replace(velho, novo)
    assert texto.count("Math.max(3,Math.min(17,re.d*") == 2
    texto = texto.replace("Math.max(3,Math.min(17,re.d*", "Math.max(2.6,Math.min(huCM(),re.d*")
    # distância da câmera escolhida em Ajustes (perto, média, longe), salva com o resto do progresso.
    # No "longe" a câmera sobe acima do forro: o teto da ala some e o céu, a rua e os prédios dão lugar a um fundo neutro.
    HU_CAM = (
        'function huCM(){const c=Oa.cfg.cam;return c==="l"?18:c==="p"?5:9}'
        'let huAb=0,huAbL=[];const huFora=new WeakMap();'
        'function huAbre(){const ab=uo==="mundo"&&ti.position.y>3.7;window.__huAberto=ab;'
        'huAbL=ja.cena.children.filter(c=>{if(c.isLight||c.isSprite)return!1;let f=huFora.get(c);'
        'if(f===void 0){const b=new ga.Box3().setFromObject(c);f=!b.isEmpty()&&(b.max.x>48||b.min.x<-48||b.max.z>24.5||b.min.z<-24.5||b.min.y>4.4);huFora.set(c,f)}return f});'
        'if(ab!==huAb||ab)huAbL.forEach(c=>{c.visible=!ab});'
        'if(ab!==huAb){huAb=ab;ja.cena.background=ab?new ga.Color("#dfe5ea"):null}}'
        # botão que recolhe os painéis; no celular a tela já abre limpa
        'let huLimB=null;function huLim(){if(huLimB||!document.getElementById("hud"))return;'
        'const c=Oa.cfg;if(c.cam===void 0)c.cam="m";if(c.lim===void 0&&matchMedia("(pointer:coarse)").matches)c.lim=1;'
        'huLimB=document.createElement("button");huLimB.id="hu-lim";huLimB.className="v";'
        'const pinta=()=>{const e=!!c.lim;document.body.classList.toggle("hu-limpo",e);huLimB.setAttribute("aria-pressed",e?"true":"false");'
        'huLimB.innerHTML=`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${e?"":\'<path d="M3 3l18 18"/>\'}</svg>`;'
        'const ro=e?"Mostrar os painéis":"Esconder os painéis para ver o hospital";huLimB.setAttribute("aria-label",ro);huLimB.title=ro;huLimPos()};'
        'huLimB.onclick=()=>{c.lim=c.lim?0:1;Ho();pinta()};document.getElementById("hud").appendChild(huLimB);pinta()}'
        # fica logo abaixo de Ajustes; com os painéis escondidos, no canto superior direito
        'function huLimPos(){if(!huLimB)return;const vis=e=>e&&e.getClientRects().length&&getComputedStyle(e).display!=="none"?e.getBoundingClientRect():null;'
        'const mr=vis(document.getElementById("menu"));if(!mr||!mr.height){huLimB.style.top="max(10px,env(safe-area-inset-top))";huLimB.style.right="max(12px,env(safe-area-inset-right))";return}'
        'let t=mr.bottom+6,r=Math.max(8,innerWidth-mr.right);const pr=vis(document.getElementById("placar"));'
        'if(pr&&pr.height&&pr.right>innerWidth-r-44&&pr.top<t+44&&pr.bottom>t)r=innerWidth-pr.left+6;huLimB.style.top=t+"px";huLimB.style.right=r+"px"}'
        # caixinhas (temas, equipe, falas) pequenas de longe, crescendo até o tamanho normal ao se aproximar
        'const huV=new ga.Vector3(),huGr=matchMedia("(pointer:coarse)").matches;window.huK=(x,y,z)=>{const d=ti.position.distanceTo(huV.set(x,y,z));'
        'return"translate(-50%,-100%) scale("+Math.max(huGr?.72:.62,Math.min(1,6/d)).toFixed(3)+")"};'
        # abertura: nunca fica presa no "Bom plantão"
        'function huPronta(){try{if(Mi.compileAsync)return Promise.race([Mi.compileAsync(ja.cena,ti).catch(()=>{}),new Promise(r=>setTimeout(r,12e3))])}catch(x){}return Promise.resolve()}'
        'function huTrava(x,m){x&&console.error("hospital:",x);const e=te("#fade");if(!e)return;e.classList.add("on");if(!e.querySelector(".hu-tenta")){'
        'const d=document.createElement("div");d.className="hu-tenta";d.innerHTML=`<p>${m||"A ala está demorando para abrir."}</p><button type="button" class="bt o">Tentar de novo</button><small>O seu progresso está salvo.</small>`;'
        'd.querySelector("button").onclick=()=>{try{Ho()}catch(z){}location.reload()};e.appendChild(d)}}'
        'let huEsp=null;function huBot(on){for(const q of["#ent","#cpe","#cma"]){const b=te(q);if(!b)continue;if(on){b.dataset.huT||(b.dataset.huT=b.textContent);if(q==="#ent")b.textContent="Carregando o hospital…";b.disabled=!0;b.setAttribute("aria-busy","true")}'
        'else if(b.dataset.huT){b.textContent=b.dataset.huT;delete b.dataset.huT;b.disabled=!1;b.removeAttribute("aria-busy")}}}'
        'function huEspera(o){huEsp=o||huEsp||1;huBot(1)}'
        'if(document.readyState==="loading"){const t=setInterval(()=>{document.readyState==="loading"?huBot(1):clearInterval(t)},300);'
        'document.addEventListener("DOMContentLoaded",()=>{clearInterval(t);huBot(0);const f=huEsp;huEsp=null;f&&uo==="capa"&&ip(typeof f==="function"?f:void 0)},{once:!0})}'
        'setInterval(()=>{const e=te("#fade");e&&e.huT&&e.classList.contains("on")&&Date.now()-e.huT>3e4&&huTrava(null)},2e3);'
        'setTimeout(()=>{try{Mi.domElement.addEventListener("webglcontextlost",v=>{v.preventDefault();huTrava(null,"A imagem do hospital parou de responder.")})}catch(x){}},0);'
        'function huArruma(){const st=document.documentElement.style,H=innerHeight,W=innerWidth,cs=e=>getComputedStyle(e),'
        'V=id=>{const e=document.getElementById(id);return e&&e.getClientRects().length&&cs(e).display!=="none"&&cs(e).visibility!=="hidden"?e:null},Z=e=>parseFloat(cs(e).zoom)||1,B=e=>e.getBoundingClientRect();'
        'const ret=matchMedia("(pointer:coarse)").matches&&H>W;document.body.classList.toggle("hu-retrato",ret);'
        'if(ret){const m=V("menu"),mb=m?B(m).bottom:0;let y=mb+6;for(const id of["onde","placar","vdn-miss","hu-plantao"]){const e=V(id);if(!e)continue;st.setProperty("--huY-"+id,y+"px");y=B(e).bottom+6}'
        # caixa do chamado: em pé, abaixo do olhinho (aberta, abaixo da pilha da esquerda); deitado e no computador, na posição antiga
        # (meio da tela, à direita). Se ali encostar em algum painel, procura a altura livre mais próxima e, se preciso, sai da frente do olhinho.
        '}{const c=V("chama"),l=V("hu-lim");if(!c){st.removeProperty("--huY-chama");st.removeProperty("--huR-chama")}else{'
        'const ab=c.classList.contains("ab"),z=Z(c),cr=B(c),w=cr.width,h=cr.height,ids=["menu","onde","placar","vdn-miss","hu-plantao","hu-lim","mini","prox","joy","acao","vdn-acao"],'
        'obs=ids.map(V).filter(Boolean).map(B).filter(r=>r.width>0&&r.height>0),livre=(t,r)=>{const L=W-r-w,R=W-r;if(t<4||t+h>H-4||L<4)return 0;'
        'return obs.every(o=>!(L<o.right+4&&R>o.left-4&&t<o.bottom+4&&t+h>o.top-4))};let ini,rs=[10],ts=[];'
        'if(ret){const lb=l?B(l).bottom+8:0;let sb=0;if(ab)for(const id of["onde","placar","vdn-miss","hu-plantao"]){const e=V(id);e&&(sb=Math.max(sb,B(e).bottom+8))}'
        'ini=Math.max(lb,sb);for(let t=ini;t<H;t+=8)ts.push(t)}'
        'else{ini=H/2-86;l&&rs.push(W-B(l).left+8);const mj=V("mini");mj&&rs.push(W-B(mj).left+8);for(let d=0;d<H;d+=8)ts.push(ini-d,ini+d)}'
        'let pt=ini,pr=10;fora:for(const r of rs)for(const t of ts)if(livre(t,r)){pt=t;pr=r;break fora}'
        'st.setProperty("--huY-chama",(pt/z).toFixed(1)+"px");st.setProperty("--huR-chama",(pr/z).toFixed(1)+"px")}}'
        # deitado e no computador: o nome da ala, por mais longo, para antes do menu (quebra a linha em vez de passar por baixo)
        '{const o=V("onde"),m=V("menu");if(!ret&&o&&m){const ol=B(o).left,ml=B(m).left;ml>ol+120?st.setProperty("--huW-onde",((ml-ol-10)/Z(o)).toFixed(0)+"px"):st.removeProperty("--huW-onde")}else st.removeProperty("--huW-onde")}'
        'const pr=V("prox"),mi=V("mini"),pt=pr?B(pr).top:H-8;if(mi)st.setProperty("--huMiniB",((H-pt+8)/Z(mi)).toFixed(1)+"px");'
        'const ob=[pr,mi,V("joy")].filter(Boolean).map(B);for(const id of["acao","vdn-acao"]){const e=V(id);if(!e)continue;const r=B(e);let b=14;'
        'for(const o of ob)if(r.left<o.right+6&&r.right>o.left-6)b=Math.max(b,H-o.top+8);st.setProperty("--huB-"+id,(b/Z(e)).toFixed(1)+"px");ob.push(B(e))}}'
        'addEventListener("resize",()=>setTimeout(()=>{try{huArruma();huLimPos()}catch(x){}},60));'
        'let huIni=0;function huCamIni(){if(huIni)return;huIni=1;huLim();if(Oa.cfg.cam==="l")re.d=14;else if(Oa.cfg.cam==="p")re.d=4.2}'
        'let huLimAv=0;function huLimAviso(){if(huLimAv||uo!=="mundo"||!Oa.cfg.lim||Oa.cfg.limAv)return;huLimAv=1;Oa.cfg.limAv=1;Ho();'
        'setTimeout(()=>Ws("Toque no olho, no canto superior direito, para ver o menu, o mapa, o crachá e as missões."),1500)}')
    HU_CAM_CSS = (
        '#hu-lim{right:12px;top:76px;display:flex;align-items:center;justify-content:center;width:42px;height:42px;padding:0;border-radius:50%;'
        'border:1px solid rgba(255,255,255,.35);background:rgba(23,40,77,.88);color:#fff;font:600 .82em var(--T);cursor:pointer}'
        'body.hu-limpo #placar,body.hu-limpo #onde,body.hu-limpo #menu,body.hu-limpo #mini,body.hu-limpo #vdn-miss,body.hu-limpo #hu-plantao{display:none!important}'
        # chamado de emergência: um quadradinho vermelho pulsando; tocar abre o texto com Atender e dispensar
        '#chama{left:auto!important;right:10px!important;top:calc(50% - 86px)!important;transform:none!important;width:auto!important;max-width:min(420px,82vw);padding:10px 14px!important;gap:10px}'
        '#chama.ab{flex-wrap:wrap;justify-content:flex-end}#chama.ab>span{flex:1 1 100%}.chip,.vtag,#vdn-oi{transform-origin:50% 100%}#fade .hu-carr{display:block;margin-top:14px;font:500 .42em var(--T);color:#cfd9ea;opacity:0;animation:huCarr 1.4s ease-in-out .9s infinite}@keyframes huCarr{0%,100%{opacity:.35}50%{opacity:1}}#fade .hu-tenta{pointer-events:auto;margin-top:18px;font:500 .45em var(--T);color:#fff;display:flex;flex-direction:column;align-items:center;gap:10px}#fade .hu-tenta small{color:#cfd9ea}'
        '#chama:not(.ab){width:52px!important;height:52px;padding:0!important;justify-content:center;border-radius:12px;background:#d4142c!important;border-color:#ffb3bb!important;cursor:pointer;animation:huPisca 1.2s ease-in-out infinite}'
        '#chama:not(.ab)>*{display:none}#chama:not(.ab)::before{content:"!";font:800 30px/1 var(--T);color:#fff}'
        '@keyframes huPisca{0%,100%{box-shadow:0 0 0 0 rgba(255,45,70,.75);filter:brightness(1)}50%{box-shadow:0 0 0 11px rgba(255,45,70,0);filter:brightness(1.4)}}'
        '@media(prefers-reduced-motion:reduce){#chama:not(.ab){animation:none;box-shadow:0 0 0 3px #ff8a96}}'
        # celular deitado: sobra pouca altura, então os painéis encolhem e respeitam o recorte da câmera
        '@media (pointer:coarse) and (orientation:landscape) and (max-height:540px){'
        '#placar,#onde,#menu,#prox,#vdn-miss,#acao,#vdn-acao,#chama.ab{zoom:.72}#hu-plantao{font-size:.6em!important;padding:4px 9px!important}#mini{zoom:.55}#joy{zoom:.8}'
        '#placar,#onde,#hu-plantao,#vdn-miss,#prox,#joy{margin-left:env(safe-area-inset-left)}#menu,#mini,#chama{margin-right:env(safe-area-inset-right)}'
        '.chip{font-size:.74em;max-width:170px}'
        '#placar{left:14px!important;right:auto!important;top:11px!important;width:212px!important;padding:9px 14px!important}'
        '#onde{left:236px!important;right:auto!important;top:11px!important;max-width:min(360px,40vw)!important;padding:8px 18px!important;max-height:none}'
        '#menu{left:auto!important;right:14px!important;top:11px!important;gap:4px!important;padding:5px!important}'
        '#vdn-miss{left:14px!important;right:auto!important;top:96px!important;max-width:300px!important}'
        '#prox{top:auto!important;bottom:14px!important;left:190px!important;max-width:60vw!important}'
        '#joy{left:16px!important;bottom:18px!important}'
        '#acao{bottom:22px!important;max-width:min(560px,50vw)!important}#vdn-acao{left:50%!important;right:auto!important;transform:translateX(-50%)!important;bottom:96px!important}'
        '#mini{width:292px!important;padding:8px!important;right:14px!important;bottom:14px!important}'
        '#aula{width:min(62vw,760px);font-size:.9em;padding-right:env(safe-area-inset-right)}#aula header{padding:6px 14px 0}#aula h1{font-size:1.05em}#aula .set{font-size:.74em;margin-bottom:0}'
        '#aula .abas{margin-top:4px}#aula .abas button{padding:6px 11px;font-size:.86em}#corpo{padding:10px 14px}'
        '#modal{padding:6px calc(8px + env(safe-area-inset-right)) 6px calc(8px + env(safe-area-inset-left))!important}#cx{max-height:100%;font-size:.9em}#cx header{padding:7px 16px}#cx header h2,#cx header h3{font-size:1.05em}#cx .cc{padding:10px 16px}}'
        # Próxima aula e Elevador sempre no canto inferior direito; o minimapa logo acima deles;
        # cartões do tema e da missão sobem até não cobrir nada (posições calculadas em huArruma)
        '#prox{left:auto!important;right:max(14px,env(safe-area-inset-right))!important;top:auto!important;bottom:max(14px,env(safe-area-inset-bottom))!important;justify-content:flex-end;max-width:min(60vw,640px)!important}'
        '#mini{bottom:var(--huMiniB,14px)!important}#acao{bottom:var(--huB-acao,26px)!important}#vdn-acao{bottom:var(--huB-vdn-acao,92px)!important}'
        # celular em pé: uma pilha à esquerda (ala, crachá, plantão do dia, relógio), olho e chamado à direita, sem nada por cima de nada
        'body.hu-retrato #prox{right:10px!important;bottom:12px!important;max-width:calc(100% - 168px)!important}body.hu-retrato #joy{left:14px!important;bottom:14px!important}body.hu-retrato #mini{right:10px!important}'
        # celular em pé: os quatro cartões da esquerda com a mesma largura, o mesmo recuo e o mesmo espaço entre eles, bem compactos
        'body.hu-retrato #onde,body.hu-retrato #placar,body.hu-retrato #vdn-miss,body.hu-retrato #hu-plantao{left:10px!important;right:auto!important;'
        'width:min(236px,calc(100% - 78px))!important;max-width:none!important;min-width:0!important;box-sizing:border-box;padding:6px 10px!important;border-radius:12px!important;font-size:12px!important}'
        'body.hu-retrato #onde{max-height:none;white-space:normal}body.hu-retrato #onde b,body.hu-retrato #onde small{white-space:normal;overflow-wrap:anywhere}body.hu-retrato #onde b{font-size:1.18em}body.hu-retrato #onde small{font-size:.95em}'
        'body.hu-retrato #placar{gap:8px}body.hu-retrato #placar b{font-size:1.1em}body.hu-retrato #placar .barra{min-width:0;height:5px}'
        'body.hu-retrato #vdn-miss .vm-s{margin:1px 0 4px}body.hu-retrato #vdn-miss .bt{padding:4px 10px;font-size:.95em}'
        'body.hu-retrato #hu-plantao small{font-size:.9em}'
        'body.hu-retrato #onde{top:var(--huY-onde)!important}body.hu-retrato #placar{top:var(--huY-placar)!important}body.hu-retrato #vdn-miss{top:var(--huY-vdn-miss)!important}body.hu-retrato #hu-plantao{top:var(--huY-hu-plantao)!important}'
        '#chama{top:var(--huY-chama,calc(50% - 86px))!important;right:var(--huR-chama,10px)!important}#onde{max-width:var(--huW-onde,34vw)!important;box-sizing:border-box}@media (pointer:coarse) and (orientation:landscape) and (max-height:400px){#hu-plantao small{display:none}}'
        'body.hu-retrato #chama{top:var(--huY-chama)!important}body.hu-retrato #chama.ab{left:10px!important;right:10px!important;max-width:none}'
        'body.hu-retrato #acao,body.hu-retrato #vdn-acao{left:10px!important;right:10px!important;transform:none!important;max-width:none!important}')
    for velho, novo in [
        ("function aP(){", HU_CAM + "function aP(){"),
        ("</style>", HU_CAM_CSS + "</style>"),
        ("if(cam.y<4.2)ab=false;", "if(window.__huAberto)ab=true;else if(cam.y<4.2)ab=false;"),
        ('te("#chama").style.display="flex"}te("#chama").onclick=o=>{let a=o.target.closest("button");if(a)',
         'te("#chama").classList.remove("ab"),te("#chama").setAttribute("role","button"),te("#chama").setAttribute("aria-label","Emergência: toque para ver o chamado"),te("#chama").style.display="flex"}'
         'te("#chama").onclick=o=>{let a=o.target.closest("button");if(!a&&!te("#chama").classList.contains("ab")){te("#chama").classList.add("ab");return}if(a)'),
        ('t==="q"&&(e.fixo=1)', 't==="q"&&(e.fixo=1),t==="cam"&&(re.d={p:4.2,m:7,l:14}[s.dataset.v])'),
        ('<h3>Tamanho do texto</h3>', '<h3>Distância da câmera</h3><div class="lin">${i("cam","p","Perto")}${i("cam","m","Média")}${i("cam","l","Longe")}</div>'
         '<p class="meta">Longe mostra a ala vista de cima, sem o teto. A pinça e a roda do mouse continuam ajustando dentro de cada distância.</p><h3>Tamanho do texto</h3>'),
    ]:
        assert texto.count(velho) == 1, velho[:60]
        texto = texto.replace(velho, novo, 1)
    for velho, novo in [
        # a página é grande e chega aos poucos: entrar só quando todas as camadas do jogo já rodaram
        ('function ip(o){', 'function ip(o){if(document.readyState==="loading"){huEspera(o);return}'),
        ('te("#ent").onclick=()=>ip();', 'te("#ent").onclick=()=>ip();document.readyState==="loading"&&huBot(1);'),
        # o painel da plataforma abre na fachada do hospital; quem entra escolhe na tela de abertura
        ('const yE=X.yE;', 'const yE=(X&&X.yE)||{};'),
        ('X.gente().limpa()}', 'X&&X.gente&&X.gente().limpa()}'),
        ("balao.style.top=(1-vp.y)/2*innerHeight+'px'}", "balao.style.top=(1-vp.y)/2*innerHeight+'px';window.huK&&(balao.style.transform=window.huK(oiN.g.position.x,2.05,oiN.g.position.z))}"),
        ('var $c=(o,a)=>{let e=te("#fade");e.innerHTML=o,e.classList.add("on"),setTimeout(()=>{a(),setTimeout(()=>e.classList.remove("on"),160)},340)}',
         'var $c=(o,a)=>{let e=te("#fade"),p=String(o).split("<br>"),t=p.pop();e.innerHTML=\'<div class="hu-ld"><svg class="hu-ld-m" viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="12"/><path d="M19.5 11h9v8.5H37v9h-8.5V37h-9v-8.5H11v-9h8.5z"/></svg><div class="hu-ld-s">\'+(p.length?p.join(" · "):"Hospital Universitário Dr. Luís Silva")+\'</div><div class="hu-ld-t">\'+t+\'</div><div class="hu-ld-b"><i></i></div><small class="hu-carr" aria-live="polite">Preparando a ala…</small></div>\',e.classList.add("on"),e.huT=0,'
         'setTimeout(()=>{try{a()}catch(x){huTrava(x,"Não foi possível abrir a ala.");return}e.huT=Date.now(),huPronta().then(()=>setTimeout(()=>{e.huT=0,e.classList.remove("on")},160))},340)}'),
    ]:
        assert texto.count(velho) == 1, velho[:60]
        texto = texto.replace(velho, novo)
    # etiquetas da equipe não se sobrepõem: fica a de quem está mais perto
    for velho, novo in [
        ("n.tag.style.display='';n.tag.style.left=((vp.x+1)/2*innerWidth)+'px';n.tag.style.top=((1-vp.y)/2*innerHeight)+'px'}\n  const perto=",
         "n.sx=(vp.x+1)/2*innerWidth;n.sy=(1-vp.y)/2*innerHeight;n.tag.style.display='';n.tag.style.left=n.sx+'px';n.tag.style.top=n.sy+'px';window.huK&&(n.tag.style.transform=window.huK(n.x,2.15,n.z))}\n"
         "  {const u=[];for(const n of eqAtivos.filter(n=>n.tag.style.display!=='none').sort((a,b)=>a.d-b.d)){if(u.some(m=>Math.abs(m.sx-n.sx)<150&&Math.abs(m.sy-n.sy)<46))n.tag.style.display='none';else u.push(n)}}\n  const perto="),
    ]:
        assert texto.count(velho) == 1, velho[:60]
        texto = texto.replace(velho, novo)

    # personagens novos (versão atual do jogo de referência): peças com rosto, cabelo, roupas e mãos realistas,
    # texturas do MakeHuman (CC0). Troca o bloco antigo de pessoas inteiro; a interface é a mesma.
    novo = gzip.open(os.path.join(AQUI, "pessoas2.js.gz"), "rt", encoding="utf-8").read()
    # pijama de plantão (azul e verde): a blusa fica colada no corpo e, com o braço levantado ou na cintura, a pele e a calça
    # atravessavam o tecido. "inf" empurra a peça para fora ao longo da normal (em metros), não só para a frente como "em".
    for velho, nv in [
        ("if(kA.em)for(let hA=2;hA<OA.length;hA+=3)OA[hA]>.03&&(OA[hA]+=kA.em);",
         "if(kA.em)for(let hA=2;hA<OA.length;hA+=3)OA[hA]>.03&&(OA[hA]+=kA.em);"
         # a borda da peça (barra, gola, manga e a costura com a outra peça) fica no lugar, para não abrir fresta
         "if(kA.inf){const nI=yA(eA,OA),kI=eA.k,iI=eA.i[0],eI=new Map,bI=new Uint8Array(eA.g);"
         "for(let t=0;t<iI.length;t+=3)for(let j=0;j<3;j++){let a=kI[iI[t+j]],b=kI[iI[t+(j+1)%3]];if(a>b){const z=a;a=b;b=z}const y=a*65536+b;eI.set(y,(eI.get(y)||0)+1)}"
         "eI.forEach((c,y)=>{c===1&&(bI[Math.floor(y/65536)]=1,bI[y%65536]=1)});"
         "for(let hA=0;hA<eA.n;hA++){const q=kI[hA];if(bI[q])continue;const g=q*3;OA[hA*3]+=nI[g]*kA.inf;OA[hA*3+1]+=nI[g+1]*kA.inf;OA[hA*3+2]+=nI[g+2]*kA.inf}}"),
        ('oA("pijF",X,{...hA,em:.004}),oA("teeC",X,{...hA,em:.004})', 'oA("pijF",X,{...hA,em:.004,inf:.008}),oA("teeC",X,{...hA,em:.004,inf:.008})'),
        ('oA("pijF",X,{...hA,t:"liso"}),oA("teeC",X,hA)', 'oA("pijF",X,{...hA,t:"liso",inf:.008}),oA("teeC",X,{...hA,inf:.008})'),
        # calça do pijama: com o joelho dobrado (sentado), o joelho furava o tecido
        ('oA("calca",D,hA),cA("tenis",f(X,"#ffffff",.82),{r:.7})', 'oA("calca",D,{...hA,inf:.005}),cA("tenis",f(X,"#ffffff",.82),{r:.7})'),
    ]:
        assert novo.count(velho) == 1, velho[:50]
        novo = novo.replace(velho, nv)
    # camiseta, blusa do pijama e camisa saíam como uma caixa: frente reta do peito à cintura, lados retos e ombro
    # horizontal. Ajusta a malha uma vez, ao carregar (função só da posição, para as costuras entre frente e costas
    # continuarem fechadas): afina a cintura, recolhe a barriga e a lombar e deixa o ombro cair. Os limites respeitam
    # o que fica por baixo: o cós da calça vai até y 1,0 (x 0,165, z 0,138), e o colo começa em y 1,26.
    HU_MOLDA = (
        'function huMolda(n,m){if(!/^(teeF|teeC|pijF|camisa)$/.test(n))return;const p=m.p,'
        # peso do ajuste no tronco: 0 até o cós (y 1,0), máximo na cintura (y 1,14), 0 de novo no peito (y 1,30)
        'w=y=>{const t=y<1||y>1.3?0:y<1.14?(y-1)/.14:(1.3-y)/.16;return t*t*(3-2*t)};'
        'for(let i=0;i<m.n;i++){let x=p[i*3]/1e4,y=p[i*3+1]/1e4,z=p[i*3+2]/1e4;const a=Math.abs(x),k=w(y);'
        # cintura até 14% mais fina; barriga recua até 22% e a lombar até 24% (a partir do centro do tronco, z 0,03)
        'x*=1-.14*k;z=.03+(z-.03)*(1-(z>.03?.22:.24)*k);'
        # ombro caído: do fim do colo (x 0,18) para fora, desce até 2,2 cm
        'if(a>.18&&y>1.36)y-=Math.min(.022,(a-.18)*.32)*Math.min(1,(y-1.36)/.06);'
        'p[i*3]=Math.round(x*1e4);p[i*3+1]=Math.round(y*1e4);p[i*3+2]=Math.round(z*1e4)}}'
    )
    for velho, nv in [
        ("const LA=$.buffer", HU_MOLDA + "const LA=$.buffer"),
        ("(UA.m[E])),", "(UA.m[E]),huMolda(E,KA[E]),KA[E]),"),
    ]:
        assert novo.count(velho) == 1, velho[:50]
        novo = novo.replace(velho, nv)
    # dobras de tecido pintadas na textura da camiseta (dobras.py): sem elas o tronco liso parecia um balão
    import dobras
    tam0 = len(novo)
    novo, texels = dobras.aplica(novo)
    assert texels > 20000, texels
    print(f"dobras: {texels} texels da camiseta, pessoas2 {tam0 // 1024} -> {len(novo) // 1024} KB")
    # posturas (posturas.py): o boneco sentado não estende mais os antebraços para a frente; cada um tem uma pose
    # (mãos no colo, no peito, na barriga, celular, livro, tablet...) e há o boneco em pé (empe).
    # As mãos seguem a cadeia de ossos de T(): a palma fica a (0, -0,36, 0,035) m do cotovelo, no osso do antebraço.
    HUP = open(os.path.join(AQUI, "posturas_angulos.json"), encoding="utf-8").read().strip()
    K_V = ('function K(E,s,X,AA,V={}){const PA=V.fem!==void 0?V.fem:Math.random()<.5,G=X==="#fbfaf6",B=IA(V.idade==="cri"?"c":PA?"f":"m")[8][1];'
           'E.at(0,.545-B,-.12,0,()=>T(E,{pele:s,cab:AA,uni:G?N(["#1f7a8c","#2f6fc4","#5a6b9b"]):X,jaleco:G,cabelo:N(PA?["longo","chanel","coque","rabo","cacho","tranca"]:["curto","lateral","careca","topete","afro"]),fem:PA,tipo:G?0:"visita",...V},'
           '{...d,cabeca:[.04,(Math.random()-.5)*.6,0],corpo:[-.05,0,0]}))}')
    K_N = ('const HUP=' + HUP + ';'
           'function huMaos(o,X){const V=jA({...o,npc:1}),G=GA(V.os),M=[];h.forEach((j,c)=>{const J=new u.Matrix4().makeRotationFromEuler(new u.Euler(...X[j]||[0,0,0]));J.setPosition(...G[c]);M[c]=EA[c]<0?J:M[EA[c]].clone().multiply(J)});'
           'const k=Math.hypot(...G[5])/.254,f=c=>new u.Vector3(0,-.36*k,.035*k).applyMatrix4(M[c]);return{r:f(5),l:f(7),olho:new u.Vector3().setFromMatrixPosition(M[3])}}'
           # celular, tablet ou livro aberto entre as mãos, com a face virada para os olhos
           'function huObj(E,o,X,ob){if(!ob)return;const m=huMaos(o,X),c=m.r.clone().add(m.l).multiplyScalar(.5),dv=m.olho.clone().sub(c),a=Math.atan2(dv.y,-dv.z);'
           'E.tilt(c.x,c.y+.012,c.z+.012,a,0,0,()=>{if(ob==="livro"){const k=N(["#8c2f39","#2f5d8c","#2e7d5b","#c9a227","#5a3d7a"]);'
           'for(const i of[-1,1]){E.box(i*.074,0,.006,.15,.215,.012,k,{r:.004,ry:i*.22});E.box(i*.07,0,-.004,.138,.2,.014,"#f6f1e4",{ry:i*.22})}}'
           'else{const t=ob==="tablet",w=t?.19:.072,hh=t?.26:.148;E.box(0,0,0,w,hh,.011,t?"#2a2f38":"#1b1f27",{r:.008});E.box(0,0,-.0062,w*.9,hh*.9,.002,"#7fc1ef",{m:"luz"})}})}'
           'function huPose(ps,sent){const y=(Math.random()-.5)*(ps.obj?.25:.5);return{...(sent?d:{}),...ps,cabeca:[ps.cabeca[0]+(sent?.0:0),y,0]}}'
           'function K(E,s,X,AA,V={}){const PA=V.fem!==void 0?V.fem:Math.random()<.5,G=X==="#fbfaf6",B=IA(V.idade==="cri"?"c":PA?"f":"m")[8][1],'
           'pn=V.pose,ps=pn&&HUP[pn],'
           'o={pele:s,cab:AA,uni:G?N(["#1f7a8c","#2f6fc4","#5a6b9b"]):X,jaleco:G,cabelo:N(PA?["longo","chanel","coque","rabo","cacho","tranca"]:["curto","lateral","careca","topete","afro"]),fem:PA,tipo:G?0:"visita",...V},'
           'Xp=ps?huPose(ps,1):{...d,cabeca:[.04,(Math.random()-.5)*.6,0],corpo:[-.05,0,0]};'
           'E.at(0,.545-B,-.12,0,()=>{T(E,o,Xp);ps&&huObj(E,o,Xp,ps.obj)})}'
           # boneco em pé, parado numa pose (p_aflito, p_costas, p_barriga, p_celular)
           'function huPe(E,s,X,AA,V={}){const PA=V.fem!==void 0?V.fem:Math.random()<.5,ps=HUP[V.pose]||HUP.p_aflito,'
           'o={pele:s,cab:AA,uni:X,cabelo:N(PA?["longo","chanel","coque","rabo","cacho","tranca"]:["curto","lateral","careca","topete","afro"]),fem:PA,tipo:"visita",...V},Xp=huPose(ps,0);T(E,o,Xp);huObj(E,o,Xp,ps.obj)}')
    for velho, nv in [
        (K_V, K_N),
        ("sentada:K,mae:U", "sentada:K,empe:huPe,mae:U"),
        # paciente deitado respeita o sexo e o cabelo pedidos (quem está na maca é quem fala)
        ('cabelo:s.barriga?"longo":G,fem:s.barriga?1:void 0', 'cabelo:s.barriga?"longo":s.cabelo||G,fem:s.barriga?1:s.fem'),
        # deitado: braços ao longo do corpo, não mais abertos para o alto
        ('{cabeca:[.3,(Math.random()-.5)*.5,0],be:[-.1,0,-.16],bd:[-.1,0,.16],cote:[-.24,0,.3],cotd:[-.24,0,-.3]}',
         '{...HUP.deitado,cabeca:[.3,(Math.random()-.5)*.5,0]}'),
    ]:
        assert novo.count(velho) == 1, velho[:50]
        novo = novo.replace(velho, nv)
    novo = personagens(novo)
    novo = rocketbox(novo)
    # quem espera sentado (longarinas, poltronas, salas): mãos no colo, celular, livro, tablet ou curvado, sorteado
    velho = 'function Ls(o,a,e,i){gente().sentada(o,a,e,i)}'
    assert texto.count(velho) == 1
    texto = texto.replace(velho, 'function Ls(o,a,e,i,x){gente().sentada(o,a,e,i,{...(e==="#fbfaf6"?{}:{pose:He(["colo","colo2","celular","celular","celular","livro","tablet","colo","aflito","celular","livro","colo2","tablet","colo"])}),...x})}')
    # quem senta em poltrona vai mais à frente (assento fundo; antes as pernas atravessavam o assento)
    for v0, v1 in (("e%2&&Ls(o,He(Ne.PELES),He([\"#e6dcc9\",\"#c0506b\",\"#2e8b62\"]),He(Ne.CAB))", "e%2&&Ls(o,He(Ne.PELES),He([\"#e6dcc9\",\"#c0506b\",\"#2e8b62\"]),He(Ne.CAB),{pol:1})"),
                   ("()=>Ls(o,He(Ne.PELES),\"#e6dcc9\",\"#8f8d8a\"))},sofa:", "()=>Ls(o,He(Ne.PELES),\"#e6dcc9\",\"#8f8d8a\",{pol:1}))},sofa:"),
                   ("X.Pa.poltrona(o,'#2aa6a0');X.gente().sentada(o,X.He(X.Ne.PELES),'#e0c56b',X.He(X.Ne.CAB))", "X.Pa.poltrona(o,'#2aa6a0');X.gente().sentada(o,X.He(X.Ne.PELES),'#e0c56b',X.He(X.Ne.CAB),{pol:1})")):
        if v0 in texto: texto = texto.replace(v0, v1)
        else: print("aviso: poltrona não achada:", v0[:50])
    a = texto.index("window.__vdnPecas=")
    b = texto.index("\n", a)
    texto = texto[:a] + "/* peças das pessoas: ver ferramentas/hospital-universitario/pessoas2.js.gz */" + texto[b:]
    a = texto.index("window.__vdnPessoas=")
    fim = "return{limpa,avatar,anda,paciente,sentada,mae,estatica,bebe,SENTA,mat,cache,mistura}};"
    b = texto.index(fim, a) + len(fim)
    texto = texto[:a] + novo + texto[b:]
    # o crachá continua com as mesmas opções: traduz para os nomes do boneco novo
    velho = "gb=()=>window.__huVisual.opcoes(Oa.av,Ne)"
    assert texto.count(velho) == 1
    texto = texto.replace(velho, "gb=()=>{const a=Oa.av,o=window.__huVisual.opcoes(a,Ne),c=a.corpo||1;"
        "o.cabelo=a.touca?'curto':({militar:'raspado',social:'social',lateral:'lateral',topete:'topete',degrade:'social',crespo:'afro',cachom:'cacho',curto:'curto',careca:'raspado',"
        "longo:'longo',chanel:'chanel',rabo:'rabo',coque:'coque',cacho:'cacho',afro:'afro',trancas:'tranca',pixie:'franja'})[a.cabelo]||(o.fem?'longo':'social');"
        "delete o.extra;delete o.livre;delete o.iris;delete o.batom;o.oculos=a.oculos?1:0;o.barba=o.fem?0:a.barba===1?1:a.barba===2?2:a.bigode?3:0;"
        "if(c<1)o.peso=-.6;else if(c>1.2)o.peso=.5;else if(c>1)o.forca=.6;delete o.corpo;o.rb=a.rb||(window.__huRBX&&window.__huRBX.padrao(o));return o}")

    # revisão geral: textos de celular, busca, contagem da capa e chip da missão longe do controle
    for velho, novo in [
        ('Ws("Toque em um leito ou use as setas para andar. A tecla E abre a aula.")',
         'Ws(matchMedia("(pointer:coarse)").matches?"Use o controle redondo para andar ou toque em um leito para ir até ele.":"Clique em um leito ou use as setas para andar. A tecla E abre a aula.")'),
        ('placeholder="Digite um assunto: sífilis, gotejamento, NR-32, morfina…"',
         'placeholder="Digite um assunto: sífilis, IAM, pré-eclâmpsia, SUS…"'),
        ('${mP.toLocaleString("pt-BR")} questões da sua plataforma',
         '${(mP+%d).toLocaleString("pt-BR")} questões da sua plataforma' % sum(len(v) for v in EXTRAS.values())),
    ]:
        assert texto.count(velho) == 1, velho[:60]
        texto = texto.replace(velho, novo)
    for velho, novo in [
        ('function Br(o,a,e){ks(),uo="aula",', 'function Br(o,a,e){ks(),uo="aula",document.body.classList.add("hu-aula"),'),
        ('function Jc(){ks(),clearTimeout(Wu),', 'function Jc(){ks(),document.body.classList.remove("hu-aula"),clearTimeout(Wu),'),
    ]:
        assert texto.count(velho) == 1, velho
        texto = texto.replace(velho, novo)
    texto = texto.replace("</style>", ".hu-aula #vdn-miss,.hu-aula #vdn-acao,.hu-aula #hu-plantao{display:none!important}</style>", 1)
    IMG = 'var huIm=q=>q&&q.im?q.im.map(s=>`<a href="../../${s}" target="_blank" rel="noopener"><img class="hu-qim" src="../../${s}" loading="lazy" alt="Imagem da questão"></a>`).join(""):"";'
    for velho, novo in [
        ('<p class="enun">${Ve(d.s).replace(/\\n/g,"<br>")}</p>', '<p class="enun">${Ve(d.s).replace(/\\n/g,"<br>")}</p>${huIm(d)}'),
        ('<p class="enun">${Ve(m.s).replace(/\\n/g,"<br>")}</p>', '<p class="enun">${Ve(m.s).replace(/\\n/g,"<br>")}</p>${huIm(m)}'),
        ('<p class="enun">${Ve(f.q.s)}</p>', '<p class="enun">${Ve(f.q.s)}</p>${huIm(f.q)}'),
    ]:
        assert texto.count(velho) == 1, velho
        texto = texto.replace(velho, novo)
    texto = texto.replace('var tP=o=>{let a=lr(o),ic=huInc(o);', IMG + 'var tP=o=>{let a=lr(o),ic=huInc(o);', 1)
    texto = texto.replace("</style>", ".hu-qim{display:block;max-width:100%;max-height:62vh;margin:10px auto;border-radius:8px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.18)}</style>", 1)
    # sons do ambiente: opção própria em Ajustes, ligada por padrão
    for velho, novo in [
        ('cfg:{q:"m",voz:0,fs:1,som:1}', 'cfg:{q:"m",voz:0,fs:1,som:1,amb:1}'),
        ('<button class="pl ${e.voz?"on":""}" data-t="voz">Narração das aulas</button>',
         '<button class="pl ${e.voz?"on":""}" data-t="voz">Narração das aulas</button><button class="pl ${e.amb?"on":""}" data-t="amb">Sons do ambiente</button>'),
        ('<h3>Som e narração</h3>', '<h3>Som e narração</h3><p class="meta">Sons do ambiente: passos, monitores perto da sala vermelha, da UTI e do centro cirúrgico, e o movimento do hospital.</p>'),
    ]:
        assert texto.count(velho) == 1, velho
        texto = texto.replace(velho, novo)
    # nenhum teste de "qual aula do curso": cartões de referência não viram lacuna, item trocado nem cartão de questão
    for velho, novo in [
        ("const nLac=c=>(corpoCartao(c,1)", "const nLac=c=>c.ref?0:(corpoCartao(c,1)"),
        ("function adultera(t){\n  const usa=[];t.c.forEach((c,ci)=>{", "function adultera(t){\n  const usa=[];t.c.forEach((c,ci)=>{if(c.ref)return;"),
        ("i=-1,r=2;return o.c.forEach((s,t)=>{let n=0;", "i=-1,r=2;return o.c.forEach((s,t)=>{if(s.ref)return;let n=0;"),
    ]:
        assert texto.count(velho) == 1, velho
        texto = texto.replace(velho, novo)
    # ausculta: aba "Ausculta" nas aulas dos temas ligados e um treino na Prática
    import ausculta_catalogo as AC
    pasta_aus = os.path.join(os.path.dirname(SAIDA), "ausculta")
    sons = [s for s in AC.SONS if os.path.exists(os.path.join(pasta_aus, s["arq"]))]
    por_tema = {}
    for s in sons:
        for tm in wc:
            if re.search(s["temas"], tm["t"]):
                por_tema.setdefault(tm["n"], []).append(s["id"])
    dados = {"sons": [{k: v for k, v in s.items() if k != "temas"} for s in sons], "porTema": por_tema}
    with open(os.path.join(pasta_aus, "CREDITOS.md"), "w", encoding="utf-8", newline="\n") as f:
        f.write(AC.creditos_md(sons))
    AUSC_INFO.update(sons=len(sons), reais=sum(1 for s in sons if not s["sim"]), temas=len(por_tema))
    for velho, novo in [
        ('let i=o.q.length,r=[["aula","Aula"],', 'let i=o.q.length,r=[["aula","Aula"],...(window.__huAusc&&window.__huAusc.dados.porTema[o.n]?[["aus","Ausculta"]]:[]),'),
        ('if((o==="tr"||o==="ce"||o==="dis")&&window.__vdnAba)', 'if(window.__huAusc&&window.__huAusc.para(),o==="aus"&&window.__huAusc)return vo.placas([],ue.cor),window.__huAusc.aba(e,a);if((o==="tr"||o==="ce"||o==="dis")&&window.__vdnAba)'),
        ('function Jc(){ks(),', 'function Jc(){ks(),window.__huAusc&&window.__huAusc.para(),'),
        ('Escolha uma, faça e veja a sua nota.</p><div class="gr">${Gc.map(',
         'Escolha uma, faça e veja a sua nota.</p><div class="gr">${window.__huAusc&&window.__huAusc.dados.sons.length?`<button class="sc" style="--c:#c0392b" data-aus="1"><b>Ausculta: que som é este?</b><small>Bulhas, sopros, ruídos pulmonares e abdominais. Ouça e reconheça o achado.</small>${Oa.lab.ausculta?`<small>Melhor resultado: ${Oa.lab.ausculta}%</small>`:""}</button>`:""}${Gc.map('),
        ('o.querySelectorAll("[data-l]").forEach(a=>a.onclick=()=>Hg(a.dataset.l))})}',
         'o.querySelectorAll("[data-l]").forEach(a=>a.onclick=()=>Hg(a.dataset.l));{const z=o.querySelector("[data-aus]");z&&(z.onclick=()=>window.__huAusc.pratica())}})}'),
    ]:
        assert texto.count(velho) == 1, velho
        texto = texto.replace(velho, novo)
    aus_js = open(os.path.join(AQUI, "ausculta.js"), encoding="utf-8").read()
    i = texto.rindex("</body>") if "</body>" in texto else len(texto)
    texto = texto[:i] + "<script>\nwindow.__huAuscDados=" + js(dados) + ";\n" + aus_js + "\n</script>\n" + texto[i:]
    # painel de entrada da aba (fora do 3D): data de abertura, último assunto e questões de hoje
    for velho, novo in [
        ('cfg:{...Oa.cfg,...o.cfg}})}catch{}', 'cfg:{...Oa.cfg,...o.cfg}})}catch{}Oa.ab||(Oa.ab=new Date().toLocaleDateString("pt-BR"),setTimeout(()=>Ho(),0));'),
        ('function Br(o,a,e){ks(),', 'function Br(o,a,e){Oa.ult=o.t,Ho(),ks(),'),
        ('function Fb(o,a){', 'function Fb(o,a){{const d=new Date().toLocaleDateString("pt-BR");Oa.hoje&&Oa.hoje.d===d?Oa.hoje.n++:Oa.hoje={d,n:1}}'),
        ('te("#cpe").onclick=()=>ip(()=>Qi("eu"));', 'te("#cpe").onclick=()=>ip(()=>Qi("eu"));/^#editar/.test(location.hash)&&setTimeout(()=>ip(()=>Qi("eu")),60);'),  # #entrar abre na fachada
    ]:
        assert texto.count(velho) == 1, velho
        texto = texto.replace(velho, novo)
    # a plataforma avisa quando a tela é de toque (alguns navegadores só contam isso ao iframe depois do primeiro toque)
    TOQUE = ('<script>if(/toque/.test(location.hash)&&!matchMedia("(pointer:coarse)").matches){'
             'const mm=window.matchMedia.bind(window);window.matchMedia=q=>/pointer:\\s*coarse/.test(q)?{matches:!0,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:mm(q);'
             'for(const sh of document.styleSheets){try{for(const r of sh.cssRules)if(r.media&&/pointer:\\s*coarse/.test(r.media.mediaText))r.media.mediaText=r.media.mediaText.replace(/\\(pointer:\\s*coarse\\)/g,"all")}catch{}}}</script>')
    assert texto.count("</style></head><body>") == 1
    texto = texto.replace("</style></head><body>", "</style></head><body>" + TOQUE + '<script src="gente/pacote.js"></script>', 1)
    cat_de = {x["id"]: x["categoria"] for x in json.load(open(os.path.join(DATA, "temas.json"), encoding="utf-8"))}
    cats = sorted({cat_de.get(tm["n"], "Outros") for tm in wc})
    painel = {"cats": cats, "t": [[cats.index(cat_de.get(tm["n"], "Outros")), len(tm["q"]) + len(EXTRAS.get(tm["n"], []))] for tm in wc]}
    with open(os.path.join(os.path.dirname(SAIDA), "painel.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(painel, f, ensure_ascii=False, separators=(",", ":"))
    # linhas de título dentro do cartão ("⚖️ Divergência — ...", linha toda em negrito, rótulo curto):
    # aparecem como subtítulo e nunca entram como item da Inspeção (pedido do Guilherme: ficava truncado)
    for velho, novo in [
        ("function tipoLinha(l){return", "const huTit=l=>typeof l==='string'&&(/^\\s*⚖️/.test(l)||/^\\*\\*[^*]+\\*\\*$/.test(l.trim())||(l.length<45&&!/[:\\d=→;,.]/.test(l))||/^[^:→=]{3,45}\\([^)]*\\d{4}\\)$/.test(l.trim()));\nfunction tipoLinha(l){return huTit(l)?' class=\"hu-tit\"':"),
    ]:
        assert texto.count(velho) == 1, velho
        texto = texto.replace(velho, novo)
    # Inspeção reescrita (inspecao.js): troca só número exato em negrito curto, com valor plausível e redondo
    ia = texto.index("/* item adulterado"); ib = texto.index("/* norma e assunto", ia)
    assert texto.count("/* item adulterado") == 1 and "function adultera(t){" in texto[ia:ib]
    texto = texto[:ia] + open(os.path.join(AQUI, "inspecao.js"), encoding="utf-8").read().strip() + "\n" + texto[ib:]
    # Inspeção escrita à mão (inspecao_escrita.json): onde existe, substitui a troca automática de número
    insp = escrita_inspecao({t["n"] for t in wc})
    velho = "function adultera(t){\n"
    assert texto.count(velho) == 1
    texto = texto.replace(velho, "const HU_INSP=" + js(insp) + ";\n" + velho +
                          "  const w=HU_INSP[t.n];if(w&&w.length){const s=um(w);return{t,c:{t:t.t},ci:-1,esc:1,"
                          "it:emb([{l:s.f,ruim:true},...s.v.map(l=>({l,ruim:false}))]),certo:s.certo+' '+s.porque}}\n", 1)
    velho = "Um destes itens de <b>${X.ie(X.ze(a.c.t))}</b> foi adulterado: alguém trocou um número."
    assert texto.count(velho) == 1
    texto = texto.replace(velho, "${a.esc?`Um destes itens sobre <b>${X.ie(a.t.t)}</b> está errado, do jeito que a banca costuma trocar.`:`" + velho + "`}")
    # gancho para o teste automático abrir uma Inspeção direto
    velho = "function reforco(tm){"
    assert texto.count(velho) == 1
    texto = texto.replace(velho, "window.__huInsp={a:t=>adultera(t),abre:t=>{const a=adultera(t);if(!a)return 0;falaOn=true;miniChave='';atualizaAcao();"
                          "roteiro(LUX,'Inspeção',[{tipo:'inspecao',t,a}],()=>fechaFala(),()=>{});return 1}};\n" + velho)
    texto = texto.replace("</style>", ".vcard li.hu-tit{list-style:none;margin:14px 0 4px -18px;font-weight:700;color:#173a6b}.vcard li.hu-tit:first-child{margin-top:4px}</style>", 1)
    # "Lembre de cabeça" com lacunas curtas e poucas por cartão (pedido do Guilherme: ficavam grandes e era preciso tocar em tudo)
    velho_cel = ('const cel=s=>{let h=X.Ve(s);if(!lac)return h;\n    if(!temNegrito){const m=h.match(/^(.{6,80}?[:=])(\\s*)(.{3,})$/);return m?m[1]+m[2]+lacuna(m[3]):h.replace(/(\\d[\\d.,]*(?:\\s?(?:%|mg|mL|cm|mmHg|horas?|dias?|minutos?|semanas?|anos?))?)/,x=>lacuna(x))}\n    return h.replace(/<b>(.+?)<\\/b>/g,(_,x)=>lacuna(x))};')
    assert texto.count(velho_cel) == 1
    texto = texto.replace(velho_cel, open(os.path.join(AQUI, "lembrar.js"), encoding="utf-8").read().strip())
    # negrito colado na palavra seguinte ou anterior ("anastomose**na**"): põe um espaço na exibição
    velho_ve = 'Ve=o=>ie(o).replace(/\\*\\*(.+?)\\*\\*/g,"<b>$1</b>")'
    assert texto.count(velho_ve) == 1
    texto = texto.replace(velho_ve, velho_ve + '.replace(/([A-Za-zÀ-ú,;)])<b>([^<]{3,}?)<\\/b>/g,"$1 <b>$2</b>").replace(/<b>([^<]{3,}?)<\\/b>([A-Za-zÀ-ú(])/g,(m,a,d)=>/^[A-ZÀ-Ý0-9 ]+$/.test(a)&&/[a-zà-ú]/.test(d)?m:"<b>"+a+"</b> "+d)')
    MV = "function marcaVolta(a,x,z,ja){S.volta="
    assert texto.count(MV) == 1
    texto = texto.replace(MV, "function marcaVolta(a,x,z,ja){if(window.__huApagando)return;S.volta=")
    texto = texto.replace("</style>", "@media(pointer:coarse) and (max-width:620px){#vdn-acao{left:152px;right:8px;transform:none;bottom:112px;padding:9px 12px;font-size:.9em}}</style>", 1)

    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    texto = desempenho(texto)
    texto = recepcao(texto)
    texto = acabamento(texto)
    with open(SAIDA, "w", encoding="utf-8", newline="\n") as f:
        f.write(texto)
    with open(os.path.join(os.path.dirname(SAIDA), "questoes-extra.json"), "w", encoding="utf-8", newline="\n") as f:
        f.write(js(EXTRAS))
    print(f"ausculta: {AUSC_INFO.get('sons')} sons ({AUSC_INFO.get('reais')} gravações reais) em {AUSC_INFO.get('temas')} temas")
    print(f"extra: {sum(len(v) for v in EXTRAS.values())} questões da SES-PE e do ENAMED em questoes-extra.json "
          f"({sum(1 for v in EXTRAS.values() for q in v if q.get('im'))} com imagem; {len(IMAGEM_FALTANDO)} sem o arquivo da imagem)")
    nq = sum(len(t["q"]) for t in wc)
    nr = sum(1 for t in wc for q in t["q"] if not q["f"].startswith("Questão comentada"))
    print(f"ok: {len(wc)} temas, {sum(len(t['c']) for t in wc)} cartões, {nq} questões ({nr} de prova real), "
          f"{os.path.getsize(SAIDA) / 1e6:.1f} MB -> {os.path.relpath(SAIDA, RAIZ)}")


if __name__ == "__main__":
    main()
