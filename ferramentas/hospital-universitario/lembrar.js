const cel0=s=>X.Ve(s);
  /* "Lembre de cabeça": no máximo uma lacuna curta por linha e 3 por cartão, só no que vale ponto
     (termo em negrito, diagnóstico antes da seta ou número com unidade); nunca rótulo, ano, banca, cabeçalho ou pedaço de frase */
  const tx=x=>x.replace(/<[^>]+>/g,'').replace(/&[a-z#0-9]+;/gi,'c').trim();
  const RUIM=/\b(?:19|20)\d{2}\b|\b(?:SES|ENARE|ENAMED|UERJ|UNESP|UNIFESP|USP|UFRJ|UFPE|AMRIGS|SURCE|PSU|Revalida|SBD|SBC|SBP|AHA|ACC|ESC|ATLS|ADA|OMS|GOLD|GINA|KDIGO|FEBRASGO|Questão|Provas?|Estratégia|Evidência|Atenção|Pegadinha|Dica|Macete|Cuidado|Lembre)\b/i;
  const PEQ=/^(?:a|o|as|os|e|ou|de|da|do|das|dos|em|no|na|nos|nas|se|que|para|por|com|sem|um|uma|ao|à)$/i;
  const bom=x=>{const s=tx(x);if(s.length<3||s.length>42||RUIM.test(s))return false;const w=s.split(/\s+/);if(w.length>6)return false;
    if(PEQ.test(w[0])||PEQ.test(w[w.length-1]))return false;if(/^[\d\s.,:;–-]+$/.test(s)&&!/\d[\s]?[–-]\s?\d/.test(s))return false;
    if(/^(?:sim|não|nao|sim\.|não\.)$/i.test(s))return false;if(/[.!?,;]$|\.\s|\d,\s|[;:]/.test(s.replace(/\(\d+;\d+\)/g,''))||(s.split('(').length!==s.split(')').length))return false;if(/^(?:errad[oa]|cert[oa]|corret[oa]|verdadeir[oa]|fals[oa])$/i.test(s))return false;return /[A-Za-zÀ-ú]{3,}|\d/.test(s)};
  const NUM=/(?<![\wÀ-ú.,\/])(?:[≥≤]\s?|&[lg]t;\s?)?\d[\d.,]*(?:\s?[–-]\s?\d[\d.,]*)?\s?[°º]?\s?(?:mg\/kg\/dia|mg\/kg|mL\/kg\/h|mL\/kg|mL\/h|mmHg|g\/dL|mg\/dL|mEq\/L|U\/L|%|mg|mL|cm|mm|kg|UI|h|horas?|dias?|min(?:utos)?|semanas?|meses|anos?|EIC|vezes|cm³|bpm|irpm|°C)(?![\wÀ-ú])/gi;
  const gap=h=>{const total=tx(h);if(total.length<28)return null;
    let corpo=h,ini='';const rot=h.match(/^\s*(?:<b>)?([^<:]{2,32}):\s*(?:<\/b>)?\s*/);if(rot&&(RUIM.test(rot[1])||/^(?:Na prova|Dica|Pegadinha|Lembre|Obs|Nota|Resumo|Conduta|Atalho|Macete)/i.test(rot[1]))){ini=rot[0];corpo=h.slice(rot[0].length)}
    const poe=(a)=>{const re=new RegExp('(?<![\\wÀ-ú.,/])'+a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\wÀ-ú])');const mm=corpo.match(re);const k=mm?mm.index:-1;if(k<0)return null;if(tx(a).length>=tx(corpo).length-2)return null;return ini+corpo.slice(0,k)+lacuna(a)+corpo.slice(k+a.length)};
    const tc=tx(corpo).length,bs=[...corpo.matchAll(/<b>([^<]+?)<\/b>/g)].filter(m=>!/[\wÀ-ú]/.test(corpo[m.index-1]||'')&&!/[\wÀ-ú:]/.test((corpo.slice(m.index+m[0].length).match(/^\s*(.)/)||[])[1]||'')&&!/[\wÀ-ú]/.test(corpo[m.index+m[0].length]||'')).map(m=>m[1]).filter(x=>!/:\s*$/.test(x)&&bom(x)&&tx(x).length<tc-2);
    if(bs.length){const a=bs[Math.floor(Math.random()*bs.length)];const k=corpo.indexOf('<b>'+a+'</b>');return ini+corpo.slice(0,k)+lacuna(a)+corpo.slice(k+a.length+7)}
    const sem=corpo.replace(/<\/?b>/g,'');const sl=sem.split(/\s*(?:→|=&gt;)\s*/);
    if(sl.length>1){const antes=sl[0].split(/:\s*/).pop();if(bom(antes)&&antes.length<sl[0].length+1){const r=(()=>{corpo=sem;return poe(antes)})();if(r)return r}}
    const ns=[...sem.matchAll(NUM)].filter(m=>!/^\s*(?:&[lg]t;|[<>≥≤=:])/.test(sem.slice(m.index+m[0].length))).map(m=>m[0].trim()).filter(bom);if(ns.length){corpo=sem;return poe(ns[Math.floor(Math.random()*ns.length)])}
    return null};
  const linhas=[];c.b.forEach(l=>{if(typeof l==='string')linhas.push(l);else l.r.forEach(r=>r.forEach((x,k)=>{if(k)linhas.push(x)}))});
  const podem=lac?linhas.filter(l=>gap(X.Ve(l))):[];const usar=new Set(podem.slice().sort(()=>Math.random()-.5).slice(0,3));
  const cel=s=>{let h=X.Ve(s);if(!lac||!usar.has(s))return h;const g=gap(h);return g==null?h:g};
