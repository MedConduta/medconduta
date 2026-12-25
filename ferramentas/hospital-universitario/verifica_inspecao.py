"""Confere a Inspeção do hospital gerado: roda o adultera() real 6 vezes por tema e conta os itens ruins.

Uso: python verifica_inspecao.py [N]   (N = quantas inspeções mostrar como amostra)
Sai com código 1 se achar algum caso ruim.
"""
import json, os, re, subprocess, sys, tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
HTML = os.path.join(AQUI, "..", "..", "app", "hospital", "universitario.html")
h = open(HTML, encoding="utf-8").read()
a = h.index("const huTit="); b = h.index("\n", a)
i = h.index("/* item adulterado"); j = h.index("/* norma e assunto", i)
k = h.index("var wc=") + 7
wc, _ = json.JSONDecoder().raw_decode(h[k:])
amostra = int(sys.argv[1]) if len(sys.argv) > 1 else 0

js = r"""
const um=a=>a[Math.floor(Math.random()*a.length)],emb=a=>a.slice().sort(()=>Math.random()-.5);
""" + h[a:b] + "\n" + h[i:j] + r"""
const T=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const LIM=/(?:≥|≤|&lt;|&gt;|<|>|~|≈|\bat[ée]|\bmais de|\bmenos de|\bpelo menos|\bacima de|\babaixo de|\bcerca de)\s*$/i;
const R={inspecoes:0,escritas:0,escrita_ruim:0,temas_sem:0,titulo:0,sem_contexto:0,fora_negrito:0,limite:0,intervalo:0,entrega:0,comocai:0},A=[];
for(const t of T){
  for(const c of t.c)if(c.t==='Como cai na prova'&&c.b.some(l=>typeof l==='string'&&l.length<3))R.comocai++;
  let teve=0;
  for(let r=0;r<6;r++){const x=adultera(t);if(!x)continue;teve=1;R.inspecoes++;
    if(x.esc){R.escritas++;if(x.it.filter(i=>i.ruim).length!==1||!x.certo||x.it.some(i=>i.l===x.certo))R.escrita_ruim++;continue}
    for(const it of x.it){const s=it.l.trim();
      if(huTit(s)||/:\s*(?:\*\*)?$/.test(s))R.titulo++;
      else if(!/[:=→]|\s—\s/.test(s)&&s.length<60)R.sem_contexto++}
    const w=x.it.find(i=>i.ruim).l,c=x.certo;let p=0;while(p<c.length&&c[p]===w[p])p++;
    while(p>0&&/\d/.test(c[p-1]))p--;
    const n=c.slice(p).match(/^\d+/)[0],v=w.slice(p).match(/^\d+/)[0],antes=c.slice(0,p),depois=c.slice(p+n.length);
    if(((antes.match(/\*\*/g)||[]).length%2)!==1)R.fora_negrito++;
    const seg=antes.slice(antes.lastIndexOf('**')+2);
    if(LIM.test(seg)||(!seg.trim()&&LIM.test(antes.slice(0,-2))))R.limite++;
    if(/\d\s*(?:a|e|ou|–|-|,)\s*$/.test(antes)||/^\s*(?:a|e|ou|–|-)\s*\d/.test(depois))R.intervalo++;
    const un=(depois.match(/^\s*(\S+)/)||[,''])[1];
    if((/^%/.test(un)&&+v>=100)||(!/^(h|dias?|semanas?|mes|meses|min|°C)/.test(un)&&Math.abs(v-n)/n<.2))R.entrega++;
    if(A.length<+process.argv[3]&&r===0)A.push(t.t+' · '+x.c.t+'\n'+x.it.map(i=>(i.ruim?'  X ':'    ')+i.l).join('\n')+'\n  certo: '+x.certo)}
  if(!teve)R.temas_sem++}
console.log(JSON.stringify(R));if(A.length)console.log('AMOSTRA\n'+A.join('\n\n'))
"""
with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, "v.js"); open(f, "w", encoding="utf-8").write(js)
    g = os.path.join(d, "wc.json"); json.dump(wc, open(g, "w", encoding="utf-8"), ensure_ascii=False)
    r = subprocess.run(["node", f, g, str(amostra)], capture_output=True, text=True, encoding="utf-8")
print(r.stdout, r.stderr)
res = json.loads(r.stdout.splitlines()[0])
ruins = sum(res[x] for x in ("escrita_ruim", "titulo", "sem_contexto", "fora_negrito", "limite", "intervalo", "entrega", "comocai"))
sys.exit(1 if ruins else 0)
