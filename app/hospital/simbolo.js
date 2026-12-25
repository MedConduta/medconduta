/**
 * Símbolo do Hospital-Escola MedConduta: cruz de cantos arredondados cortada
 * por um traçado de batimento. Aparece na fachada, nas placas e nos menus.
 */
export function desenharSimbolo(g, cx, cy, tam, cores = {}) {
  const corCruz = cores.cruz || "#2457d6";
  const corLinha = cores.linha || "#e0a526";
  const b = tam * 0.34; // largura do braço
  const r = b * 0.32;
  const meia = tam / 2;
  g.save();
  g.translate(cx, cy);
  g.fillStyle = corCruz;
  const caixa = (x, y, w, h) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fill();
  };
  caixa(-b / 2, -meia, b, tam);
  caixa(-meia, -b / 2, tam, b);
  g.strokeStyle = corLinha;
  g.lineWidth = Math.max(2, tam * 0.075);
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(-meia * 1.05, 0);
  g.lineTo(-b * 0.55, 0);
  g.lineTo(-b * 0.25, -b * 0.9);
  g.lineTo(b * 0.1, b * 0.8);
  g.lineTo(b * 0.35, -b * 0.3);
  g.lineTo(b * 0.55, 0);
  g.lineTo(meia * 1.05, 0);
  g.stroke();
  g.restore();
}

/** SVG do mesmo símbolo, para a interface em HTML. */
export function simboloSVG(tam = 32) {
  return `<svg width="${tam}" height="${tam}" viewBox="-50 -50 100 100" aria-hidden="true">
    <rect x="-17" y="-50" width="34" height="100" rx="11" fill="#2457d6"/>
    <rect x="-50" y="-17" width="100" height="34" rx="11" fill="#2457d6"/>
    <polyline points="-52,0 -18,0 -8,-30 4,27 12,-10 19,0 52,0" fill="none" stroke="#e0a526" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}
