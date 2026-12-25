/* Ausculta: sons cardíacos, pulmonares e abdominais para estudar.
   Os dados (window.__huAuscDados) vêm do montar.py; cada áudio só é baixado quando a pessoa toca.
   Toca mesmo com os "Sons do ambiente" desligados. */
window.__huAusc=(()=>{
const D=window.__huAuscDados||{sons:[],porTema:{}};
const porId=Object.fromEntries(D.sons.map(s=>[s.id,s]));
const ie=s=>String(s??'').replace(/[&<>"]/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[a]);
let audio=null,tocando=null;
function para(){if(audio){audio.pause();audio.currentTime=0}document.querySelectorAll('.au-bt.on').forEach(b=>{b.classList.remove('on');b.firstChild.textContent='▶'});tocando=null}
function toca(id,bt){
  if(tocando===id){para();return}
  para();const s=porId[id];if(!s)return;
  audio=audio||new Audio();audio.preload='none';audio.loop=!0;audio.src='ausculta/'+s.arq;
  tocando=id;if(bt){bt.classList.add('on');bt.firstChild.textContent='■'}
  const aviso=bt&&bt.querySelector('small');if(aviso)aviso.textContent='Carregando…';
  audio.oncanplay=()=>{if(aviso)aviso.textContent='Tocando em repetição. Toque de novo para parar.'};
  audio.onerror=()=>{if(aviso)aviso.textContent='Não foi possível carregar o som agora.';tocando=null};
  audio.play().catch(()=>{if(aviso)aviso.textContent='Toque de novo para ouvir.'});
}
const selo=s=>s.sim?'<span class="au-sim">Simulação</span>':'<span class="au-real">Gravação real</span>';
const credito=s=>s.sim?'<p class="au-cred">Som gerado no computador a partir da descrição dos livros de semiologia. Serve para reconhecer o padrão; não é uma gravação de paciente.</p>'
  :`<p class="au-cred">Gravação: ${ie(s.cred)} · Licença ${ie(s.lic)} · <a href="${ie(s.fonte)}" target="_blank" rel="noopener">fonte</a></p>`;
const cartao=(s,aberto)=>`<div class="au-card"><button class="au-bt" data-au="${s.id}"><b>▶</b><span>${ie(s.n)} ${selo(s)}<small>Toque para ouvir</small></span></button>`
  +`<div class="au-txt"${aberto?'':' hidden'}><p><b>O que ouvir:</b> ${ie(s.ouvir)}</p><p><b>Na prova:</b> ${ie(s.prova)}</p>${credito(s)}</div></div>`;
const DICA='<p class="meta">Use fone de ouvido: os sons graves (B3, B4, ruflar) quase não aparecem no alto-falante do celular.</p>';
function liga(corpo){
  corpo.querySelectorAll('[data-au]').forEach(b=>b.onclick=()=>{toca(b.dataset.au,b);const t=b.parentNode.querySelector('.au-txt');if(t)t.hidden=!1});
}
function css(){if(document.getElementById('au-css'))return;const st=document.createElement('style');st.id='au-css';st.textContent=`
.au-card{border:1px solid #e3d9c2;border-radius:12px;background:#fff;margin:10px 0;overflow:hidden}
.au-bt{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:none;border:0;padding:12px 14px;cursor:pointer;font:inherit;color:inherit}
.au-bt>b{flex:none;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#173a6b;color:#fff;font-size:18px}
.au-bt.on>b{background:#c0392b}
.au-bt span{font-weight:600;line-height:1.3}.au-bt small{display:block;font-weight:400;color:#6b7280;margin-top:2px}
.au-sim,.au-real{display:inline-block;font-size:.72em;font-weight:700;padding:1px 8px;border-radius:99px;margin-left:6px;vertical-align:2px;white-space:nowrap}
.au-sim{background:#fdecc8;color:#8a5a00}.au-real{background:#d7f0e3;color:#17663f}
.au-txt{padding:0 14px 12px 68px}.au-txt p{margin:6px 0}.au-cred{font-size:.82em;color:#6b7280}
@media(max-width:520px){.au-txt{padding:0 12px 12px}}
.au-op{display:grid;gap:8px;margin:12px 0}.au-op button{text-align:left}
`;document.head.appendChild(st)}
/* aba "Ausculta" dentro da aula do tema */
function aba(t,corpo){css();const ids=D.porTema[t.n]||[];
  corpo.innerHTML=`<h2>Ausculta deste tema</h2>${DICA}`+ids.map(i=>porId[i]).filter(Boolean).map(s=>cartao(s,0)).join('');liga(corpo);
  return()=>para()}
/* Prática: biblioteca e "que som é este?" */
function pratica(){
  const A=window.__app;if(!A||!A.modal)return;css();
  A.modal('Ausculta: bulhas, sopros e ruídos',o=>{
    const inicio=()=>{para();o.innerHTML=`<p>Ouça os achados de ausculta que mais caem na SES-PE e no ENAMED. Os marcados como Simulação foram gerados no computador, porque não há gravação livre confiável deles.</p>${DICA}<div class="lin"><button class="bt o" data-q="1">Que som é este? (10 rodadas)</button></div>`
      +['Coração','Vascular','Pulmão','Abdome'].map(g=>{const l=D.sons.filter(s=>s.g===g);return l.length?`<h3>${g}</h3>`+l.map(s=>cartao(s,0)).join(''):''}).join('');
      liga(o);o.querySelector('[data-q]').onclick=quiz};
    const quiz=()=>{let k=0,ok=0;const ordem=[...D.sons].sort(()=>Math.random()-.5).slice(0,Math.min(10,D.sons.length));
      const rodada=()=>{para();if(k>=ordem.length){const p=Math.round(100*ok/ordem.length);const S=A.S;if(S&&S.lab){S.lab.ausculta=Math.max(S.lab.ausculta||0,p);A.X&&A.X.Ho&&A.X.Ho()}
          o.innerHTML=`<h2>${ok} de ${ordem.length}</h2><p>Reconhecer o som na hora é o que a prova cobra quando descreve a ausculta no enunciado.</p><div class="lin"><button class="bt o" data-q="1">Jogar de novo</button><button class="bt c" data-v="1">Ver todos os sons</button></div>`;
          o.querySelector('[data-q]').onclick=quiz;o.querySelector('[data-v]').onclick=inicio;return}
        const s=ordem[k],emb=a=>a.sort(()=>Math.random()-.5),mesmo=[...emb(D.sons.filter(x=>x.g===s.g&&x.id!==s.id)),...emb(D.sons.filter(x=>x.g!==s.g))].slice(0,3),ops=[s,...mesmo].sort(()=>Math.random()-.5);
        o.innerHTML=`<div class="meta">Rodada ${k+1} de ${ordem.length} · ${ok} certas · ${ie(s.g)}</div><h2>Que som é este?</h2><div class="au-card"><button class="au-bt" data-au="${s.id}"><b>▶</b><span>Ouvir ${s.sim?'<span class="au-sim">Simulação</span>':''}<small>Toque para ouvir</small></span></button></div><div class="au-op">${ops.map(x=>`<button class="bt c" data-r="${x.id}">${ie(x.n)}</button>`).join('')}</div><div class="au-res"></div>`;
        o.querySelector('[data-au]').onclick=e=>toca(s.id,e.currentTarget);
        o.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const certo=b.dataset.r===s.id;if(certo)ok++;
          o.querySelectorAll('[data-r]').forEach(x=>{x.disabled=!0;if(x.dataset.r===s.id)x.style.borderColor='#17663f';else if(x===b)x.style.borderColor='#c0392b'});
          o.querySelector('.au-res').innerHTML=`<p><b style="color:${certo?'#17663f':'#c0392b'}">${certo?'Certo':'Era: '+ie(s.n)}</b></p><p><b>O que ouvir:</b> ${ie(s.ouvir)}</p><p><b>Na prova:</b> ${ie(s.prova)}</p>${credito(s)}<div class="lin"><button class="bt o" data-nx="1">Próximo</button></div>`;
          o.querySelector('[data-nx]').onclick=()=>{k++;rodada()}})};
      rodada()};
    inicio();return()=>para()},820)}
return{aba,pratica,toca,para,dados:D};
})();
