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
 */
import { getAll } from "../db.js";
import { fetchJsonCached } from "../utils.js";
import { prepararSalvo, vigiarSalvo } from "../hospitalSalvo.js";

const PAGINA = "app/hospital/universitario.html";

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
.hu__carregando{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
  text-align:center;padding:24px;background:radial-gradient(circle at 50% 35%,#1d419c,#13233f 70%);font:600 17px/1.4 var(--font-sans,system-ui)}
.hu__carregando b{font-size:24px;color:#e8cd86}
.hu__carregando i{display:block;width:min(320px,70vw);height:6px;border-radius:3px;background:rgba(255,255,255,.15);overflow:hidden}
.hu__carregando i s{display:block;height:100%;width:30%;background:linear-gradient(90deg,#e8cd86,#c9a24b);animation:hu-vai 1.2s ease-in-out infinite}
@keyframes hu-vai{0%{transform:translateX(-100%)}100%{transform:translateX(340%)}}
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

function sair() {
  window.location.hash = "#/residencia/minha-preparacao";
}

export async function renderHospital(container) {
  instalarEstilos();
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
      quadro.src = PAGINA;
    });

  raiz.querySelector('[data-acao="voltar"]').addEventListener("click", sair);
  raiz.querySelector('[data-acao="tela"]').addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else raiz.requestFullscreen?.().catch(() => {});
  });

  function aoSairDaRota() {
    if (raiz.isConnected) return;
    document.documentElement.style.overflow = overflowAntes;
    window.removeEventListener("hashchange", aoSairDaRota);
    window.removeEventListener("message", aoMensagem);
    if (pararSalvo) pararSalvo();
    if (document.fullscreenElement) document.exitFullscreen?.();
    quadro.src = "about:blank";
  }
  window.addEventListener("hashchange", aoSairDaRota);
}
