"""Limpa defeitos de extração em questões do banco.
python limpa.py REPO MINID [--velhas-hifen] [--gravar]
- letras cirílicas/gregas misturadas a palavras latinas -> latinas (preserva símbolos isolados)
- ' ‑ ' / '- -' entre palavras -> hífen
- ligaduras partidas ('tomografi a') e fi/fl perdidos ('defnição') com base no vocabulário do banco
"""
import json, glob, re, sys, collections, unicodedata
REPO, MINID = sys.argv[1], int(sys.argv[2])
VELHAS = '--velhas-hifen' in sys.argv
GRAVAR = '--gravar' in sys.argv

CONF = {'а':'a','е':'e','о':'o','р':'p','с':'c','у':'y','х':'x','і':'i','ј':'j','ѕ':'s','А':'A','В':'B','Е':'E','К':'K','М':'M','Н':'H','О':'O','Р':'P','С':'C','Т':'T','Х':'X','У':'Y',
        'ο':'o','Ο':'O','α':'a','ι':'i','ν':'v','κ':'k','ρ':'p','τ':'t','Α':'A','Β':'B','Ε':'E','Η':'H','Ι':'I','Κ':'K','Μ':'M','Ν':'N','Ο':'O','Ρ':'P','Τ':'T','Χ':'X','Υ':'Y','Ζ':'Z'}
LAT = re.compile(r'[A-Za-zÀ-ÿ]')
WORD = re.compile(r'[^\W\d_]+', re.U)

files = [f for f in glob.glob(REPO + '/data/questoes/*.json') if not f.endswith('indice.json')]
DATA = {f: json.load(open(f, encoding='utf-8')) for f in files}
voc = collections.Counter()
for D in DATA.values():
    for q in D:
        if int(q['id'][1:]) >= MINID: continue
        for t in [q.get('enunciado') or ''] + (q.get('alternativas') or []) + [q.get('comentario') or '']:
            voc.update(w.lower() for w in WORD.findall(t))

def ok(w): return voc[w.lower()] >= 3

NAOJUNTA = {'e', 'ou', 'a', 'até', 'à', 'ao', 'de', 'nem'}
def hifen_partido(t):
    # 'confirmou- se', 'pré- operatória', 'alfa-1- adrenérgico' -> sem espaço depois do hífen
    # preserva 'pré- e pós-operatório' (próxima palavra é conjunção/preposição)
    def j(m):
        if m.group(2).lower() in NAOJUNTA: return m.group(0)
        return m.group(1) + '-' + m.group(2)
    return re.sub(r'(\w)- (\w+)', j, t)

def conf(m):
    w = m.group(0)
    if not LAT.search(w) or all(c not in CONF for c in w): return w
    return ''.join(CONF.get(c, c) for c in w)

def fix_word(m):
    w = m.group(0)
    if ok(w) or len(w) < 4: return w
    best = None
    cands = []
    for i in range(1, len(w)):
        for ins in ('fi', 'fl'):
            cands.append(w[:i] + ins + w[i:])
        if w[i-1] in 'fF':  # ligadura fi/fl virou só f: insufciência, infamatória, radiografa
            for ins in ('i', 'l'):
                cands.append(w[:i] + ins + w[i:])
    if w[-1] in 'fF':
        cands += [w + 'i', w + 'l']
    for c in cands:
        if ok(c) and (best is None or voc[c.lower()] > voc[best.lower()]): best = c
    return best or w

def joinlig(t):
    def j(m):
        a, b = m.group(1), m.group(2)
        c = a + b
        if voc[c.lower()] >= 5 and (not ok(a) or not ok(b)): return c
        return m.group(0)
    return re.sub(r'([^\W\d_]*(?:fi|fl|ti|ff|ft|tt))\s([^\W\d_]+)', j, t)

def limpa(t, so_hifen=False):
    if not t: return t
    o = t
    t = re.sub(r'(\w)\s+‑\s+(\w)', r'\1-\2', t)
    t = re.sub(r'(\w)-\s+-(\w)', r'\1-\2', t)
    if so_hifen: return t
    t = WORD.sub(conf, t)
    t = hifen_partido(t)
    t = joinlig(t)
    t = WORD.sub(fix_word, t)
    return t

mud = collections.Counter(); ex = []
for f, D in DATA.items():
    ch = False
    for q in D:
        nova = int(q['id'][1:]) >= MINID
        if not nova and not VELHAS: continue
        for k in ('enunciado', 'comentario'):
            v = q.get(k)
            n = limpa(v, so_hifen=not nova)
            if n != v:
                q[k] = n; ch = True; mud[q['id']] += 1
                if len(ex) < 40: ex.append((q['id'], k, [(a, b) for a, b in zip(v.split(), n.split()) if a != b][:4]))
        alts = q.get('alternativas') or []
        na = [limpa(a, so_hifen=not nova) for a in alts]
        if na != alts:
            q['alternativas'] = na; ch = True; mud[q['id']] += 1
            if len(ex) < 40: ex.append((q['id'], 'alt', [(a, b) for a, b in zip(alts, na) if a != b][:2]))
    if ch and GRAVAR:
        open(f, 'w', encoding='utf-8', newline='\n').write(json.dumps(D, ensure_ascii=False, separators=(',', ':')) + '\n')
print('questões alteradas:', len(mud))
for e in ex: print(e)
