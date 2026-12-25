/* Plantão de 12 horas e ponte com a plataforma MedConduta (gerado junto com o hospital).
   Cada paciente atendido (questão respondida, em qualquer lugar do hospital) vale 1 hora de plantão:
   o plantão começa às 07:00 e acaba às 19:00, com o balanço da madrinha.
   O progresso fica só neste aparelho e não mexe nas respostas e estatísticas da plataforma. */
(()=>{
const CHAVE='medconduta.hu.plantao',HORAS=12,INICIO=7;
const hoje=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
let P;try{P=JSON.parse(localStorage.getItem(CHAVE))}catch(e){}
const novo=()=>({dia:hoje(),n:0,ok:0,l:[]});
if(!P||!Array.isArray(P.l))P=novo();
const grava=()=>{try{localStorage.setItem(CHAVE,JSON.stringify(P))}catch(e){}};
const ie=s=>String(s??'').replace(/[&<>"]/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[a]);
const hora=n=>String(INICIO+Math.min(n,HORAS)).padStart(2,'0')+':00';

/* relógio do plantão no canto da tela */
const css=document.createElement('style');css.textContent=`
#hu-plantao{position:fixed;left:14px;top:100px;z-index:6;padding:7px 13px;font:600 .86em var(--T);display:flex;gap:9px;align-items:center;cursor:pointer;max-width:240px}
#hu-plantao b{color:var(--ouro2);font-size:1.15em}#hu-plantao i{display:block;height:5px;border-radius:3px;background:rgba(255,255,255,.18);margin-top:4px;overflow:hidden}
#hu-plantao i s{display:block;height:100%;background:linear-gradient(90deg,#e8cd86,#c9a24b)}
#hud.off~#hu-plantao,body.hu-sem-hud #hu-plantao{display:none}
@media (max-width:760px){#hu-plantao{font-size:.78em;padding:6px 10px}}
#hu-fim{position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(8,14,28,.55)}
#hu-fim .cx{max-width:520px;width:calc(100% - 28px);max-height:86vh;overflow:auto;background:var(--marfim);color:var(--tinta);border-radius:16px;padding:22px;border:2px solid var(--ouro)}
#hu-fim h2{font-family:var(--T);color:var(--navy);margin-bottom:6px}#hu-fim .big{font:700 1.6em var(--T);color:var(--navy);margin:6px 0}
#hu-fim li{margin:4px 0 4px 18px}#hu-fim .lin{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}`;
document.head.appendChild(css);
const chip=document.createElement('div');chip.id='hu-plantao';chip.className='v';chip.title='Plantão de 12 horas';
document.body.appendChild(chip);
function pinta(){
  const hud=document.getElementById('hud'),capa=document.getElementById('capa');
  const visivel=hud&&!hud.classList.contains('off')&&!(capa&&capa.offsetParent);
  chip.style.display=visivel?'flex':'none';
  const m=document.getElementById('vdn-miss'),r=m&&getComputedStyle(m).display!=='none'?m.getBoundingClientRect():null; // logo abaixo do "Plantão do dia"
  if(r&&r.height){chip.style.left=r.left+'px';chip.style.right='auto';chip.style.top=(r.bottom+6)+'px';chip.style.width=r.width+'px'}
  else{chip.style.left='14px';chip.style.top='100px';chip.style.width=''}
  chip.innerHTML=`<span>🕖</span><span>Plantão <b>${hora(P.n)}</b><small> · ${P.n} de ${HORAS} pacientes</small><i><s style="width:${Math.round(P.n/HORAS*100)}%"></s></i></span>`}
chip.onclick=()=>resumo(false);
setInterval(pinta,1500);pinta();

/* cada resultado de questão que aparece na tela conta como um paciente atendido */
const visto=new WeakSet();
function tituloAtual(el){const sec=el.closest('section,#cx,.vc,.painel')||document;const h=sec.querySelector('h1,h2,.sub');return h?h.textContent.trim().slice(0,80):''}
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(!(n instanceof Element))continue;
  const rs=n.matches('.res.ok,.res.ko')?[n]:[...n.querySelectorAll('.res.ok,.res.ko')];
  for(const r of rs){if(visto.has(r))continue;visto.add(r);atende(r.classList.contains('ok'),tituloAtual(r))}}})
  .observe(document.body,{childList:true,subtree:true});

function atende(ok,onde){
  if(P.dia!==hoje()&&P.n>=HORAS)P=novo();
  if(P.n>=HORAS)return;
  P.n++;if(ok)P.ok++;P.l.push({ok:ok?1:0,o:onde});if(P.l.length>40)P.l=P.l.slice(-40);grava();pinta();
  if(P.n===HORAS)setTimeout(()=>resumo(true),1600)}

function resumo(fim){
  const velho=document.getElementById('hu-fim');if(velho)velho.remove();
  const pct=P.n?Math.round(P.ok/P.n*100):0,erros=P.l.filter(x=>!x.ok).map(x=>x.o).filter(Boolean);
  const unicos=[...new Set(erros)].slice(0,5);
  const frase=!P.n?'O plantão ainda nem começou, diva. Vai até a recepção, que os pacientes já estão chegando.'
    :fim?(pct>=80?'Plantão encerrado com close certo! Babilônica, mesopotâmica e aprovada na minha frente.'
      :pct>=60?'Plantão fechado, rainha. Foi bom, e amanhã a gente lapida o que escapou.'
      :'Plantão puxado, eu sei. Errou aqui para acertar na prova. Amanhã eu te devolvo esses temas antes de tudo.')
    :`Faltam ${HORAS-P.n} pacientes para fechar o plantão das 19:00. Segue firme, que a madrinha está de olho.`;
  const d=document.createElement('div');d.id='hu-fim';
  d.innerHTML=`<div class="cx" role="dialog" aria-modal="true"><h2>${fim?'Fim do plantão de 12 horas':'Seu plantão de hoje'}</h2>
    <p class="big">${P.n} de ${HORAS} pacientes · ${P.ok} ${P.ok===1?'acerto':'acertos'}${P.n?` (${pct}%)`:''}</p>
    <p>“${ie(frase)}” <small>Madrinha Dra. Esplêndida</small></p>
    ${unicos.length?`<h3 style="margin-top:12px">Onde você tropeçou</h3><ul>${unicos.map(x=>`<li>${ie(x)}</li>`).join('')}</ul><p style="font-size:.9em;margin-top:6px">Esses temas voltam primeiro nos próximos chamados e no plantão do dia.</p>`:''}
    <div class="lin">${fim?'<button class="bt o" data-novo="1">Começar outro plantão</button>':''}<button class="bt" data-fecha="1">${fim?'Descansar':'Voltar ao plantão'}</button></div></div>`;
  document.body.appendChild(d);
  d.querySelector('[data-fecha]').onclick=()=>d.remove();
  const nv=d.querySelector('[data-novo]');if(nv)nv.onclick=()=>{P=novo();grava();pinta();d.remove()};
  d.onclick=e=>{if(e.target===d)d.remove()}}

/* ponte com a plataforma: a aba Hospital manda os pontos fracos (só leitura) */
addEventListener('message',e=>{const x=e.data;if(!x||typeof x!=='object')return;
  if(Array.isArray(x.vdnFracos))window.__vdnFracos=x.vdnFracos;
  if(x.huNome&&window.__app&&window.__app.S&&!window.__app.S.nome){window.__app.S.nome=String(x.huNome).slice(0,30)}});
try{if(parent!==window)parent.postMessage({huPronto:1},'*')}catch(e){}
window.__huPlantao={estado:()=>P,atende,resumo};
})();
