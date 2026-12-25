/* item adulterado: troca um número do cartão, como a banca faz.
   Só vale o que, trocado, fica errado com certeza: número exato dentro de um negrito curto,
   sem "até/mais de/≥/~" na frente e fora de intervalo ou lista. O valor novo é plausível e redondo. */
const HU_UN='%|dias?|horas?|h\\b|minutos?|min\\b|anos?|mes(?:es)?|semanas?|mg/kg|mg/dL|mg|mL/kg|mL|mEq/L|mmHg|cm|mm|vezes|metros|°C|kg|bpm|irpm|UI|mcg|g\\b';
const HU_LIM=/(?:≥|≤|&lt;|&gt;|<|>|~|≈|±|\bat[ée]|\bmais de|\bmenos de|\bmenor(?:es)? de|\bmaior(?:es)? de|\bpelo menos|\bacima de|\babaixo de|\bcerca de|\ba partir d[eoa]|\bno m[íi]nimo|\bno m[áa]ximo|\bm[íi]n\.?|\bm[áa]x\.?|\baprox\w*\.?|\bsuperior a|\binferior a|\bmaior que|\bmenor que|\bantes d[eoa]|\bap[óo]s|\bdepois d[eoa]|\bdentro d[eoa]|\bem até|\bacima|\babaixo|\blimite|\bat[ée] o)\s*$/i;
const HU_ESC={h:[1,2,3,4,6,8,12,24,36,48,72],dia:[1,2,3,5,7,10,14,21,28,30,60,90],semana:[1,2,4,6,8,12,16,20,24,28,32,34,36,37,40,41,42],mes:[1,2,3,4,6,9,12,18,24,36],min:[1,2,3,5,10,15,20,30,45,60,90,120]};
const huRedondo=x=>{const p=x<10?1:x<50?5:x<200?10:x<1000?50:100;return Math.round(x/p)*p};
function huViz(n,un){
  if(un==='°C')return[n+1,n-1].filter(v=>v>=35&&v<=42);
  const k=/^h/.test(un)?'h':/^dia/.test(un)?'dia':/^semana/.test(un)?'semana':/^mes/.test(un)?'mes':/^min/.test(un)?'min':null,e=k&&HU_ESC[k],i=e?e.indexOf(n):-1;
  if(i>=0)return[e[i-1],e[i+1]].filter(v=>v!=null);
  return[n*1.5,n/1.5,n*1.33,n*.75].map(huRedondo).filter(v=>Math.abs(v-n)/n>=.2)}
// números que podem ser trocados numa linha: dentro de um negrito de até 45 letras
function huAlvos(l){
  const o=[],re=/\*\*([^*]{1,45})\*\*/g;let b;
  while((b=re.exec(l))){const seg=b[1],ini=b.index+2,ant=l.slice(Math.max(0,b.index-30),b.index),rn=new RegExp('(\\d{1,4})(\\s*)('+HU_UN+')','g');let m;
    while((m=rn.exec(seg))){const n=+m[1],a=seg.slice(0,m.index),d=seg.slice(m.index+m[0].length),antes=(a.trim()?a:ant+a);
      if(n<2||/[\d.,\/–-]\s*$/.test(a)||/^\s*[–-]\s*\d/.test(d)||/^\s*(?:a|e|ou|x|×)\s*\d/.test(d)||/\d\s*(?:a|e|ou|,)\s*$/.test(antes)||HU_LIM.test(antes))continue;
      o.push({n,un:m[3],ini:ini+m.index,fim:ini+m.index+m[1].length})}}
  return o}
// as linhas que fazem sentido sozinhas; item de lista leva o subtítulo na frente
function huLinhas(c){
  const L=[];let sub='';
  c.b.forEach(l=>{if(typeof l!=='string'){sub='';return}
    const s=l.trim();if(huTit(s)||/:\s*(?:\*\*)?$/.test(s)){sub=s.replace(/^⚖️\s*/,'').replace(/\*\*/g,'').replace(/:\s*$/,'').trim();return}
    if(s.length>=230||/^(?:\*\*)?\d{4}\b|^[A-ZÀ-Ú][\w-]*(?:[ /-][A-Z]{2,})? \d{4}:|[a-zà-ú][A-ZÀ-Ú][a-zà-ú]/.test(s)||/^\s*(?:\*\*)?(?:Provas|Estratégia|Evidência|Na prova|Atenção|Pegadinha)/i.test(s))return;
    const ctx=/[:=→]|\s—\s/.test(s)||s.length>=60;
    if(ctx)L.push({l:s,p:''});else if(sub&&sub.length<=70)L.push({l:s,p:sub+': '})});
  return L}
function adultera(t){
  const usa=[],txt=JSON.stringify(t.c);
  t.c.forEach((c,ci)=>{if(c.ref)return;const L=huLinhas(c);if(L.length<4)return;
    L.forEach((x,k)=>huAlvos(x.l).forEach(a=>{const cand=huViz(a.n,a.un).filter(v=>v>0&&v!==a.n&&!(a.un==='%'&&v>=100)&&!(/^ano/.test(a.un)&&v>100)&&!new RegExp('(^|\\D)'+v+'(\\D|$)').test(txt));
      if(cand.length)usa.push({c,ci,L,k,a,cand})}))});
  if(!usa.length)return null;
  const u=um(usa),v=um(u.cand),x=u.L[u.k],troca=x.l.slice(0,u.a.ini)+v+x.l.slice(u.a.fim);
  const out=emb(u.L.filter((_,k)=>k!==u.k)).slice(0,3).map(y=>({l:y.p+y.l,ruim:false}));
  return{t,c:u.c,ci:u.ci,it:emb([{l:x.p+troca,ruim:true},...out]),certo:x.p+x.l}}
