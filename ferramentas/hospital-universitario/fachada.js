/* ---- frente do prédio ----
   Fachada de hospital universitário moderno: bloco branco com faixas horizontais de janela
   em cada andar, térreo envidraçado e marquise azul na entrada com o nome do hospital. */
function fachada({i,nA,we,ga,nr}){
  const K=new ga.Group(),o=new we(),H=nA*5,BR='#f1f2ee',CZ='#bcc6ce',VD='#3e5d75',AZ='#3a93d0',LUZ='#d8ecf7';
  /* bloco da entrada */
  o.box(0,H/2+.2,24.1,25.4,H+1.2,5,BR,{m:'liso'});
  o.box(0,H+.85,24.1,25.8,.14,5.4,CZ,{m:'liso'});
  for(let k=1;k<nA;k++){const y=k*5+2.2;
    o.box(0,y,26.62,23.4,1.5,.06,VD,{m:'liso'});
    for(let j=0;j<11;j++)if((j*5+k*3)%7<3)o.box(-11.7+(j+.5)*23.4/11,y,26.64,1.95,1.32,.03,LUZ,{m:'luz'});
    for(let j=0;j<=11;j++)o.box(-11.7+j*23.4/11,y,26.68,.12,1.5,.06,CZ,{m:'liso'});
    o.box(0,y-.86,26.72,24,.12,.18,CZ,{m:'liso'})}
  /* térreo envidraçado e porta automática */
  o.box(0,1.7,26.63,22,3.4,.06,'#bcdcec',{m:'luz'});
  for(let j=0;j<=10;j++)o.box(-11+j*2.2,1.7,26.69,.12,3.4,.06,CZ,{m:'metal'});
  o.box(0,1.4,26.73,3.6,2.8,.04,'#8fc3de',{m:'luz'});o.box(0,2.86,26.75,3.8,.12,.06,CZ,{m:'metal'});
  /* marquise azul */
  o.box(0,4.35,30.6,42,.3,8,'#e9eef2',{m:'liso'});
  o.box(0,4.0,34.55,42.4,1.2,.32,AZ,{m:'liso'});
  o.box(0,4.66,34.5,42.4,.16,.42,'#2f7fb8',{m:'liso'});
  for(const x of[-19,-9,9,19])o.cyl(x,1.9,34,.17,4.2,'#f3f5f6',{s:12,m:'metal'});
  /* calçada e faixa de pedestres até a porta */
  o.box(0,-.3,31,56,.1,10,'#c3c6c8');
  for(let k=0;k<6;k++)o.box(0,-.24,28.2+k*1.3,6,.03,.5,'#eef0f1');
  const palma=(x,z,h)=>{o.cyl(x,h/2-.4,z,.3,h,'#8a6540',{s:7,t:.7});for(let k=0;k<9;k++){const a=k*2.4,q=k<6?1:.6;o.tube([[x,h-.4,z],[x+Math.cos(a)*1.5*q,h+.5+(1-q)*1.6,z+Math.sin(a)*1.5*q],[x+Math.cos(a)*3.1*q,h-1+(1-q)*2.6,z+Math.sin(a)*3.1*q]],.17,k%2?'#4c9146':'#3b7a3e',{s:4,n:5})}o.sph(x,h-.7,z,.42,'#a8602c',{s:7})};
  for(const s of[-1,1])for(const[x,z,h]of[[24.5,30.5,9],[28.5,33.6,7.4],[37,31,8.6],[42,33.5,7]])palma(s*x,z,h);
  /* nome na testeira da marquise e no alto do bloco */
  const nome='HOSPITAL UNIVERSITÁRIO '+NOME.replace('Hospital Universitário ','').toUpperCase();
  const letreiro=(w,h,fundo,cor,txt)=>nr(w,h,(c,W,Hh)=>{c.fillStyle=fundo;c.fillRect(0,0,W,Hh);c.fillStyle=cor;c.textAlign='center';c.textBaseline='middle';let n=Hh*.78;do{c.font=`800 ${n}px "Saira Semi Condensed",sans-serif`;n-=2}while(c.measureText(txt).width>W-W*.04);c.fillText(txt,W/2,Hh/2+Hh*.04)});
  const placa=(tx,w,h,x,y,z)=>{const m=new ga.Mesh(new ga.PlaneGeometry(w,h),new ga.MeshBasicMaterial({map:tx,toneMapped:false}));m.position.set(x,y,z);K.add(m)};
  placa(letreiro(4096,104,AZ,'#ffffff',nome),40,1.02,0,4.0,34.73);
  placa(letreiro(2048,300,BR,'#2a6fa6',NOME.replace('Hospital Universitário ','').toUpperCase()),16,2.35,0,H-1.3,26.66);
  placa(letreiro(2048,170,BR,'#5b6f80','HOSPITAL UNIVERSITÁRIO'),12,1.0,0,H-3.1,26.66);
  K.add(o.done());i.add(K);return K}
/* sem jardins pendurados: fachada limpa */
const jardim=()=>{};
/* platibanda branca no alto */
const topo=o=>{for(const s of[-1,1])for(const[x0,x1]of s>0?[[-43,-12.7],[12.7,43]]:[[-43,43]])o.box((x0+x1)/2,.45,s*21.75,x1-x0,.9,.3,'#eef0ec',{m:'liso'})};
