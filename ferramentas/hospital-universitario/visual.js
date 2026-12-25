/* Editor do personagem: listas de opções e peças extras (cortes de cabelo e óculos) presas ao osso da cabeça.
   As medidas são do boneco do modelo: cabeça de raio ~0,16 m, olhos a 13 cm acima do osso da cabeça. */
window.__huVisual=(()=>{
const PELES=['#f8e1d0','#f1d0b8','#e8c0a0','#dcac86','#cd986f','#bb825a','#a46d47','#8a5838','#70452b','#573420','#402616','#2e1b10'];
const CAB=['#1a1210','#2f1d14','#4a2c1c','#6b4428','#8c6239','#b48a55','#d8b57a','#e9d3a0','#9a3b22','#c25a2c','#7d7a78','#d9d6d0'];
const IRIS=['#3f2a1a','#5b3a20','#8a5a2b','#a87a3a','#6b8e4e','#3f7d5c','#2f5f8f','#6f9cc8','#6d7378'];
const BATOM=['#c98f86','#b3485a','#c2304a','#8e2a3e','#d0707f','#a65a4a','#6e2a3a'];
const ARM=['#23293a','#6b3f22','#c9a24b','#b8bec6','#b0283a','#2f5fa8','#7a5bb8','#f2f2f2'];
const CALCA=['#1f2a3a','#3d4654','#7d8794','#f3f1ea','#2f6fc4','#2e8b62','#7a5bb8','#c0506b'];
const SAPATO=['#f5f6f8','#1d2026','#7a4b32','#8d94a3','#2f6fc4','#c0506b'];
const CORPO=[[.88,'Magro'],[1,'Médio'],[1.12,'Forte'],[1.26,'Mais forte']];
const ALTURA=[[.92,'Mais baixo'],[1,'Médio'],[1.07,'Mais alto']];
const CORTES_M=[['militar','Militar'],['social','Social'],['lateral','Repartido'],['topete','Topete'],['degrade','Degradê'],['crespo','Crespo baixo'],['cachom','Cacheado curto'],['curto','Volumoso'],['careca','Careca']];
const CORTES_F=[['longo','Longo liso'],['chanel','Chanel'],['rabo','Rabo de cavalo'],['coque','Coque'],['cacho','Cacheado longo'],['afro','Black power'],['trancas','Tranças'],['pixie','Curtinho']];
const OCULOS=[[0,'Sem óculos'],[1,'Clássico'],[2,'Redondo'],[3,'Quadrado grosso'],[4,'Meio aro']];
/* corte escolhido -> peça moldada do boneco que fica por baixo */
const BASE={militar:'raspado',social:'raspado',topete:'raspado',degrade:'raspado',crespo:'raspado',cachom:'raspado',careca:'nada',
  lateral:'lateral',curto:'curto',longo:'longo',chanel:'chanel',rabo:'rabo',coque:'coque',cacho:'cacho',afro:'afro',trancas:'raspado',pixie:'lateral'};
function opcoes(a,Ne){
  const fem=a.fem?1:0,cab=CAB[a.cab]||CAB[0],pele=PELES[a.pele]??PELES[3],c=BASE[a.cabelo]?a.cabelo:(fem?'longo':'social');
  const mix=(x,y,k)=>'#'+[1,3,5].map(i=>Math.round(parseInt(x.substr(i,2),16)*(1-k)+parseInt(y.substr(i,2),16)*k).toString(16).padStart(2,'0')).join('');
  return{pele,cab:c==='degrade'?mix(cab,pele,.5):cab,cabelo:a.touca?'curto':BASE[c],fem,livre:1,barba:fem?0:(a.barba||0),corbarba:a.cbarba>=0?CAB[a.cbarba]:undefined,bigode:!fem&&a.bigode?1:0,uni:Ne.UNI[a.uni]||Ne.UNI[0],
    jaleco:!!a.jaleco,oculos:a.oculos===1?1:0,armacao:ARM[a.armacao]||ARM[0],iris:IRIS[a.iris]??IRIS[1],sorriso:a.sorriso===0?0:1,
    batom:fem&&a.batom?BATOM[a.batom]:undefined,calca:a.calca>=0?CALCA[a.calca]:undefined,sapato:SAPATO[a.sapato]||SAPATO[0],
    esteto:a.esteto===0?0:1,touca:a.touca?'#7cc4b4':0,corpo:a.corpo||1,h:a.altura||1,
    extra:{corte:a.touca?'':c,cab,pele,oculos:a.oculos||0,arm:ARM[a.armacao]||ARM[0]}}}

/* cabeça mais proporcional (menos "cabeção") e rosto masculino com mandíbula mais larga e olhos menores */
const HS=.86,PIV=1.40,OLHO=/^(olho_b|iris|iris2|pupila|brilho|cilio_m|cilio_f)$/;let EYE=null;
function cabeca(fem,peca){
  if(!EYE){const q=peca('olho_b');let sx=0,sy=0;for(let i=0;i<q.nv;i++){sx+=Math.abs(q.pos[i*3]);sy+=q.pos[i*3+1]}EYE=[sx/q.nv/1e4,sy/q.nv/1e4]}
  const ko=fem?.9:.8,G=(x,c,l)=>Math.exp(-(((x-c)/l)**2));
  return (n,x,y,z,hw)=>{
    if(OLHO.test(n)){const cx=Math.sign(x)*EYE[0];x=cx+(x-cx)*ko;y=EYE[1]+(y-EYE[1])*ko}
    if(!fem&&n==='cabeca'){x*=1+.075*G(y,1.33,.09);z*=1+.03*G(y,1.30,.08)}
    const s=1-(1-HS)*hw;return[x*s,PIV+(y-PIV)*s,z*s]}}
/* ---- peças extras ---- */
const mats=new Map();
const mat=(ga,c,r=.85,m=0)=>{const k=c+r+m;if(!mats.has(k))mats.set(k,new ga.MeshStandardMaterial({color:c,roughness:r,metalness:m}));return mats.get(k)};
const geos={};const geo=(k,f)=>geos[k]||(geos[k]=f());
function bola(ga,g,c,x,y,z,rx,ry,rz){const m=new ga.Mesh(geo('b',()=>new ga.SphereGeometry(1,14,10)),mat(ga,c));m.position.set(x,y,z);m.scale.set(rx,ry,rz);g.add(m);return m}
/* calota que acompanha o crânio: centro do crânio a 7 cm do osso da cabeça; só a parte de cima (até a linha do cabelo) */
const CR={y:.07,rx:.16,ry:.248,rz:.16};
function calota(ga,g,c,folga,alto,ang){const k='c'+ang;const m=new ga.Mesh(geo(k,()=>new ga.SphereGeometry(1,28,14,0,Math.PI*2,0,ang)),mat(ga,c));
  m.position.set(0,CR.y+alto,0);m.scale.set(CR.rx+folga,CR.ry+folga+alto*.2,CR.rz+folga+.004);g.add(m);return m}
/* pontinhos de cabelo sobre a calota (crespo e cacheado) */
function cachos(ga,g,c,n,r,folga,ang,seed){let s=seed;const rd=()=>{s=(s*9301+49297)%233280;return s/233280};
  for(let i=0;i<n;i++){const u=rd()*Math.PI*2,v=Math.acos(1-rd()*(1-Math.cos(ang)));
    bola(ga,g,c,Math.sin(v)*Math.cos(u)*(CR.rx+folga),CR.y+Math.cos(v)*(CR.ry+folga),Math.sin(v)*Math.sin(u)*(CR.rz+folga),r,r*.8,r)}}
const escuro=(ga,c,t)=>{const a=new ga.Color(c);a.lerp(new ga.Color('#000000'),t);return'#'+a.getHexString()};
function poe(o,osso,ga){
  const e=o.extra;if(!e)return;const g=new ga.Group();g.position.set(0,0,.005);g.scale.setScalar(HS);osso.add(g);api.ultimo={osso,g};
  const c=e.cab,Y=.08; // Y: altura do centro do crânio em relação ao osso da cabeça
  switch(e.corte){
    case'social':calota(ga,g,c,.011,.003,.98);break;
    case'topete':calota(ga,g,c,.012,0,1.0);{const m=calota(ga,g,c,.017,.012,.78);m.position.z=.022;m.rotation.x=.14}break;
    case'degrade':calota(ga,g,c,.014,.004,.78);break;
    case'crespon':calota(ga,g,c,.022,.004,1.08);break;
    case'crespo':calota(ga,g,c,.014,0,1.08);cachos(ga,g,c,70,.018,.018,1.0,7);break;
    case'cachom':calota(ga,g,c,.016,.004,1.12);cachos(ga,g,c,40,.03,.02,.95,3);break;
    case'trancas':calota(ga,g,c,.01,0,1.05);for(const s of[-1,1])for(let k=0;k<10;k++)bola(ga,g,c,s*(.1+k*.003),CR.y-.04-k*.042,-.1-k*.004,.03,.028,.03);
      for(const s of[-1,1])bola(ga,g,'#d9b45a',s*.13,CR.y-.47,-.14,.018,.018,.018);break;
  }
  /* óculos (o "clássico" é a peça moldada do boneco) */
  const ar=mat(ga,e.arm,.4,.3),oy=.133,oz=.168;
  const haste=s=>{const m=new ga.Mesh(geo('ha',()=>new ga.BoxGeometry(.006,.008,.15)),ar);m.position.set(s*.158,oy+.004,.09);g.add(m)};
  if(e.oculos===2){for(const s of[-1,1]){const m=new ga.Mesh(geo('to',()=>new ga.TorusGeometry(.034,.0045,8,28)),ar);m.position.set(s*.054,oy,oz);g.add(m);const l=new ga.Mesh(geo('le',()=>new ga.CircleGeometry(.032,24)),mat(ga,'#cfe6f2',.1,0));l.material=l.material.clone();l.material.transparent=true;l.material.opacity=.22;l.position.set(s*.054,oy,oz-.001);g.add(l);haste(s);const b=new ga.Mesh(geo('bt',()=>new ga.BoxGeometry(.07,.006,.006)),ar);b.position.set(s*.122,oy+.004,oz-.006);g.add(b)}
    const p=new ga.Mesh(geo('pt',()=>new ga.BoxGeometry(.04,.005,.006)),ar);p.position.set(0,oy+.012,oz);g.add(p)}
  if(e.oculos===3||e.oculos===4){const meio=e.oculos===4;for(const s of[-1,1]){const W=.07,H=meio?.026:.05,T=meio?.005:.011;
      const top=new ga.Mesh(new ga.BoxGeometry(W,T*1.4,.01),ar);top.position.set(s*.056,oy+H/2-(meio?.006:0),oz);g.add(top);
      if(!meio){const bt=new ga.Mesh(new ga.BoxGeometry(W,T,.01),ar);bt.position.set(s*.056,oy-H/2,oz);g.add(bt);for(const q of[-1,1]){const sd=new ga.Mesh(new ga.BoxGeometry(T,H,.01),ar);sd.position.set(s*.056+q*(W/2-T/2),oy,oz);g.add(sd)}}
      const b=new ga.Mesh(geo('bt',()=>new ga.BoxGeometry(.07,.006,.006)),ar);b.position.set(s*.122,oy+.008,oz-.006);g.add(b);haste(s)}
    const p=new ga.Mesh(geo('pt',()=>new ga.BoxGeometry(.04,.005,.006)),ar);p.position.set(0,oy+.014,oz);g.add(p)}
}
/* corpo mais largo ou mais estreito do pescoço para baixo */
const larg=(f,w)=>w===1?f:(x,y)=>{const r=f(x,y),k=y<1.36?w:y<1.44?1+(w-1)*(1.44-y)/.08:1;return[r[0]*k,r[1]]};
const api={HS,cabeca,PELES,CAB,IRIS,BATOM,ARM,CALCA,SAPATO,CORPO,ALTURA,CORTES_M,CORTES_F,OCULOS,opcoes,poe,larg};return api})();
/* sombra macia de contato sob cada pessoa: barata e tira o efeito de "flutuar" */
window.__huVisual.sombra=(()=>{let geo,mat;return ga=>{if(!geo){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(0,0,0,.55)');r.addColorStop(.55,'rgba(0,0,0,.22)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64);
  geo=new ga.PlaneGeometry(.95,.75);geo.rotateX(-Math.PI/2);mat=new ga.MeshBasicMaterial({map:new ga.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})}
  const m=new ga.Mesh(geo,mat);m.position.y=.012;m.renderOrder=2;m.raycast=()=>{};return m}})();
