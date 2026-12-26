/**
 * Aba Hospital: o Hospital Universitário Dr. Luís Silva, em 3D.
 *
 * O hospital é uma página própria (app/hospital/universitario.html, gerada por
 * ferramentas/hospital-universitario/montar.py a partir do modelo 3D enviado pelo Guilherme), com os
 * temas, flashcards e questões da plataforma. Ela só é baixada quando a aba é aberta.
 *
 * A plataforma conversa com o hospital só num sentido: lê (sem gravar nada) as respostas
 * já dadas nas questões e manda para o mentor os temas em que a pessoa mais erra. O
 * progresso do jogo é salvo sozinho na conta, num store próprio (app/hospitalSalvo.js),
 * e nunca mexe nas respostas e estatísticas.
 *
 * A aba abre num painel (nome, última visita, números e barras por área, tudo do progresso
 * do hospital) e o 3D só é baixado ao tocar em "Entrar no hospital" ou "Editar personagem".
 */
import { getAll } from "../db.js";
import { fetchJsonCached } from "../utils.js";
import { prepararSalvo, vigiarSalvo, CHAVES_HOSPITAL } from "../hospitalSalvo.js";

const PAGINA = "app/hospital/universitario.html";
const PAINEL = "app/hospital/painel.json";

const CSS = `
.hu{position:fixed;inset:0;z-index:1000;display:flex;flex-direction:column;background:#13233f;color:#fff}
.hu__barra{display:flex;align-items:center;gap:12px;padding:8px 12px;background:#0d1a30;border-bottom:1px solid rgba(232,205,134,.35);
  padding-top:max(8px,env(safe-area-inset-top))}
.hu__barra button{font:600 15px/1.2 var(--font-sans,system-ui);color:#fff;background:transparent;border:1px solid rgba(255,255,255,.28);
  border-radius:10px;padding:8px 14px;cursor:pointer;min-height:40px}
.hu__barra button:hover{background:rgba(255,255,255,.08)}
.hu__titulo{flex:1;min-width:0;font:700 16px/1.2 var(--font-sans,system-ui);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hu__titulo small{display:block;font-weight:500;font-size:12px;color:#e8cd86}
.hu__quadro{position:relative;flex:1;min-height:0}
.hu__quadro iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#13233f}
@media (orientation:landscape) and (max-height:540px){
  .hu__barra{padding:3px max(10px,env(safe-area-inset-right)) 3px max(10px,env(safe-area-inset-left));gap:8px}
  .hu__barra button{min-height:34px;padding:4px 12px;font-size:14px}
  .hu__titulo{font-size:14px}.hu__titulo small{display:none}
  .hu__quadro iframe{left:env(safe-area-inset-left);right:env(safe-area-inset-right);width:calc(100% - env(safe-area-inset-left) - env(safe-area-inset-right))}
}
.hu__carregando{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
  text-align:center;padding:24px;background:radial-gradient(circle at 50% 35%,#1d419c,#13233f 70%);font:600 17px/1.4 var(--font-sans,system-ui)}
.hu__carregando b{font-size:24px;color:#e8cd86}
.hu__carregando i{display:block;width:min(320px,70vw);height:6px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden}
.hu__carregando i s{display:block;height:100%;width:30%;background:linear-gradient(90deg,#e8cd86,#c9a24b);animation:hu-vai 1.2s ease-in-out infinite}
@keyframes hu-vai{0%{transform:translateX(-100%)}100%{transform:translateX(340%)}}
.hup{max-width:760px;margin:0 auto;padding:var(--space-4,16px) var(--space-4,16px) 96px}
.hup__card{background:var(--color-surface);border:1px solid var(--color-border);border-radius:var(--radius-lg,16px);padding:20px;box-shadow:var(--shadow-sm,none)}
.hup h1{font:700 var(--fs-xl,1.75rem)/1.2 var(--font-display);margin:0 0 6px;color:var(--color-text)}
.hup__sub{color:var(--color-text-secondary);margin:0 0 16px;font-size:var(--fs-sm)}
.hup__acoes{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:20px}
.hup__acoes button{white-space:nowrap;flex:1 1 auto;font:600 var(--fs-base)/1.2 var(--font-sans);border-radius:12px;padding:12px 20px;min-height:48px;cursor:pointer;border:1px solid var(--color-border-strong);background:var(--color-surface);color:var(--color-text)}
.hup__acoes .hup__entrar{background:var(--gradient-accent);color:#fff;border:0;box-shadow:var(--shadow-accent);flex:2 1 auto}
.hup__nums{display:grid;grid-template-columns:1fr 1fr;gap:14px 18px;margin-bottom:22px}
.hup__nums div{background:var(--color-bg-subtle);border-radius:12px;padding:12px 14px}
.hup__nums b{display:block;font:700 var(--fs-xl)/1.1 var(--font-display);color:var(--color-text)}
.hup__nums b small{font-size:var(--fs-sm);font-weight:600;color:var(--color-text-secondary)}
.hup__nums span{color:var(--color-text-secondary);font-size:var(--fs-sm)}
.hup h2{font:700 var(--fs-md)/1.3 var(--font-display);margin:0 0 10px}
.hup__barra{margin:0 0 12px}
.hup__barra p{display:flex;justify-content:space-between;margin:0 0 4px;font-size:var(--fs-sm);color:var(--color-text)}
.hup__barra p span{color:var(--color-text-secondary);font-variant-numeric:tabular-nums}
.hup__barra i{display:block;height:8px;border-radius:4px;background:var(--color-bg-subtle);overflow:hidden}
.hup__barra i s{display:block;height:100%;background:var(--color-accent);border-radius:4px;min-width:0}
.hup__nota{color:var(--color-text-muted);font-size:var(--fs-xs);margin:14px 0 0}
@media (max-width:640px){.hu__titulo small{display:none}.hu__barra{gap:8px;padding:6px 8px}.hu__barra button{padding:6px 10px;font-size:14px}}
`;

function instalarEstilos() {
  if (document.getElementById("hu-estilos")) return;
  const s = document.createElement("style");
  s.id = "hu-estilos";
  s.textContent = CSS;
  document.head.appendChild(s);
}

/** Temas em que a pessoa mais erra, só a partir do que já está gravado (leitura). */
export async function pontosFracos() {
  const [respostas, temas] = await Promise.all([
    getAll("respostas").catch(() => []),
    fetchJsonCached("data/temas.json").catch(() => []),
  ]);
  const porId = new Map((temas || []).map((t) => [t.id, t]));
  const porTema = new Map();
  for (const r of respostas || []) {
    if (!r || !r.temaId || !porId.has(r.temaId)) continue;
    const a = porTema.get(r.temaId) || { total: 0, certas: 0 };
    a.total += 1;
    if (r.acertou) a.certas += 1;
    porTema.set(r.temaId, a);
  }
  return [...porTema.entries()]
    .filter(([, a]) => a.total >= 2 && a.certas / a.total < 0.7)
    .sort((x, y) => x[1].certas / x[1].total - y[1].certas / y[1].total || y[1].total - x[1].total)
    .slice(0, 30)
    .map(([id, a]) => ({
      materia: porId.get(id).categoria,
      assunto: porId.get(id).titulo,
      acerto: Math.round((a.certas / a.total) * 100),
    }));
}

function abrirHospital(container, modo) {
  container.innerHTML = `
    <div class="hu" role="application" aria-label="Hospital Universitário Dr. Luís Silva em 3D">
      <div class="hu__barra">
        <button type="button" data-acao="voltar" aria-label="Voltar para a plataforma">← Voltar</button>
        <div class="hu__titulo">Hospital Universitário Dr. Luís Silva<small>Seu plantão de 12 horas, com os temas e as questões da plataforma</small></div>
        <button type="button" data-acao="tela" aria-label="Tela cheia">⛶</button>
      </div>
      <div class="hu__quadro">
        <iframe title="Hospital Universitário Dr. Luís Silva" allow="fullscreen; autoplay" allowfullscreen></iframe>
        <div class="hu__carregando" aria-live="polite"><b>Hospital Universitário Dr. Luís Silva</b>
          <span>Carregando o hospital. Na primeira vez pode levar alguns instantes; depois ele fica guardado no aparelho.</span><i><s></s></i></div>
      </div>
    </div>`;

  const raiz = container.querySelector(".hu");
  const quadro = raiz.querySelector("iframe");
  const carregando = raiz.querySelector(".hu__carregando");
  const overflowAntes = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";

  let fracos = null;
  const enviar = () => {
    if (fracos && quadro.contentWindow) quadro.contentWindow.postMessage({ vdnFracos: fracos }, location.origin);
  };
  pontosFracos()
    .then((l) => {
      fracos = l;
      enviar();
    })
    .catch(() => {});

  function aoMensagem(e) {
    if (e.source !== quadro.contentWindow) return;
    if (e.data && e.data.huPronto) enviar();
  }
  window.addEventListener("message", aoMensagem);

  quadro.addEventListener("load", () => {
    if (quadro.src === "about:blank") return;
    carregando.remove();
    enviar();
    try {
      quadro.contentWindow.focus();
    } catch {
      /* sem foco: segue */
    }
  });
  // traz da conta o progresso mais novo antes de o jogo ler o salvo do aparelho
  let pararSalvo = null;
  prepararSalvo()
    .catch(() => {})
    .finally(() => {
      if (!raiz.isConnected) return;
      pararSalvo = vigiarSalvo();
      quadro.src = PAGINA + "#" + modo + (matchMedia("(pointer:coarse)").matches || /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) ? "&toque" : "");
    });

  raiz.querySelector('[data-acao="voltar"]').addEventListener("click", () => {
    fechar();
    renderHospital(container);
  });
  raiz.querySelector('[data-acao="tela"]').addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else raiz.requestFullscreen?.().catch(() => {});
  });

  let fechado = false;
  function fechar() {
    if (fechado) return;
    fechado = true;
    document.documentElement.style.overflow = overflowAntes;
    window.removeEventListener("hashchange", aoSairDaRota);
    window.removeEventListener("message", aoMensagem);
    if (pararSalvo) pararSalvo();
    if (document.fullscreenElement) document.exitFullscreen?.();
    quadro.src = "about:blank";
  }
  function aoSairDaRota() {
    if (raiz.isConnected) return;
    fechar();
  }
  window.addEventListener("hashchange", aoSairDaRota);
}

/** Números do painel, só a partir do progresso do hospital salvo (nunca das respostas da plataforma). */
export function resumoHospital(salvo, painel) {
  const s = salvo || {};
  const t = s.t || {};
  const cats = (painel && painel.cats) || [];
  const temas = (painel && painel.t) || [];
  const porCat = cats.map((n) => ({ n, feitos: 0, total: 0 }));
  let estudados = 0, feitas = 0, certas = 0;
  temas.forEach(([c], i) => {
    if (porCat[c]) porCat[c].total += 1;
    const x = t[i];
    if (!x) return;
    const q = Object.values(x.q || {});
    if ((x.v || []).length || q.length) {
      estudados += 1;
      if (porCat[c]) porCat[c].feitos += 1;
    }
    feitas += q.length;
    certas += q.filter(Boolean).length;
  });
  const hoje = new Date().toLocaleDateString("pt-BR");
  return {
    aberto: s.ab || null,
    ultimo: s.ult || null,
    estudados,
    total: temas.length,
    feitas,
    acerto: feitas ? Math.round((certas / feitas) * 100) : null,
    hoje: s.hoje && s.hoje.d === hoje ? s.hoje.n || 0 : 0,
    porCat: porCat.sort((a, b) => b.feitos / (b.total || 1) - a.feitos / (a.total || 1) || b.total - a.total || a.n.localeCompare(b.n)),
  };
}

const esc = (x) => String(x ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export async function renderHospital(container) {
  instalarEstilos();
  container.innerHTML = `<div class="hup"><div class="hup__card"><h1>Hospital Universitário Dr. Luís Silva</h1><p class="hup__sub">Carregando o seu progresso…</p></div></div>`;
  // traz da conta o progresso mais novo antes de mostrar os números
  await prepararSalvo().catch(() => {});
  const painel = await fetchJsonCached(PAINEL).catch(() => null);
  if (!container.isConnected) return;
  let salvo = null;
  try {
    salvo = JSON.parse(localStorage.getItem(CHAVES_HOSPITAL[0]) || "null");
  } catch {
    salvo = null;
  }
  const r = resumoHospital(salvo, painel);
  const sub = [r.aberto ? `aberto em ${esc(r.aberto)}` : "primeira visita", r.ultimo ? `na última vez: ${esc(r.ultimo)}` : ""].filter(Boolean).join(" · ");
  container.innerHTML = `
    <div class="hup">
      <section class="hup__card" aria-label="Seu hospital">
        <h1>Hospital Universitário Dr. Luís Silva</h1>
        <p class="hup__sub">${sub}</p>
        <div class="hup__acoes">
          <button type="button" class="hup__entrar" data-acao="entrar">▶ ${r.aberto ? "Entrar no hospital" : "Conhecer o hospital"}</button>
          <button type="button" data-acao="editar">Editar personagem</button>
        </div>
        <div class="hup__nums">
          <div><b>${r.estudados} <small>de ${r.total}</small></b><span>assuntos estudados</span></div>
          <div><b>${r.feitas}</b><span>questões feitas</span></div>
          <div><b>${r.acerto == null ? "–" : r.acerto + "%"}</b><span>de acerto</span></div>
          <div><b>${r.hoje}</b><span>questões hoje</span></div>
        </div>
        <h2>Assuntos estudados por área</h2>
        ${r.porCat.map((c) => `<div class="hup__barra"><p>${esc(c.n)}<span>${c.feitos}/${c.total}</span></p><i><s style="width:${c.total ? (100 * c.feitos) / c.total : 0}%"></s></i></div>`).join("")}
        <p class="hup__nota">Estes números contam só o que você faz dentro do hospital. As suas respostas e estatísticas da plataforma continuam separadas.</p>
      </section>
    </div>`;
  container.querySelector('[data-acao="entrar"]').addEventListener("click", () => abrirHospital(container, "entrar"));
  container.querySelector('[data-acao="editar"]').addEventListener("click", () => abrirHospital(container, "editar"));
}

