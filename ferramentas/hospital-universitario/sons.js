/* Sons do hospital (gerados na hora, sem arquivos): passos, ambiente e monitores.
   Liga e desliga em Ajustes > "Sons do ambiente" (cfg.amb). Só toca andando pelo hospital. */
window.__huSons=(()=>{
const cont={passos:0,bips:0,avisos:0};let ctx=null,mestre=null,amb=null,ultimo=null,acum=0,pe=0,proxDing=0,proxBip=0;
const app=()=>window.__app,cfg=()=>(app()&&app().S&&app().S.cfg)||{};
const ligado=()=>cfg().amb!==0&&!document.hidden&&app()&&app().modo==='mundo'&&app().W&&app().W.andar>=0;
function inicia(){
  if(ctx)return ctx.state==='suspended'&&ctx.resume().catch(()=>{});
  try{ctx=new(window.AudioContext||window.webkitAudioContext)}catch(e){return}
  mestre=ctx.createGain();mestre.gain.value=0;mestre.connect(ctx.destination);
  // ruído grave contínuo (ar-condicionado e movimento distante)
  const n=ctx.sampleRate*4,buf=ctx.createBuffer(1,n,ctx.sampleRate),d=buf.getChannelData(0);let u=0;
  for(let i=0;i<n;i++){u=(u+.02*(Math.random()*2-1))/1.02;d[i]=u*3.2}
  const src=ctx.createBufferSource();src.buffer=buf;src.loop=!0;
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=380;
  amb=ctx.createGain();amb.gain.value=.05;src.connect(lp).connect(amb).connect(mestre);src.start();
}
['pointerdown','keydown','touchstart'].forEach(ev=>addEventListener(ev,inicia,{passive:!0}));
function tom(f,dur,vol,tipo='sine',quando=0){
  const t=ctx.currentTime+quando,o=ctx.createOscillator(),g=ctx.createGain();
  o.type=tipo;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);
  g.gain.exponentialRampToValueAtTime(1e-4,t+dur);o.connect(g).connect(mestre);o.start(t);o.stop(t+dur+.02);
}
function passo(){
  const n=Math.floor(ctx.sampleRate*.07),buf=ctx.createBuffer(1,n,ctx.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);
  const s=ctx.createBufferSource();s.buffer=buf;const f=ctx.createBiquadFilter();f.type='bandpass';
  f.frequency.value=(pe++%2?520:440)+Math.random()*60;f.Q.value=1.1;const g=ctx.createGain();g.gain.value=.22;
  s.connect(f).connect(g).connect(mestre);s.start();cont.passos++;
}
const MONITOR=/Vermelha|\bUTI|Terapia Intensiva|Centro Cir|Recupera|Trauma/;
function distMonitor(A){
  let m=1e9;const X=A.X||{},vo=X.Vo||{},ji=X.ji||{};
  for(const s of A.W.salas||[]){const n=((vo[s.id]||ji[s.id]||{}).n)||'';if(!MONITOR.test(n))continue;
    m=Math.min(m,Math.hypot(A.P.x-s.cx,A.P.z-s.s*10))}
  return m;
}
setInterval(()=>{
  if(!ctx)return;const A=app(),on=ligado();
  mestre.gain.setTargetAtTime(on?1:0,ctx.currentTime,.25);
  if(!on){ultimo=null;return}
  const agora=performance.now()/1000;
  // passos: um a cada ~0,45 s andando, mais rápido correndo
  if(ultimo){const v=Math.hypot(A.P.x-ultimo[0],A.P.z-ultimo[1])/Math.max(.01,agora-ultimo[2]);
    if(v>.6&&v<20){acum+=(agora-ultimo[2])*Math.min(2.4,v/2.6);if(acum>.45){acum=0;passo()}}else acum=.4}
  ultimo=[A.P.x,A.P.z,agora];
  // monitor cardíaco perto da sala vermelha, da UTI e do centro cirúrgico
  const dm=distMonitor(A);
  if(dm<16&&agora>proxBip){proxBip=agora+.82+Math.random()*.06;tom(980,.09,.07*Math.max(0,1-dm/16),'sine');cont.bips++}
  // aviso sonoro distante, de vez em quando
  if(!proxDing)proxDing=agora+40+Math.random()*40;
  if(agora>proxDing){proxDing=agora+80+Math.random()*80;tom(659,.9,.025,'triangle');tom(523,1.2,.025,'triangle',.45);cont.avisos++}
},50);
return{inicia,cont,ativo:()=>!!ctx&&ligado()};
})();
