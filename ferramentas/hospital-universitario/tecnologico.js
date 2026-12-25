/* Interior tecnológico: troca as peças babilônicas do modelo (leões, estrelas, tijolo azul, ameias)
   por painéis digitais, totens com tela, cruz médica e faixas de LED. */
Object.assign(window.__vdnIshtar,(()=>{
const PI=Math.PI,COR={lapis:'#14324f',fundo:'#0d2338',turq:'#2ec4d6',ouro:'#38d0e6',claro:'#c9f5ff',areia:'#dfe8ee',barro:'#9fb3c2',creme:'#eef6fa'};
/* cruz médica no lugar da estrela de oito pontas */
const astro=(g,x,y,r,c=COR.claro)=>{const a=r*.36;g.fillStyle=c;g.beginPath();g.roundRect(x-a,y-r,2*a,2*r,a*.45);g.fill();g.beginPath();g.roundRect(x-r,y-a,2*r,2*a,a*.45);g.fill()};
/* painel digital do elevador: fundo escuro, trilhas de circuito, ECG e cruz */
function painel(g,w,h){const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#0f2a44');gr.addColorStop(1,'#08182a');g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(56,208,230,.28)';g.lineWidth=2;let s=11;const rd=()=>{s=(s*9301+49297)%233280;return s/233280};
  for(let k=0;k<26;k++){let x=rd()*w,y=rd()*h;g.beginPath();g.moveTo(x,y);for(let j=0;j<4;j++){if(j%2)x+=(rd()-.5)*w*.5;else y+=(rd()-.5)*h*.3;g.lineTo(x,y)}g.stroke();g.fillStyle='rgba(120,235,250,.55)';g.beginPath();g.arc(x,y,3.5,0,7);g.fill()}
  const ecg=y=>{g.strokeStyle='#5fe8f6';g.lineWidth=5;g.beginPath();g.moveTo(0,y);const u=w/10;g.lineTo(u*3,y);g.lineTo(u*3.6,y-h*.03);g.lineTo(u*4.1,y+h*.02);g.lineTo(u*4.6,y-h*.12);g.lineTo(u*5.1,y+h*.06);g.lineTo(u*5.6,y);g.lineTo(w,y);g.stroke()};
  ecg(h*.22);ecg(h*.78);astro(g,w/2,h*.5,w*.2,'#e8fbff');g.strokeStyle='#38d0e6';g.lineWidth=6;g.beginPath();g.arc(w/2,h*.5,w*.3,0,7);g.stroke();
  g.fillStyle='#38d0e6';g.fillRect(0,0,w,6);g.fillRect(0,h-6,w,6)}
/* totem com tela no lugar do leão de vigia */
function guarda(o,m){o.box(0,.04,0,1.1,.08,.6,'#26313d',{m:'metal'});o.box(0,.09,0,1.12,.02,.62,'#38d0e6',{m:'luz'});
  o.box(0,.85,0,.7,1.55,.16,'#1b2632',{m:'liso',r:.03});for(const z of[-1,1]){o.box(0,.95,z*.085,.58,1.1,.01,'#0f3550',{m:'liso'});o.box(0,1.12,z*.091,.5,.5,.005,'#5fe8f6',{m:'luz'});o.box(0,.62,z*.091,.5,.06,.005,'#38d0e6',{m:'luz'});o.box(-.1,.5,z*.091,.3,.04,.005,'#9fdcef',{m:'luz'})}
  o.box(0,1.66,0,.72,.05,.18,'#38d0e6',{m:'luz'})}
return{COR,astro,painel,guarda}})());
