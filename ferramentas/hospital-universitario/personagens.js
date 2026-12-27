//@@topo
// ===== Personagens: esqueleto mais completo, mãos relaxadas, malha mais lisa de perto e respiração =====
// Lido pelo montar.py, que injeta cada trecho marcado no código das pessoas (pessoas2.js.gz).
// Ossos novos, depois dos 12 originais: 12 peito (coluna), 13/14 punho esquerdo/direito, 15/16 tornozelo esquerdo/direito.
const HT={value:0};
// juntas novas de cada tipo de corpo (m: homem, f: mulher, c: criança), medidas na própria malha (mão e sapato)
const HUJ={m:[[-.228,.871,.047],[-.151,.085,.023]],f:[[-.190,.826,.050],[-.128,.095,.034]],c:[[-.157,.642,.031],[-.118,.063,.014]]};
for(const k in UA.os){const o=UA.os[k];if(o.length>12)continue;const l=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const pz=l(o[1],o[2],.45),j=HUJ[k],pu=j?j[0]:l(o[4],o[5],2),to=j?j[1]:l(o[8],o[9],1.9);
o.push(pz,pu,[-pu[0],pu[1],pu[2]],to,[-to[0],to[1],to[2]])}
const huSS=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const HUJC={};
// limites de mistura de cada tipo de corpo: coluna (s0..s1), punho (w0..w1), tornozelo (a0..a1), peito para respirar
function huJ(os){if(HUJC[os])return HUJC[os];const o=UA.os[os],q=o[2][1]-o[1][1];
return HUJC[os]={s0:o[1][1]+.12*q,s1:o[12][1]+.12*q,w0:o[13][1]+.035,w1:o[13][1]-.018,a0:o[15][1]+.045,a1:o[15][1]-.006,
r0:o[12][1]-.02,r1:o[12][1]+.2*q,r2:o[2][1]-.04,rz:o[12][2]}}
const HB=new Uint8Array(4),HW=new Float32Array(4),HL=[];
// dois ossos da peça original -> até quatro ossos com os novos (coluna dividida em lombar e peito; punho; tornozelo)
function huW(a,b,w,P,J){HL.length=0;const y=P[1],ad=(o,p)=>{if(p<=1e-4)return;for(const e of HL)if(e[0]===o){e[1]+=p;return}HL.push([o,p])};
for(const[o,p]of[[a,1-w],[b,w]]){if(p<=0)continue;let t;
if(o===1){t=huSS(J.s0,J.s1,y);ad(1,p*(1-t));ad(12,p*t)}
else if(o===5||o===7){t=huSS(J.w0,J.w1,y);ad(o,p*(1-t));ad(o===5?13:14,p*t)}
else if(o===9||o===11){t=huSS(J.a0,J.a1,y);ad(o,p*(1-t));ad(o===9?15:16,p*t)}
else ad(o,p)}
HL.sort((x,z)=>z[1]-x[1]);let s=0;for(let i=0;i<4;i++)s+=HL[i]?HL[i][1]:0;
for(let i=0;i<4;i++){HB[i]=HL[i]?HL[i][0]:0;HW[i]=HL[i]?HL[i][1]/s:0}}
// quanto cada ponto sobe e desce com a respiração (peito e barriga, mais na frente que nas costas)
function huRes(P,J){let k=0;for(let i=0;i<4;i++)if(HB[i]===12||HB[i]===1&&P[1]>J.s0)k+=HW[i];
if(k<=0)return 0;const y=P[1],f=huSS(J.r0-.12,J.r0,y)*(1-huSS(J.r1,J.r2,y)),fr=P[2]>J.rz?1:.35;return Math.min(1,k*f*fr)}
// mão: os dedos saíam esticados e abertos como luva inflada; dobra-os levemente para a palma e junta um pouco
function huDedos(X){let ya=-9,yb=9;for(let i=1;i<X.length;i+=3){ya=Math.max(ya,X[i]);yb=Math.min(yb,X[i])}
const yk=yb+.5*(ya-yb),L=yk-yb;let x0=0,z0=0,c=0;for(let i=0;i<X.length;i+=3)if(X[i+1]<yk){x0+=X[i];z0+=X[i+2];c++}
if(!c)return;x0/=c;z0/=c;const th=HUDEDO,R=L/th;
for(let i=0;i<X.length;i+=3){const y=X[i+1];if(y>=yk)continue;const d=yk-y,v=X[i]-x0,f=d/R,r=R-v;
X[i]=x0+R-r*Math.cos(f);X[i+1]=yk-r*Math.sin(f);X[i+2]=z0+(X[i+2]-z0)*(1-.2*Math.min(1,d/L))}}
const HUDEDO=.95;
// mangas: ficavam até 3 cm afastadas do braço no ombro (parecia ombreira). Aproxima a manga do braço, mantendo folga.
function huManga(nm,m){const fa={teeC:.3,teeF:.3,pijF:.3,camisa:.4,paleto:.6}[nm];if(fa===void 0)return;const p=m.p,b=m.b,o=UA.os.m;
for(let i=0;i<m.n;i++){const ba=b[i*3],bb=b[i*3+1],w=b[i*3+2]/255,ar=(ba>=4&&ba<=7?1-w:0)+(bb>=4&&bb<=7?w:0);if(ar<=0)continue;
const x=p[i*3]/1e4,y=p[i*3+1]/1e4,z=p[i*3+2]/1e4,sg=x<0?4:6,A=o[sg],Bq=o[sg+1];
let dx=Bq[0]-A[0],dy=Bq[1]-A[1],dz=Bq[2]-A[2];const L=Math.hypot(dx,dy,dz);dx/=L;dy/=L;dz/=L;
const wx=x-A[0],wy=y-A[1],wz=z-A[2],t=wx*dx+wy*dy+wz*dz;if(t<-.05||t>L+.02)continue;
const rx=wx-t*dx,ry=wy-t*dy,rz=wz-t*dz,r=Math.hypot(rx,ry,rz),lim=.074+(.06-.074)*Math.max(0,Math.min(1,t/.15));if(r<=lim)continue;
const nr=lim+(r-lim)*fa,k=(1-(1-nr/r)*ar*huSS(-.05,.02,t));
p[i*3]=Math.round((A[0]+t*dx+rx*k)*1e4);p[i*3+1]=Math.round((A[1]+t*dy+ry*k)*1e4);p[i*3+2]=Math.round((A[2]+t*dz+rz*k)*1e4)}}
// costuras: pescoço, punho e tornozelo são peças separadas e cada uma tinha a sua normal, o que deixava uma linha.
// Junta as normais dos pontos que coincidem entre as peças de pele. Depois, de perto, subdivide cada triângulo em 4,
// com o ponto do meio curvado pelas normais (triângulo PN), para a silhueta deixar de ser quadrada.
function huRefina(PA,sub){
const mp=new Map(),vis=new Set();
PA.forEach((e,ei)=>{if(!e.l.pel||!e.K)return;const m=e.l.m?1:0;
for(let i=0;i<e.n;i++){const kk=e.K[i],id=ei*70000+kk;if(vis.has(id))continue;vis.add(id);
const ch=m+"|"+Math.round(e.P[i*3]*1500)+","+Math.round(e.P[i*3+1]*1500)+","+Math.round(e.P[i*3+2]*1500);let a=mp.get(ch);if(!a)mp.set(ch,a=[]);a.push(e.G,kk*3)}});
mp.forEach(a=>{if(a.length<4)return;let x=0,y=0,z=0;for(let i=0;i<a.length;i+=2){x+=a[i][a[i+1]];y+=a[i][a[i+1]+1];z+=a[i][a[i+1]+2]}
const l=Math.hypot(x,y,z)||1;for(let i=0;i<a.length;i+=2){a[i][a[i+1]]=x/l;a[i][a[i+1]+1]=y/l;a[i][a[i+1]+2]=z/l}});
if(sub)huSubdivide(PA);let nI=0;for(const e of PA)nI+=e.I.length;return nI}
function huSubdivide(PA){
for(const e of PA){if(!e.K||e.n<30||/^(cracha|botoes|cilio|campanula|olho)/.test(e.l.n))continue;
const P=Array.from(e.P),K=Array.from(e.K),G=Array.from(e.G),Ul=e.U.length>2,U=Ul?Array.from(e.U):null,Bl=e.Bn.length>3,Bn=Bl?Array.from(e.Bn):null;
const em=new Map(),wm=new Map(),wp=[],T=[];let ng=G.length/3;
const meio=(a,b)=>{const ch=a<b?a*70000+b:b*70000+a;let r=em.get(ch);if(r!==void 0)return r;
const ka=K[a],kb=K[b],wc=ka<kb?ka*70000+kb:kb*70000+ka;let w=wm.get(wc);
if(w===void 0){w=ng++;wm.set(wc,w);const A=a*3,B=b*3,na=ka*3,nb=kb*3,dx=P[B]-P[A],dy=P[B+1]-P[A+1],dz=P[B+2]-P[A+2],
w1=dx*G[na]+dy*G[na+1]+dz*G[na+2],w2=-(dx*G[nb]+dy*G[nb+1]+dz*G[nb+2]);
wp[w]=[(P[A]+P[B])/2-(w1*G[na]+w2*G[nb])/8,(P[A+1]+P[B+1])/2-(w1*G[na+1]+w2*G[nb+1])/8,(P[A+2]+P[B+2])/2-(w1*G[na+2]+w2*G[nb+2])/8];
let x=G[na]+G[nb],y=G[na+1]+G[nb+1],z=G[na+2]+G[nb+2];const l=Math.hypot(x,y,z)||1;G.push(x/l,y/l,z/l)}
r=P.length/3;P.push(...wp[w]);K.push(w);
if(Ul)U.push((U[a*2]+U[b*2])/2,(U[a*2+1]+U[b*2+1])/2);
if(Bl){const d=[];for(const v of[a,b]){const o=v*3,q=Bn[o+2]/255;for(const[bo,p]of[[Bn[o],1-q],[Bn[o+1],q]]){const f=d.find(t=>t[0]===bo);f?f[1]+=p:d.push([bo,p])}}
d.sort((s,t)=>t[1]-s[1]);const b2=d[1]&&d[1][1]>0?d[1]:[d[0][0],0],s=d[0][1]+b2[1];Bn.push(d[0][0],b2[0],Math.round(b2[1]/s*255))}
em.set(ch,r);return r};
const I=e.I;for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2],ab=meio(a,b),bc=meio(b,c),ca=meio(c,a);T.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca)}
e.n=P.length/3;e.P=new Float32Array(P);e.K=new Int32Array(K);e.G=new Float32Array(G);if(Ul)e.U=new Uint16Array(U);if(Bl)e.Bn=new Uint8Array(Bn);e.I=new Uint32Array(T)}}
//@@SA
function SA(E,s,X,AA){const V=E.userData;HT.value=AA;
V.v=(V.v||0)+(s-(V.v||0))*Math.min(1,X*6);
const PA=V.v*(V.corre?4.3:1.4),G=Math.min(1,PA/1.1),B=I(0,Math.min(1,(PA-2)/5.5)),v=1-G,am=Math.min(1,Math.sqrt(PA/1.25));
V.f+=X*(PA<1.4?6*Math.sqrt(PA/1.4):6+(PA-1.4)*.7);
const f=V.f,n=TA(f),j=nA(f),c=AA+V.seed,J=V.gk=(V.gk||0)+((V.gesto?1:0)-(V.gk||0))*Math.min(1,X*4),Jl=J*J*(3-2*J);
// curva ao virar: o corpo inclina para dentro da curva
const yr=E.rotation.y;let dy=yr-(V.ry0??yr);dy=Math.atan2(TA(dy),nA(dy));V.ry0=yr;V.gi=(V.gi||0)+((X>0?dy/X:0)-(V.gi||0))*Math.min(1,X*5);
const inc=Math.max(-.1,Math.min(.1,-V.gi*.045*G));
// parado: troca o peso de uma perna para a outra devagar e respira
const ws=TA(c*.29)*v,br=TA(AA*1.45+V.seed*3.1);
// pernas
const o=(.4+.34*B)*am,e=.2*B,QA=(1+.75*B)*am,q=(.1+.2*B)*am;
const pe=n*o-e-.02-I(0,-j)*.16*G+I(0,ws)*.04,pd=-n*o-e-.02-I(0,j)*.16*G+I(0,-ws)*.04,
joe=Math.pow(I(0,-j),1.3)*QA+I(0,j)*q+.03+I(0,ws)*.09,jod=Math.pow(I(0,j),1.3)*QA+I(0,-j)*q+.03+I(0,-ws)*.09;
V.pe.rotation.set(pe,0,-ws*.02),V.pd.rotation.set(pd,0,-ws*.02),V.joe.rotation.x=joe,V.jod.rotation.x=jod;
// tornozelos: pé apoiado fica plano no chão, sai na ponta (impulso) e chega de calcanhar
const tor=(h,k,fa)=>{const fl=-(h+k),st=huSS(-.3,.3,nA(fa));let a=fl*(.6+.4*st)*G+fl*v;
a+=G*(.5*Math.pow(I(0,TA(fa-.3)),6)-.28*Math.pow(I(0,-TA(fa+.25)),6));return Math.max(-.5,Math.min(.75,a))};
V.toe&&(V.toe.rotation.x=tor(pe,joe,f),V.tod.rotation.x=tor(pd,jod,f+Math.PI));
// quadril: sobe e desce duas vezes por passada, gira com a perna e balança para o lado do pé apoiado
const hz=-n*.025*G+ws*.035+inc,hy=n*(.08+.05*B)*G;
V.corpo.position.set(ws*.016-j*.014*G*(1-B),V.hy+(Math.abs(j)*.02*(1-B)+Math.abs(n)*.05*B-.014-.03*B)*G+br*.0015,0);
V.corpo.rotation.set((.03+.12*B)*G+Jl*.02,hy,hz);
// peito: gira ao contrário do quadril (o ombro vai com o braço) e respira
const px=(.025+.06*B)*G+br*.012+TA(c*.6)*.006*v,py=-hy*1.8,pz=-hz*1.05+n*.015*G;
V.peito&&V.peito.rotation.set(px,py,pz);
// braços: balançam contra as pernas com um leve atraso, cotovelo dobra mais na ida para a frente
const na=TA(f-.28),ca=-na*(.3+.3*B)*am*G,ka=-ca,
fe=I(0,na)*am*G,fd=I(0,-na)*am*G,ombr=br*.006;
V.be.rotation.set(ca+(V.pr?-.1:0)-Jl*(.3+TA(c*2.3)*.1)+TA(c*.5)*.015*v,TA(c*.4)*.04*v,.035+ombr-TA(c*1.5)*.012-Jl*.1);
V.bd.rotation.set(ka-Jl*(.62+TA(c*2.9)*.16)+TA(c*.5+2)*.015*v,-TA(c*.4+1)*.04*v,-.035-ombr+TA(c*1.5+1)*.012+Jl*(.12+TA(c*1.9)*.08));
const ce=.17+(.06+1.15*B)*G+.3*fe,cd=.17+(.06+1.15*B)*G+.3*fd;
V.cote.rotation.set(-ce-(V.pr?1.22:0)-Jl*(.72+TA(c*2.1+1)*.22),-.1,V.pr?.35:Jl*.25+.22*B*G);
V.cotd.rotation.set(-cd-Jl*(.95+TA(c*3.1)*.3),.1,-Jl*(.2+TA(c*2.3)*.15)-.22*B*G);
// punhos: a mão acompanha o braço com atraso e, parada, fica relaxada
const pv=nA(f-.28)*.14*am*G;
V.pue&&(V.pue.rotation.set(.08-pv-Jl*TA(c*2.4)*.25,0,.06+Jl*.15),V.pud.rotation.set(.08+pv-Jl*TA(c*2.7+1)*.3,0,-.06-Jl*.2));
// cabeça: estável (compensa o giro do tronco), olha em volta parada e acompanha o gesto
const OA=V.olha==null?0:Math.max(-1,Math.min(1,V.olha));
V.ok=(V.ok||0)+((V.olha==null?0:1)-(V.ok||0))*Math.min(1,X*4),V.oy=(V.oy||0)+(OA-(V.oy||0))*Math.min(1,X*5);
const vg=TA(c*.37)*.22*v*(1-Jl*.7)+TA(c*.13)*.08*v;
V.cabeca.rotation.set(-(.03+.12*B)*G-px*.7+TA(c*.8)*.025*v+Jl*TA(c*2.6)*.06,(-(hy+py)*.85+vg)*(1-V.ok)+V.oy*V.ok,-hz*.4+TA(c*.23)*.03*v+Jl*TA(c*1.3)*.05);
const zA=(c*.27+TA(c*.11)*.5)%1,hA=V.dorme?1:zA<.035?1-Math.abs(zA-.0175)/.0175:0;
V.olhos.position.set(V.oz[0]+JA[0]*hA,V.oz[1]+JA[1]*hA,V.oz[2]+JA[2]*hA)}
//@@fim
