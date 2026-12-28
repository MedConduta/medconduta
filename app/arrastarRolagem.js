/**
 * Arrastar a tela com o mouse, como se fosse o dedo.
 *
 * Pedido do Guilherme (28/12/2026), com a rodinha do mouse quebrada: segurar o clique
 * num espaço sem texto e arrastar rola a página, como no WhatsApp do tablet.
 *  - Só vale para mouse (no toque o navegador já faz isso sozinho).
 *  - Não começa em cima de texto, para não atrapalhar a seleção e o grifo, nem em
 *    botões, links, campos, vídeos e no Hospital 3D.
 *  - Só vira arraste depois de alguns pixels; um clique parado continua sendo clique.
 *    Depois de arrastar, o clique que viria ao soltar é ignorado (não abre o card).
 *  - Rola a caixa com rolagem própria em que o mouse estiver, ou a página.
 *  - Ao soltar com velocidade, a página continua deslizando um pouco e para.
 */

const LIMIAR = 6; // px até virar arraste
const INTERATIVO =
  "a,button,input,textarea,select,option,label,summary,video,audio,iframe,canvas,[contenteditable],[contenteditable] *," +
  "[role=button],[role=slider],[role=textbox],[draggable=true],.barra-rolagem,.hu,[data-sem-arraste]";

/** O ponto está em cima de uma letra de verdade (não só perto)? */
function sobreTexto(x, y) {
  let no = null, pos = 0;
  if (document.caretPositionFromPoint) {
    const c = document.caretPositionFromPoint(x, y);
    if (c) { no = c.offsetNode; pos = c.offset; }
  } else if (document.caretRangeFromPoint) {
    const r = document.caretRangeFromPoint(x, y);
    if (r) { no = r.startContainer; pos = r.startOffset; }
  }
  if (!no || no.nodeType !== Node.TEXT_NODE || !no.length) return false;
  const faixa = document.createRange();
  for (const i of [pos - 1, pos]) {
    if (i < 0 || i >= no.length || /\s/.test(no.data[i])) continue;
    faixa.setStart(no, i);
    faixa.setEnd(no, i + 1);
    for (const q of faixa.getClientRects()) {
      if (x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 1 && y <= q.bottom + 1) return true;
    }
  }
  return false;
}

/** Caixa que rola na vertical sob o mouse; se não houver, a página. */
function alvoRolagem(el) {
  for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight + 2) return n;
  }
  return null; // página
}

function paginaTravada() {
  return getComputedStyle(document.documentElement).overflowY === "hidden" ||
    getComputedStyle(document.body).overflowY === "hidden";
}

export function instalarArrastarRolagem() {
  if (instalarArrastarRolagem.feito) return;
  instalarArrastarRolagem.feito = true;

  let candidato = null; // {id, x, y, alvo}
  let arrastando = false;
  let ultimoY = 0, ultimoT = 0, vel = 0, inercia = 0;
  let engolirClique = false;

  const rolar = (alvo, dy) => {
    if (alvo) alvo.scrollTop += dy;
    else window.scrollBy(0, dy);
  };

  const pararInercia = () => { cancelAnimationFrame(inercia); inercia = 0; };

  document.addEventListener("pointerdown", (e) => {
    pararInercia();
    if (e.pointerType !== "mouse" || e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    const el = e.target instanceof Element ? e.target : null;
    if (!el || el.closest(INTERATIVO)) return;
    const alvo = alvoRolagem(el);
    if (!alvo && paginaTravada()) return;
    if (sobreTexto(e.clientX, e.clientY)) return;
    candidato = { id: e.pointerId, x: e.clientX, y: e.clientY, alvo };
    ultimoY = e.clientY; ultimoT = e.timeStamp; vel = 0;
  }, true);

  document.addEventListener("pointermove", (e) => {
    if (!candidato || e.pointerId !== candidato.id) return;
    if (!arrastando) {
      if (Math.abs(e.clientY - candidato.y) < LIMIAR && Math.abs(e.clientX - candidato.x) < LIMIAR) return;
      arrastando = true;
      document.documentElement.classList.add("arrastando-rolagem");
      window.getSelection()?.removeAllRanges();
      try { document.documentElement.setPointerCapture?.(e.pointerId); } catch {}
    }
    e.preventDefault();
    const dy = ultimoY - e.clientY;
    rolar(candidato.alvo, dy);
    const dt = Math.max(1, e.timeStamp - ultimoT);
    vel = 0.8 * (dy / dt) + 0.2 * vel; // px por ms, suavizado
    ultimoY = e.clientY; ultimoT = e.timeStamp;
  }, { capture: true, passive: false });

  const soltar = (e) => {
    if (!candidato || e.pointerId !== candidato.id) return;
    const alvo = candidato.alvo;
    candidato = null;
    if (!arrastando) return;
    arrastando = false;
    engolirClique = true;
    setTimeout(() => { engolirClique = false; }, 0);
    document.documentElement.classList.remove("arrastando-rolagem");
    // Deslize ao soltar, se o movimento ainda estava rápido.
    if (e.type === "pointerup" && e.timeStamp - ultimoT < 80 && Math.abs(vel) > 0.25) {
      let v = Math.max(-4, Math.min(4, vel)) * 16; // px por quadro
      const passo = () => {
        rolar(alvo, v);
        v *= 0.93;
        inercia = Math.abs(v) > 0.5 ? requestAnimationFrame(passo) : 0;
      };
      inercia = requestAnimationFrame(passo);
    }
  };
  document.addEventListener("pointerup", soltar, true);
  document.addEventListener("pointercancel", soltar, true);

  // O clique que o navegador dispara ao soltar depois de arrastar não deve abrir nada.
  document.addEventListener("click", (e) => {
    if (!engolirClique) return;
    engolirClique = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  // Nada de seleção de texto nem de arrastar imagem enquanto rola.
  document.addEventListener("selectstart", (e) => { if (arrastando) e.preventDefault(); }, true);
  document.addEventListener("dragstart", (e) => { if (candidato) e.preventDefault(); }, true);
  // Rodinha ou teclado param o deslize.
  window.addEventListener("wheel", pararInercia, { passive: true });
  window.addEventListener("keydown", pararInercia);
}
