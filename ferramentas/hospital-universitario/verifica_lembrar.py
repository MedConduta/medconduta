"""Verifica as lacunas do "Lembre de cabeça" em todos os cartões do hospital gerado.

Uso (da raiz): python ferramentas/hospital-universitario/verifica_lembrar.py [amostra]
Roda o corpoCartao do universitario.html no Node, várias vezes por cartão, e conta lacunas ruins:
rótulo, ano/banca/diretriz, linha inteira, pedaço de frase e dígito colado ou palavra curta.
Sai com código 1 se achar alguma.
"""
import json, os, re, subprocess, sys, tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
html = open(os.path.join(RAIZ, "app", "hospital", "universitario.html"), encoding="utf-8").read()
ve = re.search(r'Ve=(o=>ie\(o\)\.replace.*?),ze=', html).group(1)
i = html.index("function corpoCartao"); j = html.index("const nLac", i)
wc, _ = json.JSONDecoder().raw_decode(html[html.index("var wc=") + 7:])
amostra = int(sys.argv[1]) if len(sys.argv) > 1 else 0
js = r"""
const ie=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const X={Ve:%s,ie:s=>s,ze:s=>String(s).replace(/\*\*/g,'')};const tipoLinha=()=>'';
%s
const temas=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));const AM=+process.argv[3];
const PEQ=/^(?:a|o|as|os|e|ou|de|da|do|das|dos|em|no|na|nos|nas|se|que|para|por|com|sem|um|uma|ao|à)$/i;
const ruim={rotulo:[],ano:[],inteira:[],corte:[],colado:[]};let total=0,cartoes=0,sem=0;const am=[];
const tx=x=>x.replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
for(const tm of temas)for(const c of tm.c){if(c.ref)continue;cartoes++;let algum=0;
  for(let r=0;r<4;r++){const h=corpoCartao(c,1);
    const lis=h.split(/<li[^>]*>|<td>/).slice(1);
    for(const li of lis){const m=li.match(/^(.*?)<button class="lac" data-lac="1"[^>]*><span>(.*?)<\/span><\/button>(.*?)(?:<\/li>|<\/td>|$)/s);if(!m)continue;algum=1;if(r)continue;total++;
      const a=tx(m[2]).trim(),antes=tx(m[1]),depois=tx(m[3]);const w=a.split(/\s+/);
      if(/:\s*$/.test(a)||/^(Na prova|Provas?|Estratégia|Evidência|Dica|Pegadinha)\b/i.test(a))ruim.rotulo.push(a);
      if(/\b(19|20)\d{2}\b|\b(SES|ENARE|ENAMED|UERJ|UNESP|SBD|ATLS|AHA|OMS|GOLD|GINA|KDIGO|FEBRASGO)\b/.test(a))ruim.ano.push(a);
      if(!antes.replace(/[•\s]/g,'')&&!depois.replace(/[.\s]/g,''))ruim.inteira.push(a);
      if(PEQ.test(w[w.length-1])||PEQ.test(w[0]))ruim.corte.push(a+' || '+depois.slice(0,20));
      if(/[A-Za-zÀ-ú0-9]$/.test(antes)&&/^[A-Za-zÀ-ú0-9]/.test(a)||/^[A-Za-zÀ-ú0-9]/.test(depois)&&/[A-Za-zÀ-ú0-9]$/.test(a)||/[,.]$/.test(a)||a.length<3)ruim.colado.push(antes.slice(-12)+'['+a+']'+depois.slice(0,12));
      if(AM&&Math.random()<AM/9000)am.push(antes.slice(-50)+' [['+a+']] '+depois.slice(0,40))}}
  if(!algum)sem++}
const n=Object.fromEntries(Object.entries(ruim).map(([k,v])=>[k,v.length]));
console.log(JSON.stringify({cartoes,sem_lacuna:sem,lacunas:total,por_cartao:+(total/(cartoes-sem)).toFixed(2),ruins:n}));
for(const [k,v] of Object.entries(ruim))if(v.length)console.log(k+': '+v.slice(0,8).join(' | '));
if(am.length)console.log('\nAMOSTRA\n'+am.join('\n'));process.exit(Object.values(n).some(x=>x)?1:0);
""" % (ve, html[i:j])
d = tempfile.mkdtemp()
open(os.path.join(d, "v.js"), "w", encoding="utf-8").write(js)
json.dump(wc, open(os.path.join(d, "wc.json"), "w", encoding="utf-8"))
sys.exit(subprocess.run(["node", os.path.join(d, "v.js"), os.path.join(d, "wc.json"), str(amostra)]).returncode)
