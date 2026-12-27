/**
 * Barra de rolagem própria, sempre visível na lateral direita.
 *
 * Pedido do Guilherme (27/12/2026): a rodinha do mouse quebrou e, no tablet, a barra
 * do navegador some ou não aceita arraste. Esta barra funciona só com clique (ou toque):
 *  - ▲ e ▼ rolam um pouco; segurar continua rolando, cada vez mais rápido;
 *  - clicar no trilho, acima ou abaixo do marcador, rola uma tela inteira;
 *  - o marcador pode ser arrastado.
 * Ela rola a página (window). Some sozinha quando não há o que rolar ou quando uma tela
 * trava a rolagem da página (Hospital 3D aberto, imagem ampliada, janelas).
 * O conteúdo ganha uma margem à direita do tamanho da barra, para nada ficar por baixo dela.
 */

const PASSO = 90; // px por clique nas setas
const MIN_MARCADOR = 44; // altura mínima do marcador, boa para clicar e arrastar

let raiz, trilho, marcador, quadro = 0;

function el() {
  return document.scrollingElement || document.documentElement;
}

function rolagemTravada() {
  const h = document.documentElement, b = document.body;
  return getComputedStyle(h).overflowY === "hidden" || getComputedStyle(b).overflowY === "hidden";
}

function atualizar() {
  quadro = 0;
  const s = el();
  const total = s.scrollHeight, visivel = window.innerHeight;
  const ativa = total - visivel > 4 && !rolagemTravada();
  document.documentElement.classList.toggle("com-barra-rolagem", ativa);
  raiz.hidden = !ativa;
  if (!ativa) return;
  const alturaTrilho = trilho.clientHeight;
  const h = Math.max(MIN_MARCADOR, Math.round((visivel / total) * alturaTrilho));
  const max = total - visivel;
  const topo = max > 0 ? Math.round((s.scrollTop / max) * (alturaTrilho - h)) : 0;
  marcador.style.height = h + "px";
  marcador.style.transform = `translateY(${topo}px)`;
  raiz.querySelector('[data-rolar="-1"]').disabled = s.scrollTop <= 0;
  raiz.querySelector('[data-rolar="1"]').disabled = s.scrollTop >= max - 1;
}

function agendar() {
  if (!quadro) quadro = requestAnimationFrame(atualizar);
}

function rolarPor(dy) {
  window.scrollBy({ top: dy, behavior: "auto" });
}

/** Setas: um passo no clique; segurando, repete e acelera. */
function ligarSeta(botao, sentido) {
  let espera = null, repete = null;
  const parar = () => {
    clearTimeout(espera);
    clearInterval(repete);
    espera = repete = null;
  };
  botao.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    parar();
    rolarPor(sentido * PASSO);
    let passo = PASSO / 3;
    espera = setTimeout(() => {
      repete = setInterval(() => {
        passo = Math.min(passo * 1.06, 70);
        rolarPor(sentido * passo);
      }, 16);
    }, 350);
    try { botao.setPointerCapture(e.pointerId); } catch {}
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) botao.addEventListener(ev, parar);
  // Teclado (Enter/Espaço) dispara click sem pointerdown.
  botao.addEventListener("click", (e) => {
    if (e.detail === 0) rolarPor(sentido * PASSO);
  });
}

function ligarTrilho() {
  // Clique no trilho: uma tela para cima ou para baixo.
  trilho.addEventListener("pointerdown", (e) => {
    if (e.target !== trilho) return;
    e.preventDefault();
    const r = marcador.getBoundingClientRect();
    const sentido = e.clientY < r.top ? -1 : 1;
    rolarPor(sentido * window.innerHeight * 0.85);
  });

  // Arrastar o marcador.
  let inicioY = 0, inicioScroll = 0, arrastando = false;
  marcador.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    arrastando = true;
    inicioY = e.clientY;
    inicioScroll = el().scrollTop;
    marcador.classList.add("is-arrastando");
    try { marcador.setPointerCapture(e.pointerId); } catch {}
  });
  marcador.addEventListener("pointermove", (e) => {
    if (!arrastando) return;
    const s = el();
    const livre = trilho.clientHeight - marcador.offsetHeight;
    if (livre <= 0) return;
    const max = s.scrollHeight - window.innerHeight;
    window.scrollTo({ top: inicioScroll + ((e.clientY - inicioY) / livre) * max, behavior: "auto" });
  });
  const soltar = () => {
    arrastando = false;
    marcador.classList.remove("is-arrastando");
  };
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) marcador.addEventListener(ev, soltar);
}

export function instalarBarraRolagem() {
  if (raiz) return;
  raiz = document.createElement("div");
  raiz.className = "barra-rolagem";
  raiz.hidden = true;
  raiz.setAttribute("aria-hidden", "true"); // leitores de tela e teclado já rolam a página sozinhos
  raiz.innerHTML = `
    <button type="button" class="barra-rolagem__seta" data-rolar="-1" tabindex="-1" title="Rolar para cima">▲</button>
    <div class="barra-rolagem__trilho"><div class="barra-rolagem__marcador" title="Arraste para rolar"></div></div>
    <button type="button" class="barra-rolagem__seta" data-rolar="1" tabindex="-1" title="Rolar para baixo">▼</button>`;
  document.body.appendChild(raiz);
  trilho = raiz.querySelector(".barra-rolagem__trilho");
  marcador = raiz.querySelector(".barra-rolagem__marcador");
  ligarSeta(raiz.querySelector('[data-rolar="-1"]'), -1);
  ligarSeta(raiz.querySelector('[data-rolar="1"]'), 1);
  ligarTrilho();

  window.addEventListener("scroll", agendar, { passive: true });
  window.addEventListener("resize", agendar);
  if ("ResizeObserver" in window) new ResizeObserver(agendar).observe(document.body);
  // Telas que travam a rolagem mudam o style de <html>/<body> ou classes do body.
  new MutationObserver(agendar).observe(document.documentElement, {
    attributes: true, attributeFilter: ["style", "class"],
  });
  new MutationObserver(agendar).observe(document.body, {
    attributes: true, attributeFilter: ["style", "class"], childList: true,
  });
  atualizar();
}
