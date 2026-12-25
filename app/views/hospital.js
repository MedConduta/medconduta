/**
 * MedConduta — aba Hospital (Hospital 3D de estudo).
 *
 * Esta tela só é baixada quando a aba é aberta (import dinâmico no main.js),
 * e o motor 3D só depois disso: o resto da plataforma, inclusive o uso sem
 * internet, não carrega nada do jogo. O progresso do jogo fica numa chave
 * própria do aparelho e não toca nas respostas nem nas estatísticas.
 */
import { simboloSVG } from "../hospital/simbolo.js";

const CHAVE = "medconduta:hospital:v1";

function lerSalvo() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || "null") || {};
  } catch {
    return {};
  }
}
function gravar(parcial) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...lerSalvo(), ...parcial }));
  } catch {
    /* sem espaço ou modo privado: o jogo segue, só não lembra a posição */
  }
}

const ESTILOS = `
.hosp{position:fixed;inset:0;z-index:1000;background:#cfe6f5;color:#13203a;font-family:var(--font-sans);
  overscroll-behavior:none;touch-action:none;-webkit-user-select:none;user-select:none;overflow:hidden}
.hosp [hidden]{display:none!important}
.hosp canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}
.hosp button{font:inherit;cursor:pointer}
.hosp__abertura{position:absolute;left:0;right:0;bottom:0;padding:24px 20px calc(28px + env(safe-area-inset-bottom));
  display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;
  background:linear-gradient(to top,rgba(248,243,234,.97) 55%,rgba(248,243,234,0))}
.hosp__marca{display:flex;align-items:center;gap:12px}
.hosp__titulo{font-family:var(--font-display);font-weight:800;font-size:clamp(1.6rem,6vw,2.4rem);line-height:1.05;margin:0}
.hosp__titulo span{color:#2457d6;display:block}
.hosp__lema{margin:0;font-size:1.05rem;color:#4a5670;max-width:30ch}
.hosp__entrar{min-width:220px;min-height:56px;padding:0 32px;border:0;border-radius:999px;background:#2457d6;color:#fff;
  font-family:var(--font-display);font-weight:800;font-size:1.35rem;box-shadow:0 0 0 4px #e0a526,0 10px 24px rgba(36,87,214,.35)}
.hosp__entrar:disabled{opacity:.6}
.hosp__voltar{background:none;border:0;color:#4a5670;text-decoration:underline;font-size:1rem;min-height:44px;padding:0 12px}
.hosp__topo{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;gap:8px;
  padding:calc(10px + env(safe-area-inset-top)) 12px 10px;pointer-events:none}
.hosp__topo>*{pointer-events:auto}
.hosp__andar{display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.92);border-radius:999px;padding:6px 14px 6px 8px;
  box-shadow:0 2px 10px rgba(19,32,58,.15);font-weight:700;font-size:1rem}
.hosp__andar small{font-weight:400;color:#56637d}
.hosp__espaco{flex:1}
.hosp__btn{min-width:48px;min-height:48px;border-radius:999px;border:0;background:rgba(255,255,255,.94);color:#13203a;
  box-shadow:0 2px 10px rgba(19,32,58,.15);font-weight:700;font-size:1rem;padding:0 16px}
.hosp__btn[aria-pressed="true"]{background:#14a08f;color:#fff}
.hosp__aviso{position:absolute;left:50%;top:calc(74px + env(safe-area-inset-top));transform:translate(-50%,-12px);opacity:0;
  transition:opacity .25s,transform .25s;background:#fff;border-radius:18px;padding:12px 20px;text-align:center;
  box-shadow:0 8px 24px rgba(19,32,58,.2);border-top:6px solid var(--cor,#2457d6);min-width:240px;max-width:calc(100% - 32px);pointer-events:none}
.hosp__aviso.is-visivel{opacity:1;transform:translate(-50%,0)}
.hosp__aviso strong{display:block;font-family:var(--font-display);font-size:1.3rem}
.hosp__aviso span{color:#56637d}
.hosp__aviso em{display:block;font-style:normal;font-size:.9rem;color:#8491ac;margin-top:4px}
.hosp__dica{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);
  background:rgba(19,32,58,.78);color:#fff;border-radius:999px;padding:8px 16px;font-size:.95rem;white-space:nowrap;
  transition:opacity .6s;pointer-events:none}
.hosp__joy{position:absolute;left:calc(22px + env(safe-area-inset-left));bottom:calc(22px + env(safe-area-inset-bottom));
  width:132px;height:132px;border-radius:50%;background:rgba(255,255,255,.35);border:3px solid rgba(255,255,255,.85);
  box-shadow:0 4px 16px rgba(19,32,58,.18);touch-action:none}
.hosp__joy i{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;
  background:#2457d6;box-shadow:0 0 0 3px #e0a526;transition:transform .08s}
.hosp__carregando{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
  background:#f8f3ea;font-size:1.1rem;color:#4a5670;text-align:center;padding:24px}
.hosp__carregando .hosp__btn{background:#2457d6;color:#fff}
@media (min-width:900px){.hosp__abertura{padding-bottom:48px}}
@media (max-width:600px){.hosp__aviso{padding:10px 16px;min-width:0;width:max-content;max-width:calc(100% - 40px)}
  .hosp__aviso strong{font-size:1.1rem}.hosp__aviso span{font-size:.95rem}.hosp__aviso em{font-size:.82rem}}
`;

function instalarEstilos() {
  if (document.getElementById("hosp-estilos")) return;
  const s = document.createElement("style");
  s.id = "hosp-estilos";
  s.textContent = ESTILOS;
  document.head.appendChild(s);
}

async function esperarFontes() {
  if (!document.fonts?.load) return;
  const fontes = Promise.all([
    document.fonts.load("800 64px 'Bricolage Grotesque'"),
    document.fonts.load("700 36px 'Atkinson Hyperlegible'"),
  ]).catch(() => {});
  await Promise.race([fontes, new Promise((r) => setTimeout(r, 1500))]);
}

function sair() {
  window.location.hash = "#/residencia/minha-preparacao";
}

export async function renderHospital(container) {
  instalarEstilos();
  const toqueGrosso = window.matchMedia?.("(pointer: coarse)").matches;
  const salvo = lerSalvo();
  const jaEntrou = Number.isFinite(salvo.x);

  container.innerHTML = `
    <div class="hosp" role="application" aria-label="Hospital-Escola MedConduta em 3D">
      <canvas tabindex="0" aria-label="Hospital em 3D: toque no chão ou use as setas para andar"></canvas>
      <div class="hosp__abertura" hidden>
        <div class="hosp__marca">${simboloSVG(54)}
          <h1 class="hosp__titulo">Hospital-Escola <span>MedConduta</span></h1>
        </div>
        <p class="hosp__lema">A prática médica do dia a dia, sala por sala.</p>
        <button class="hosp__entrar" type="button">${jaEntrou ? "Continuar" : "Entrar"}</button>
        <button class="hosp__voltar" type="button">Voltar à plataforma</button>
      </div>
      <div class="hosp__hud" hidden>
        <div class="hosp__topo">
          <div class="hosp__andar">${simboloSVG(26)} <span>Térreo <small>· Grandes áreas</small></span></div>
          <div class="hosp__espaco"></div>
          <button class="hosp__btn" type="button" data-acao="leve" aria-pressed="false" title="Modo leve: menos efeitos, mais rápido">Leve</button>
          <button class="hosp__btn" type="button" data-acao="sair" aria-label="Sair do hospital">✕</button>
        </div>
        <div class="hosp__aviso" aria-live="polite"></div>
        ${toqueGrosso ? '<div class="hosp__joy" aria-hidden="true"><i></i></div>' : ""}
        <div class="hosp__dica">${toqueGrosso ? "Toque no chão para andar" : "Use as setas ou clique no chão para andar"}</div>
      </div>
      <div class="hosp__carregando"><div>${simboloSVG(64)}</div><div>Abrindo o hospital…</div></div>
    </div>`;

  const raiz = container.querySelector(".hosp");
  const abertura = raiz.querySelector(".hosp__abertura");
  const hud = raiz.querySelector(".hosp__hud");
  const carregando = raiz.querySelector(".hosp__carregando");
  const aviso = raiz.querySelector(".hosp__aviso");
  const dica = raiz.querySelector(".hosp__dica");
  const btnLeve = raiz.querySelector('[data-acao="leve"]');

  // trava a rolagem da página por trás do jogo enquanto a aba estiver aberta
  const overflowAntes = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  let jogo = null;
  function aoSairDaRota() {
    if (raiz.isConnected) return;
    document.documentElement.style.overflow = overflowAntes;
    window.removeEventListener("hashchange", aoSairDaRota);
    jogo?.destruir();
  }
  window.addEventListener("hashchange", aoSairDaRota);

  let criarJogo;
  try {
    [{ criarJogo }] = await Promise.all([import("../hospital/jogo.js"), esperarFontes()]);
  } catch {
    carregando.innerHTML = `<div>${simboloSVG(64)}</div>
      <p>Não consegui abrir o hospital agora. Ele precisa de internet na primeira vez.</p>
      <button class="hosp__btn" type="button">Voltar</button>`;
    carregando.querySelector("button").addEventListener("click", sair);
    return;
  }
  if (!raiz.isConnected) return;

  let leve = Boolean(salvo.leve);
  btnLeve.setAttribute("aria-pressed", String(leve));
  let timerAviso = 0;

  function mostrarSala(sala) {
    clearTimeout(timerAviso);
    if (!sala) {
      aviso.classList.remove("is-visivel");
      return;
    }
    aviso.style.setProperty("--cor", sala.cor);
    aviso.innerHTML = `<strong>${sala.area}</strong><span>${sala.local}</span><em>Equipe e casos desta sala chegam na próxima etapa.</em>`;
    aviso.classList.add("is-visivel");
    timerAviso = setTimeout(() => aviso.classList.remove("is-visivel"), 4000);
  }

  function iniciar(direto) {
    const canvasAntigo = raiz.querySelector("canvas");
    const canvas = canvasAntigo.cloneNode(false);
    canvasAntigo.replaceWith(canvas);
    jogo = criarJogo({
      canvas,
      leve,
      salvo: lerSalvo(),
      aoEntrarSala: mostrarSala,
      aoSalvar: (p) => gravar(p),
      aoErro: () => {
        carregando.hidden = false;
        carregando.innerHTML = `<div>${simboloSVG(64)}</div>
          <p>Este aparelho não conseguiu desenhar o 3D. Tente fechar outros apps ou usar outro navegador.</p>
          <button class="hosp__btn" type="button">Voltar</button>`;
        carregando.querySelector("button").addEventListener("click", sair);
      },
    });
    if (!jogo) return;
    raiz._jogo = jogo; // usado nos testes automáticos
    if (direto) {
      jogo.entrar();
      abertura.hidden = true;
      hud.hidden = false;
    }
  }

  iniciar(false);
  if (!jogo) return;
  carregando.hidden = true;
  abertura.hidden = false;
  raiz.querySelector(".hosp__entrar").focus({ preventScroll: true });

  raiz.querySelector(".hosp__entrar").addEventListener("click", () => {
    jogo.entrar();
    abertura.hidden = true;
    hud.hidden = false;
    raiz.querySelector("canvas").focus({ preventScroll: true });
    setTimeout(() => (dica.style.opacity = "0"), 6000);
  });
  raiz.querySelector(".hosp__voltar").addEventListener("click", sair);
  raiz.querySelector('[data-acao="sair"]').addEventListener("click", sair);
  btnLeve.addEventListener("click", () => {
    leve = !leve;
    gravar({ leve });
    btnLeve.setAttribute("aria-pressed", String(leve));
    jogo.destruir();
    iniciar(true);
  });

  // controle na tela (celular e tablet)
  const joy = raiz.querySelector(".hosp__joy");
  if (joy) {
    const knob = joy.querySelector("i");
    let id = null;
    const mover = (e) => {
      const r = joy.getBoundingClientRect();
      const raio = r.width / 2;
      let x = (e.clientX - (r.left + raio)) / raio;
      let y = (e.clientY - (r.top + raio)) / raio;
      const d = Math.hypot(x, y);
      if (d > 1) {
        x /= d;
        y /= d;
      }
      knob.style.transform = `translate(${x * raio * 0.55}px, ${y * raio * 0.55}px)`;
      jogo?.definirJoystick(x, y);
    };
    const soltar = () => {
      id = null;
      knob.style.transform = "";
      jogo?.definirJoystick(0, 0);
    };
    joy.addEventListener("pointerdown", (e) => {
      id = e.pointerId;
      try {
        joy.setPointerCapture(id);
      } catch {
        /* sem captura o controle ainda funciona enquanto o dedo estiver em cima */
      }
      mover(e);
      dica.style.opacity = "0";
    });
    joy.addEventListener("pointermove", (e) => e.pointerId === id && mover(e));
    joy.addEventListener("pointerup", soltar);
    joy.addEventListener("pointercancel", soltar);
  }
}
