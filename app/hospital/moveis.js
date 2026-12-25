/**
 * Hospital 3D — móveis de cada tipo de sala.
 *
 * Tudo é montado num referencial "canônico": a sala vai de -4 a 4 em x e em z,
 * e a porta fica na parede de x = -4 (lado do corredor). O motor gira a sala
 * para o lado certo do corredor. Cada sala tem um objeto central marcante que
 * diz, de longe, do que ela trata.
 */
import * as THREE from "./three.js";
import { RoundedBoxGeometry } from "./three.js";

const mats = new Map();
export function material(cor, extra = {}) {
  const chave = cor + JSON.stringify(extra);
  if (!mats.has(chave)) mats.set(chave, new THREE.MeshLambertMaterial({ color: cor, ...extra }));
  return mats.get(chave);
}

/** Quadro com desenho em canvas (placas, telas de monitor, murais). */
export function textura(largura, altura, desenhar) {
  const c = document.createElement("canvas");
  c.width = largura;
  c.height = altura;
  desenhar(c.getContext("2d"), largura, altura);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function telaMonitor(cor = "#38e07b") {
  return textura(256, 160, (g, w, h) => {
    g.fillStyle = "#0d1b24";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = cor;
    g.lineWidth = 4;
    g.beginPath();
    const y = h * 0.42;
    g.moveTo(0, y);
    for (let x = 0; x < w; x += 64) {
      g.lineTo(x + 20, y);
      g.lineTo(x + 26, y - 38);
      g.lineTo(x + 32, y + 22);
      g.lineTo(x + 38, y);
      g.lineTo(x + 64, y);
    }
    g.stroke();
    g.strokeStyle = "#5bc0ff";
    g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.78 + Math.sin(x / 14) * 9);
    g.stroke();
  });
}

function criarAjudantes(grupo, colisores) {
  function caixa(w, h, d, cor, x, y, z, op = {}) {
    const geo = op.reto ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(op.raio ?? 0.05, w / 2, h / 2, d / 2));
    const m = new THREE.Mesh(geo, op.material || material(cor));
    m.position.set(x, y + h / 2, z);
    m.castShadow = op.sombra !== false;
    m.receiveShadow = true;
    grupo.add(m);
    if (op.colide) colisores.push({ x, z, w: w + (op.folga || 0), d: d + (op.folga || 0) });
    return m;
  }
  function cilindro(rTopo, rBase, h, cor, x, y, z, op = {}) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTopo, rBase, h, op.lados || 18), op.material || material(cor));
    m.position.set(x, y + h / 2, z);
    m.castShadow = op.sombra !== false;
    grupo.add(m);
    if (op.colide) colisores.push({ x, z, w: rBase * 2, d: rBase * 2 });
    return m;
  }
  function esfera(r, cor, x, y, z, op = {}) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), op.material || material(cor));
    m.position.set(x, y, z);
    m.castShadow = true;
    grupo.add(m);
    if (op.colide) colisores.push({ x, z, w: r * 2, d: r * 2 });
    return m;
  }
  /** Plano vertical com textura, encostado numa parede. */
  function quadro(tex, w, h, x, y, z, rotY = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    grupo.add(m);
    return m;
  }
  function planta(x, z) {
    cilindro(0.2, 0.16, 0.38, "#b5734a", x, 0, z, { colide: true });
    esfera(0.32, "#3f8f4a", x, 0.7, z);
    esfera(0.22, "#4fa85a", x + 0.12, 0.95, z - 0.05);
  }
  function cadeira(x, z, cor, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    grupo.add(g);
    const assento = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.08, 0.46, 2, 0.03), material(cor));
    assento.position.y = 0.46;
    const encosto = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.5, 0.07, 2, 0.03), material(cor));
    encosto.position.set(0, 0.74, -0.2);
    const pe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), material("#7d8794"));
    pe.position.y = 0.22;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 16), material("#5b6470"));
    base.position.y = 0.02;
    [assento, encosto, pe, base].forEach((m) => {
      m.castShadow = true;
      g.add(m);
    });
    colisores.push({ x, z, w: 0.55, d: 0.55 });
    return g;
  }
  function mesaComComputador(x, z, w, d, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    grupo.add(g);
    const tampo = new THREE.Mesh(new RoundedBoxGeometry(w, 0.06, d, 2, 0.02), material("#c9a27a"));
    tampo.position.y = 0.75;
    const pes = new THREE.Mesh(new RoundedBoxGeometry(w - 0.1, 0.7, d - 0.15, 2, 0.02), material("#e9e4da"));
    pes.position.y = 0.37;
    const tela = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.35, 0.04, 2, 0.015), material("#1f2a36"));
    tela.position.set(0, 1.03, -d / 2 + 0.15);
    const brilho = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshBasicMaterial({ color: "#9ec5ff" }));
    brilho.position.set(0, 1.03, -d / 2 + 0.175);
    const teclado = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.02, 0.14, 1, 0.01), material("#e3e6ea"));
    teclado.position.set(0, 0.79, -d / 2 + 0.45);
    [tampo, pes, tela, brilho, teclado].forEach((m) => {
      m.castShadow = true;
      g.add(m);
    });
    const giro = Math.abs(Math.sin(rotY)) > 0.5;
    colisores.push({ x, z, w: giro ? d : w, d: giro ? w : d });
  }
  return { caixa, cilindro, esfera, quadro, planta, cadeira, mesaComComputador };
}

/** Cama hospitalar com a cabeceira para +x. */
function cama(a, x, z, corLencol) {
  a.caixa(2.0, 0.42, 0.95, "#d9dde3", x, 0.12, z, { colide: true });
  a.caixa(1.92, 0.16, 0.9, "#ffffff", x, 0.54, z);
  a.caixa(0.9, 0.06, 0.92, corLencol, x - 0.45, 0.68, z, { raio: 0.03 });
  a.caixa(0.36, 0.1, 0.6, "#f4f6fa", x + 0.72, 0.7, z, { raio: 0.04 });
  a.caixa(0.08, 0.75, 0.95, "#aab4c0", x + 1.0, 0.12, z);
  [-0.85, 0.85].forEach((dx) =>
    [-0.4, 0.4].forEach((dz) => a.esfera(0.06, "#4a5059", x + dx, 0.06, z + dz))
  );
}

function suporteSoro(a, x, z) {
  a.cilindro(0.18, 0.18, 0.04, "#7f8a96", x, 0, z, { colide: true });
  a.cilindro(0.015, 0.015, 1.85, "#b8c0c9", x, 0.02, z);
  a.caixa(0.14, 0.2, 0.05, "#dff1ff", x + 0.08, 1.55, z, {
    material: new THREE.MeshLambertMaterial({ color: "#dff1ff", transparent: true, opacity: 0.8 }),
  });
}

function monitorPedestal(a, x, z, rotY) {
  a.cilindro(0.2, 0.2, 0.04, "#6b7480", x, 0, z, { colide: true });
  a.cilindro(0.025, 0.025, 1.15, "#9aa4b0", x, 0.02, z);
  const caixa = a.caixa(0.5, 0.36, 0.14, "#2a3440", x, 1.15, z);
  caixa.rotation.y = rotY;
  const tela = a.quadro(telaMonitor(), 0.44, 0.28, x + Math.sin(rotY) * 0.075, 1.33, z + Math.cos(rotY) * 0.075, rotY);
  return tela;
}

/** Maca de pronto-socorro (com rodas e grades), cabeceira para +x. */
function maca(a, x, z, cor) {
  a.caixa(1.95, 0.12, 0.7, "#8e99a6", x, 0.55, z, { colide: true });
  a.caixa(1.85, 0.12, 0.64, "#f4f6fa", x, 0.67, z);
  a.caixa(0.6, 0.12, 0.64, cor, x + 0.55, 0.79, z, { raio: 0.05 }).rotation.z = 0.35;
  [-0.36, 0.36].forEach((dz) => a.caixa(1.2, 0.18, 0.03, "#b8c0c9", x - 0.1, 0.8, z + dz, { reto: true, sombra: false }));
  a.cilindro(0.05, 0.05, 0.5, "#9aa4b0", x, 0.05, z);
  [-0.8, 0.8].forEach((dx) => [-0.28, 0.28].forEach((dz) => a.esfera(0.06, "#333b45", x + dx, 0.06, z + dz)));
}

function cilindroOxigenio(a, x, z) {
  a.cilindro(0.11, 0.11, 1.2, "#2f9e5b", x, 0, z, { colide: true });
  a.esfera(0.11, "#2f9e5b", x, 1.2, z);
  a.cilindro(0.03, 0.03, 0.12, "#c0c7cf", x, 1.28, z);
}

function carrinhoParada(a, x, z) {
  a.caixa(0.85, 0.95, 0.55, "#d63a3a", x, 0.08, z, { colide: true, folga: 0.05 });
  [0.25, 0.5, 0.75].forEach((y) => a.caixa(0.8, 0.03, 0.02, "#a82424", x, 0.08 + y, z + 0.28, { reto: true, sombra: false }));
  a.caixa(0.45, 0.24, 0.36, "#f2c230", x, 1.03, z);
  a.quadro(telaMonitor("#ffe066"), 0.28, 0.15, x, 1.17, z + 0.185);
}

function ventilador(a, x, z, rotY = 0) {
  a.cilindro(0.22, 0.22, 0.05, "#6b7480", x, 0, z, { colide: true });
  a.cilindro(0.03, 0.03, 0.75, "#9aa4b0", x, 0.05, z);
  a.caixa(0.42, 0.5, 0.32, "#eef1f5", x, 0.8, z);
  const tela = telaMonitor("#7fd4ff");
  a.quadro(tela, 0.32, 0.22, x + Math.sin(rotY) * 0.17, 1.12, z + Math.cos(rotY) * 0.17, rotY);
  a.cilindro(0.02, 0.02, 0.6, "#4fa3e0", x, 1.3, z).rotation.z = 0.9;
}

const MONTAGEM = {
  enfermaria(a, sala) {
    cama(a, 2.4, -2.6, sala.cor);
    cama(a, 2.4, 2.6, sala.cor);
    suporteSoro(a, 3.2, -1.6);
    suporteSoro(a, 3.2, 1.6);
    monitorPedestal(a, 3.55, -3.55, -Math.PI / 4);
    monitorPedestal(a, 3.55, 3.55, -Math.PI * 0.75);
    // cortina entre os leitos
    a.caixa(2.4, 2.0, 0.05, "#bcd3f5", 2.6, 0.15, 0, {
      material: new THREE.MeshLambertMaterial({ color: "#bcd3f5", transparent: true, opacity: 0.85 }),
      colide: true,
      folga: 0.05,
    });
    a.cilindro(0.015, 0.015, 2.6, "#9aa4b0", 2.6, 2.15, 0).rotation.x = Math.PI / 2;
    // objeto central: carrinho de parada vermelho com desfibrilador
    a.caixa(0.95, 0.95, 0.6, "#d63a3a", -0.2, 0.08, 0, { colide: true, folga: 0.05 });
    [0.25, 0.5, 0.75].forEach((y) => a.caixa(0.88, 0.03, 0.02, "#a82424", -0.2, 0.08 + y, 0.305, { reto: true, sombra: false }));
    a.caixa(0.5, 0.26, 0.4, "#f2c230", -0.2, 1.03, 0);
    a.quadro(telaMonitor("#ffe066"), 0.3, 0.16, -0.2, 1.18, 0.205);
    [-0.4, 0.4].forEach((dx) => [-0.25, 0.25].forEach((dz) => a.esfera(0.05, "#333", -0.2 + dx, 0.05, dz)));
    // posto de prescrição perto da porta
    a.mesaComComputador(-2.6, 3.35, 1.5, 0.7, Math.PI);
    a.cadeira(-2.6, 2.6, sala.cor, Math.PI);
    a.planta(-3.4, -3.4);
  },

  "centro-cirurgico"(a, sala) {
    // objeto central: mesa cirúrgica e foco de luz
    a.cilindro(0.22, 0.3, 0.7, "#8e99a6", 0.9, 0, 0, { colide: true });
    a.caixa(2.1, 0.12, 0.62, "#3b4a5a", 0.9, 0.7, 0, { colide: true });
    a.caixa(2.2, 0.04, 0.9, "#2f9e8f", 0.9, 0.82, 0, { raio: 0.02 });
    a.cilindro(0.03, 0.03, 0.85, "#c8ced6", 0.9, 2.05, 0);
    const foco = a.cilindro(0.45, 0.32, 0.14, "#e8edf2", 0.9, 1.92, 0);
    foco.castShadow = false;
    const luz = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({ color: "#fffbe6" }));
    luz.rotation.x = Math.PI / 2;
    luz.position.set(0.9, 1.915, 0);
    a.grupo.add(luz);
    // mesa de instrumentos (inox)
    a.caixa(0.9, 0.04, 0.5, "#cfd6de", 0.6, 0.9, 1.25, { colide: true });
    a.cilindro(0.025, 0.025, 0.9, "#a9b2bc", 0.6, 0, 1.25);
    [-0.3, -0.1, 0.1, 0.3].forEach((dx) => a.caixa(0.04, 0.015, 0.25, "#8d99a6", 0.6 + dx, 0.94, 1.25, { raio: 0.006, sombra: false }));
    // aparelho de anestesia na cabeceira
    a.caixa(0.7, 1.25, 0.6, "#e4e8ee", 2.7, 0.05, -0.2, { colide: true });
    a.caixa(0.6, 0.42, 0.08, "#25303c", 2.62, 1.3, -0.2).rotation.y = -Math.PI / 2;
    a.quadro(telaMonitor(), 0.36, 0.5, 2.57, 1.52, -0.2, -Math.PI / 2);
    a.esfera(0.12, "#3b6fd1", 2.4, 1.0, 0.18);
    // armários de inox no fundo
    a.caixa(0.6, 2.0, 3.0, "#d3d9e0", 3.6, 0, 2.2, { colide: true });
    // pia de escovação perto da porta
    a.caixa(1.6, 0.9, 0.6, "#c4ccd5", -1.8, 0, -3.55, { colide: true });
    a.caixa(1.3, 0.12, 0.42, "#9aa7b4", -1.8, 0.86, -3.5);
    a.cilindro(0.02, 0.02, 0.3, "#9aa4b0", -1.8, 1.0, -3.7);
    // hamper
    a.cilindro(0.25, 0.25, 0.8, "#4b88c6", -0.6, 0, 3.4, { colide: true });
  },

  "sala-parto"(a, sala) {
    // objeto central: cama de parto com perneiras
    a.caixa(1.7, 0.6, 0.95, "#e7e2ea", 1.3, 0, 0, { colide: true });
    a.caixa(1.6, 0.16, 0.9, "#ffffff", 1.35, 0.6, 0);
    a.caixa(0.7, 0.5, 0.9, sala.cor, 2.0, 0.7, 0, { raio: 0.08 }).rotation.z = 0.45;
    a.caixa(0.25, 0.08, 0.6, "#f6f0f6", 2.15, 1.05, 0, { raio: 0.03 });
    [-0.32, 0.32].forEach((dz) => {
      a.cilindro(0.02, 0.02, 0.6, "#a9b2bc", 0.35, 0.6, dz);
      a.caixa(0.12, 0.08, 0.3, sala.cor, 0.3, 1.15, dz, { raio: 0.03 });
    });
    // berço aquecido
    a.caixa(0.9, 0.85, 0.6, "#eef1f5", 2.9, 0, 2.9, { colide: true });
    a.caixa(0.8, 0.22, 0.5, "#dff1ff", 2.9, 0.85, 2.9, {
      material: new THREE.MeshLambertMaterial({ color: "#dff1ff", transparent: true, opacity: 0.55 }),
    });
    a.cilindro(0.03, 0.03, 1.1, "#b7bfc9", 3.3, 0.85, 3.15);
    a.caixa(0.7, 0.1, 0.4, "#ff9b4a", 2.95, 1.9, 2.9, { material: new THREE.MeshBasicMaterial({ color: "#ffb26b" }) });
    // cardiotocógrafo no carrinho
    a.caixa(0.5, 0.85, 0.45, "#dfe4ea", 1.2, 0, -1.35, { colide: true });
    a.caixa(0.45, 0.3, 0.35, "#f7f7f7", 1.2, 0.85, -1.35);
    a.quadro(telaMonitor("#ff8fb1"), 0.3, 0.16, 1.2, 1.05, -1.17);
    // bola de parto e poltrona do acompanhante
    a.esfera(0.33, "#7a5cd6", -1.6, 0.33, 2.6, { colide: true });
    a.caixa(0.85, 0.45, 0.8, "#c94f72", 2.9, 0, -3.0, { colide: true, raio: 0.12 });
    a.caixa(0.85, 0.6, 0.18, "#b9415f", 2.9, 0.45, -3.35, { raio: 0.08 });
    a.planta(-3.4, 3.4);
    a.planta(-3.4, -3.4);
  },

  uti(a, sala) {
    // três leitos de terapia intensiva, cada um com monitor e ventilador
    [-2.85, 0, 2.85].forEach((z, i) => {
      cama(a, 2.4, z, sala.cor);
      a.quadro(telaMonitor(), 0.7, 0.44, 3.88, 1.75, z, -Math.PI / 2);
      if (i < 2) ventilador(a, 3.45, z + 1.42, -Math.PI / 2);
    });
    suporteSoro(a, 1.0, -1.7);
    suporteSoro(a, 1.0, 1.2);
    // objeto central: posto de enfermagem em L com a central de monitores
    a.caixa(2.2, 1.05, 0.6, sala.cor, -1.6, 0, -3.5, { colide: true, raio: 0.1 });
    a.caixa(0.6, 1.05, 1.6, sala.cor, -3.5, 0, -2.4, { colide: true, raio: 0.1 });
    a.caixa(2.3, 0.05, 0.7, "#f2e6cf", -1.6, 1.05, -3.5);
    [-2.2, -1.0].forEach((x) => {
      a.caixa(0.55, 0.36, 0.05, "#1f2a36", x, 1.12, -3.55);
      a.quadro(telaMonitor(), 0.5, 0.3, x, 1.3, -3.52);
    });
    a.cadeira(-1.6, -2.7, "#2f6fe0");
    a.planta(-3.4, 3.4);
  },

  pediatria(a, sala) {
    // berços com grade e leito infantil
    [-2.6, -0.2].forEach((z) => {
      a.caixa(1.2, 0.08, 0.7, "#ffffff", 2.9, 0.6, z, { colide: true });
      a.caixa(1.1, 0.1, 0.6, "#fff3e0", 2.9, 0.68, z, { raio: 0.03 });
      [-0.36, 0.36].forEach((dz) => a.caixa(1.2, 0.45, 0.03, "#ffd08a", 2.9, 0.68, z + dz, { reto: true, sombra: false }));
      [-0.6, 0.6].forEach((dx) => a.caixa(0.04, 1.15, 0.7, "#ffd08a", 2.9 + dx, 0, z, { reto: true }));
    });
    cama(a, 2.6, 2.6, sala.cor);
    a.caixa(0.85, 0.45, 0.8, "#7a5cd6", 0.9, 0, 3.2, { colide: true, raio: 0.12 }); // poltrona da mãe
    a.caixa(0.85, 0.6, 0.18, "#6649c0", 0.9, 0.45, 3.55, { raio: 0.08 });
    // objeto central: tapete de brincar com blocos coloridos
    const tapete = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), material("#8fd3c7"));
    tapete.rotation.x = -Math.PI / 2;
    tapete.position.set(0, 0.015, -0.9);
    a.grupo.add(tapete);
    [["#e0392f", -0.4, -1.2], ["#2f6fe0", 0.2, -1.4], ["#f2c230", 0.4, -0.6], ["#4c9a2a", -0.3, -0.5]].forEach(([cor, x, z], i) =>
      a.caixa(0.26, 0.26, 0.26, cor, x, i === 3 ? 0.26 : 0, z, { raio: 0.04 })
    );
    a.caixa(0.26, 0.26, 0.26, "#ec8a12", -0.3, 0, -0.5, { raio: 0.04 });
    // balança pediátrica e régua de altura de girafa na parede
    a.caixa(0.9, 0.85, 0.5, "#e9e4da", -1.4, 0, -3.55, { colide: true });
    a.caixa(0.5, 0.1, 0.32, "#f2f2f2", -1.4, 0.85, -3.55);
    a.caixa(0.5, 0.08, 0.3, "#bfe3ff", -1.4, 0.95, -3.55, { raio: 0.04 });
    const girafa = textura(128, 512, (g, w, h) => {
      g.fillStyle = "#f6c453";
      g.beginPath();
      g.roundRect(34, 60, 60, h - 70, 24);
      g.fill();
      g.beginPath();
      g.ellipse(64, 54, 40, 30, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#b86b18";
      for (let y = 110; y < h - 20; y += 60) g.fillRect(48 + ((y / 60) % 2) * 14, y, 18, 18);
      g.fillStyle = "#13203a";
      for (let y = 100; y < h; y += 40) g.fillRect(94, y, 16, 4);
    });
    a.quadro(girafa, 0.4, 1.6, 0.6, 1.0, -3.88, 0);
    a.planta(-3.4, 3.4);
  },

  "vermelha-clinica"(a, sala) {
    // dois boxes de emergência clínica
    [-2.2, 1.6].forEach((z) => {
      maca(a, 1.9, z, sala.cor);
      monitorPedestal(a, 3.45, z - 0.9, -Math.PI / 2);
      cilindroOxigenio(a, 3.55, z + 0.75);
    });
    // objeto central: carrinho de parada com desfibrilador
    carrinhoParada(a, -0.6, -0.3);
    // carrinho de via aérea
    a.caixa(0.6, 0.9, 0.45, "#2f6fe0", -0.7, 0.08, 1.4, { colide: true });
    a.caixa(0.5, 0.1, 0.36, "#e9ecef", -0.7, 0.98, 1.4);
    a.cilindro(0.06, 0.06, 0.25, "#f2c230", -0.85, 1.08, 1.4);
    // faixa vermelha no chão marcando a sala
    const faixa = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.35, 4, 1), new THREE.MeshBasicMaterial({ color: sala.cor }));
    faixa.rotation.x = -Math.PI / 2;
    faixa.rotation.z = Math.PI / 4;
    faixa.position.set(-0.6, 0.014, -0.3);
    a.grupo.add(faixa);
    a.caixa(1.6, 0.9, 0.5, "#dfe4ea", -2.4, 0, 3.55, { colide: true }); // bancada de medicamentos
    a.caixa(1.6, 0.6, 0.35, "#f4f6fa", -2.4, 1.4, 3.7);
  },

  "vermelha-trauma"(a, sala) {
    // objeto central: maca de trauma sob o foco, com prancha rígida e colar cervical
    maca(a, 0.9, 0, sala.cor);
    a.caixa(1.8, 0.05, 0.42, "#f28c28", 0.85, 0.8, 0, { raio: 0.02 });
    const colar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 8, 16), material("#f2c230"));
    colar.rotation.y = Math.PI / 2;
    colar.position.set(1.55, 0.92, 0);
    a.grupo.add(colar);
    a.cilindro(0.03, 0.03, 0.8, "#c8ced6", 0.9, 2.1, 0);
    const foco = a.cilindro(0.42, 0.3, 0.13, "#e8edf2", 0.9, 1.97, 0);
    foco.castShadow = false;
    // monitor, aparelho de raio-X portátil e oxigênio
    monitorPedestal(a, 2.5, -1.2, -Math.PI / 2);
    a.caixa(0.6, 1.0, 0.8, "#e4e8ee", 3.2, 0, 2.4, { colide: true });
    a.cilindro(0.03, 0.03, 1.1, "#9aa4b0", 3.2, 1.0, 2.4);
    a.caixa(0.9, 0.06, 0.06, "#9aa4b0", 2.8, 2.05, 2.4, { reto: true });
    a.caixa(0.32, 0.32, 0.32, "#cfd6de", 2.4, 1.75, 2.4);
    cilindroOxigenio(a, 3.55, -3.4);
    carrinhoParada(a, 2.8, -3.2);
    // prateleira de imobilização (talas coloridas) e hamper
    a.caixa(1.8, 1.6, 0.4, "#d3d9e0", -1.7, 0, -3.6, { colide: true });
    [["#f28c28", 0.4], ["#2f6fe0", 0.85], ["#f2c230", 1.3]].forEach(([cor, y]) => a.caixa(1.5, 0.12, 0.3, cor, -1.7, y, -3.5, { raio: 0.03 }));
    a.cilindro(0.25, 0.25, 0.8, "#4b88c6", -2.8, 0, 3.4, { colide: true });
  },

  "sala-vacina"(a, sala) {
    // objeto central: câmara de vacinas com porta de vidro
    a.caixa(1.1, 2.0, 0.8, "#f3f6f9", 3.35, 0, -1.8, { colide: true });
    a.caixa(0.06, 1.7, 0.66, "#bfe3ff", 2.8, 0.18, -1.8, {
      material: new THREE.MeshLambertMaterial({ color: "#bfe3ff", transparent: true, opacity: 0.7 }),
      reto: true,
    });
    [0.55, 0.95, 1.35].forEach((y) =>
      [-0.2, 0, 0.2].forEach((dz, i) =>
        a.caixa(0.18, 0.14, 0.14, ["#4c9a2a", "#e0a526", "#2f6fe0"][i], 3.1, y, -1.8 + dz, { raio: 0.02, sombra: false })
      )
    );
    a.caixa(0.3, 0.12, 0.05, "#59d185", 2.79, 1.95, -1.8, { material: new THREE.MeshBasicMaterial({ color: "#59d185" }) });
    // caixa térmica de transporte
    a.caixa(0.55, 0.4, 0.4, "#2f87d6", 1.9, 0, -3.3, { colide: true, raio: 0.06 });
    a.caixa(0.58, 0.06, 0.43, "#f2f2f2", 1.9, 0.4, -3.3);
    // mesa de atendimento e cadeira de vacinação
    a.mesaComComputador(0.6, 2.8, 1.6, 0.75, Math.PI);
    a.cadeira(0.6, 2.05, "#2f6fe0", Math.PI);
    a.cadeira(2.3, 0.6, sala.cor, -Math.PI / 2);
    a.caixa(0.5, 0.06, 0.18, "#d7dde4", 2.3, 0.68, 0.95);
    // mural do calendário vacinal (só cores e título, sem números)
    const mural = textura(512, 320, (g, w, h) => {
      g.fillStyle = "#fffdf6";
      g.fillRect(0, 0, w, h);
      g.fillStyle = sala.cor;
      g.fillRect(0, 0, w, 64);
      g.fillStyle = "#fff";
      g.font = "800 34px 'Bricolage Grotesque', sans-serif";
      g.fillText("Calendário de Vacinação", 22, 44);
      const cores = ["#2f6fe0", "#e0a526", "#d4517a", "#14a08f", "#7a5cd6"];
      for (let l = 0; l < 4; l++)
        for (let c = 0; c < 6; c++) {
          g.fillStyle = cores[(l + c) % cores.length];
          g.globalAlpha = 0.85;
          g.fillRect(24 + c * 80, 86 + l * 56, 66, 40);
        }
      g.globalAlpha = 1;
    });
    a.quadro(mural, 2.2, 1.375, 3.88, 1.6, 1.6, -Math.PI / 2);
    // mapa do território na parede lateral
    const mapa = textura(400, 300, (g, w, h) => {
      g.fillStyle = "#eef6e8";
      g.fillRect(0, 0, w, h);
      const areas = ["#b9dca4", "#f6d58e", "#a9cdf0", "#f2b3c6"];
      areas.forEach((cor, i) => {
        g.fillStyle = cor;
        g.beginPath();
        g.moveTo(20 + (i % 2) * 190, 20 + Math.floor(i / 2) * 140);
        g.lineTo(190 + (i % 2) * 190, 30 + Math.floor(i / 2) * 140);
        g.lineTo(180 + (i % 2) * 190, 140 + Math.floor(i / 2) * 140);
        g.lineTo(30 + (i % 2) * 190, 130 + Math.floor(i / 2) * 140);
        g.fill();
      });
      g.strokeStyle = "#4c9a2a";
      g.lineWidth = 5;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = "#13203a";
      g.font = "700 26px 'Atkinson Hyperlegible', sans-serif";
      g.fillText("Território da equipe", 90, h / 2 + 8);
    });
    a.quadro(mapa, 1.6, 1.2, -0.6, 1.6, -3.88, 0);
    // balança e antropômetro
    a.caixa(0.45, 0.08, 0.4, "#e8ecf0", -2.9, 0, 3.3, { colide: true });
    a.cilindro(0.02, 0.02, 1.9, "#b0b9c3", -2.9, 0.08, 3.48);
    a.caixa(0.3, 0.03, 0.2, "#e8ecf0", -2.9, 1.7, 3.35);
    a.planta(-3.4, -3.4);
  },

  isolamento(a, sala) {
    // objeto central: antecâmara de vidro com EPIs (porta do quarto de isolamento)
    const vidro = new THREE.MeshLambertMaterial({ color: "#cfeedd", transparent: true, opacity: 0.45 });
    a.caixa(0.06, 2.3, 3.2, "#cfeedd", 0.6, 0, -1.2, { material: vidro, reto: true, colide: true });
    a.caixa(2.6, 2.3, 0.06, "#cfeedd", 1.9, 0, 0.4, { material: vidro, reto: true, colide: true });
    a.caixa(2.6, 0.12, 0.08, "#5e8f2f", 1.9, 2.3, 0.4, { reto: true });
    // placa de precaução na porta
    const placa = textura(256, 160, (g, w, h) => {
      g.fillStyle = "#ffe27a";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#13203a";
      g.lineWidth = 8;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = "#13203a";
      g.font = "800 40px 'Bricolage Grotesque', sans-serif";
      g.textAlign = "center";
      g.fillText("PRECAUÇÃO", w / 2, 72);
      g.font = "700 30px 'Atkinson Hyperlegible', sans-serif";
      g.fillText("use EPI", w / 2, 118);
    });
    a.quadro(placa, 0.6, 0.38, 0.56, 1.6, -1.2, -Math.PI / 2);
    cama(a, 2.6, -2.4, sala.cor);
    suporteSoro(a, 3.4, -1.2);
    monitorPedestal(a, 3.55, -3.5, -Math.PI / 4);
    // carrinho de EPIs: aventais, luvas e máscaras N95
    a.caixa(1.2, 0.9, 0.5, "#eef1f5", -1.4, 0, -3.5, { colide: true });
    [["#f2c230", -1.8], ["#7fb7e6", -1.4], ["#ffffff", -1.0]].forEach(([cor, x]) => a.caixa(0.32, 0.18, 0.32, cor, x, 0.9, -3.5, { raio: 0.04 }));
    // pia com álcool em gel
    a.caixa(0.8, 0.9, 0.5, "#c4ccd5", -1.0, 0, 3.5, { colide: true });
    a.caixa(0.12, 0.25, 0.1, "#5e8f2f", -0.6, 1.3, 3.72);
    // microscópio na bancada
    a.mesaComComputador(1.8, 3.35, 1.6, 0.7, Math.PI);
    a.cilindro(0.06, 0.08, 0.3, "#2c3440", 2.4, 0.78, 3.4);
    a.esfera(0.06, "#2c3440", 2.4, 1.12, 3.4);
    a.planta(-3.4, 0.6);
  },

  recuperacao(a, sala) {
    // sala de recuperação pós-anestésica: duas macas monitoradas
    [-2.4, 2.2].forEach((z) => {
      maca(a, 2.2, z, sala.cor);
      monitorPedestal(a, 3.5, z - 0.95, -Math.PI / 2);
      cilindroOxigenio(a, 3.55, z + 0.8);
    });
    // objeto central: carrinho de via aérea difícil com laringoscópio e máscara laríngea
    a.caixa(0.9, 0.95, 0.6, "#3b7dd8", -0.6, 0.08, -0.2, { colide: true, folga: 0.05 });
    [0.25, 0.5, 0.75].forEach((y) => a.caixa(0.84, 0.03, 0.02, "#2a5ea8", -0.6, 0.08 + y, 0.105, { reto: true, sombra: false }));
    a.cilindro(0.03, 0.03, 0.26, "#c0c7cf", -0.8, 1.03, -0.2).rotation.z = 1.2;
    const mascara = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 16), material("#7fd4ff"));
    mascara.rotation.x = Math.PI / 2;
    mascara.position.set(-0.4, 1.07, -0.2);
    a.grupo.add(mascara);
    // aparelho de anestesia
    a.caixa(0.7, 1.25, 0.6, "#e4e8ee", 0.6, 0.05, 3.3, { colide: true });
    a.quadro(telaMonitor(), 0.42, 0.3, 0.6, 1.55, 3.0, Math.PI);
    a.esfera(0.12, "#3b6fd1", 0.3, 1.0, 3.0);
    // bomba de infusão e escala de dor na parede
    const dor = textura(512, 128, (g, w, h) => {
      const cores = ["#3fa34d", "#7cbf3a", "#c7c93a", "#f2b233", "#f07a2e", "#d63a3a"];
      cores.forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect((i * w) / 6, 0, w / 6, h);
      });
      g.fillStyle = "#fff";
      g.font = "800 36px 'Bricolage Grotesque', sans-serif";
      g.fillText("Escala de dor", 140, 78);
    });
    a.quadro(dor, 1.6, 0.4, -1.8, 1.7, -3.88, 0);
    a.mesaComComputador(-2.4, 3.35, 1.4, 0.7, Math.PI);
    a.cadeira(-2.4, 2.6, sala.cor, Math.PI);
  },

  gesso(a, sala) {
    // objeto central: negatoscópio com raio-X de fratura
    const rx = textura(256, 320, (g, w, h) => {
      g.fillStyle = "#0b1118";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#e9eef3";
      g.beginPath();
      g.roundRect(100, 20, 46, 130, 20);
      g.fill();
      g.beginPath();
      g.roundRect(106, 160, 40, 140, 20);
      g.fill();
      g.strokeStyle = "#0b1118";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(96, 150);
      g.lineTo(150, 162);
      g.stroke();
    });
    a.caixa(1.5, 1.1, 0.1, "#dfe4ea", 1.0, 1.0, -3.85);
    a.quadro(rx, 0.6, 0.8, 0.7, 1.55, -3.79, 0);
    a.quadro(rx, 0.6, 0.8, 1.35, 1.55, -3.79, 0);
    // maca de procedimento com perna engessada
    maca(a, 2.0, -1.2, sala.cor);
    a.cilindro(0.11, 0.11, 0.7, "#fafafa", 1.3, 0.86, -1.2).rotation.z = Math.PI / 2;
    // bancada com rolos de gesso e balde
    a.caixa(1.6, 0.9, 0.55, "#e9e4da", 2.9, 0, 2.8, { colide: true });
    [2.4, 2.8, 3.2].forEach((x) => a.cilindro(0.07, 0.07, 0.18, "#ffffff", x, 0.9, 2.8));
    a.cilindro(0.2, 0.17, 0.35, "#2f6fe0", 1.6, 0, 3.2, { colide: true });
    // muletas e tipoias penduradas
    [-0.2, 0.15].forEach((dz) => a.cilindro(0.025, 0.025, 1.3, "#b8c0c9", -3.7, 0, 2.6 + dz).rotation.x = 0.12);
    a.caixa(0.5, 0.35, 0.05, "#2f6fe0", -3.85, 1.4, 1.4).rotation.y = Math.PI / 2;
    // esqueleto de estudo
    a.cilindro(0.1, 0.12, 0.05, "#7d8794", -0.6, 0, 3.4, { colide: true });
    a.cilindro(0.02, 0.02, 1.5, "#7d8794", -0.6, 0.05, 3.4);
    a.esfera(0.12, "#f4efe2", -0.6, 1.62, 3.4);
    a.caixa(0.32, 0.4, 0.14, "#f4efe2", -0.6, 1.05, 3.4, { raio: 0.06 });
    a.mesaComComputador(-2.4, -3.35, 1.4, 0.7, 0);
  },

  oftalmo(a, sala) {
    // objeto central: lâmpada de fenda na mesa, com a cadeira do paciente
    a.caixa(1.2, 0.75, 0.7, "#e9ecf0", 0.8, 0, 0, { colide: true });
    a.cilindro(0.05, 0.05, 0.45, "#2c3440", 0.6, 0.75, 0);
    a.caixa(0.12, 0.14, 0.4, "#2c3440", 0.6, 1.2, 0).rotation.y = 0.3;
    a.caixa(0.06, 0.35, 0.45, "#c0c7cf", 1.2, 0.75, 0);
    a.cadeira(1.75, 0, sala.cor, -Math.PI / 2);
    a.cadeira(-0.2, 0, "#2c3440", Math.PI / 2);
    // tabela de Snellen na parede do fundo
    const tabela = textura(256, 384, (g, w, h) => {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#13203a";
      g.textAlign = "center";
      ["E", "F P", "T O Z", "L P E D", "P E C F D", "E D F C Z P"].forEach((l, i) => {
        g.font = `800 ${86 - i * 13}px Arial, sans-serif`;
        g.fillText(l, w / 2, 80 + i * 56);
      });
    });
    a.quadro(tabela, 0.6, 0.9, 3.88, 1.5, 2.4, -Math.PI / 2);
    // refrator, oftalmoscópio e caixa de lentes
    a.caixa(0.7, 0.9, 0.5, "#dfe4ea", 3.4, 0, -2.8, { colide: true });
    a.caixa(0.5, 0.12, 0.35, "#2c3440", 3.4, 0.9, -2.8);
    a.cilindro(0.05, 0.05, 0.2, "#2c3440", 3.1, 1.02, -2.7);
    // modelo de olho gigante
    a.esfera(0.32, "#f4f6fa", -2.4, 1.2, -3.5);
    a.esfera(0.16, "#0f8fb3", -2.4, 1.2, -3.22);
    a.esfera(0.07, "#0b1118", -2.4, 1.2, -3.12);
    a.caixa(0.8, 0.9, 0.5, "#e9e4da", -2.4, 0, -3.55, { colide: true });
    a.mesaComComputador(-2.4, 3.35, 1.4, 0.7, Math.PI);
    a.planta(-3.4, -1.6);
  },

  otorrino(a, sala) {
    // objeto central: cadeira de exame otorrino com a unidade de atendimento
    a.cilindro(0.25, 0.3, 0.5, "#7d8794", 1.0, 0, 0, { colide: true });
    a.caixa(0.7, 0.18, 0.7, sala.cor, 1.0, 0.5, 0, { raio: 0.08 });
    a.caixa(0.7, 0.85, 0.16, sala.cor, 1.3, 0.62, 0, { raio: 0.08 }).rotation.y = Math.PI / 2;
    a.caixa(0.8, 1.05, 0.55, "#e9ecf0", 1.0, 0, 1.3, { colide: true });
    a.caixa(0.6, 0.05, 0.4, "#cfd6de", 1.0, 1.05, 1.3);
    [0.8, 0.95, 1.1, 1.25].forEach((x) => a.cilindro(0.015, 0.015, 0.25, "#2c3440", x, 1.08, 1.45));
    // cabine de audiometria
    a.caixa(1.6, 2.1, 1.6, "#cfd6de", 2.9, 0, -2.8, { colide: true, raio: 0.08 });
    a.caixa(0.05, 0.6, 0.6, "#a9d6f2", 2.08, 1.1, -2.8, {
      material: new THREE.MeshLambertMaterial({ color: "#a9d6f2", transparent: true, opacity: 0.6 }),
      reto: true,
    });
    // fone de ouvido grande e espelho frontal
    const fone = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 20, Math.PI), material("#2c3440"));
    fone.position.set(-0.6, 1.3, -3.6);
    a.grupo.add(fone);
    a.caixa(0.8, 0.9, 0.5, "#e9e4da", -0.6, 0, -3.55, { colide: true });
    // nasofibroscópio na torre de vídeo
    a.caixa(0.6, 1.3, 0.5, "#dfe4ea", 3.3, 0, 2.6, { colide: true });
    a.quadro(telaMonitor("#ffb26b"), 0.45, 0.3, 3.03, 1.5, 2.6, -Math.PI / 2);
    a.mesaComComputador(-2.4, 3.35, 1.4, 0.7, Math.PI);
    a.cadeira(-0.3, 0, "#2c3440", Math.PI / 2);
    a.planta(-3.4, -3.4);
  },

  dermato(a, sala) {
    // objeto central: maca de exame sob a lâmpada de aumento com dermatoscópio
    maca(a, 1.6, 0, sala.cor);
    a.cilindro(0.18, 0.18, 0.04, "#6b7480", 0.4, 0, 0.9, { colide: true });
    a.cilindro(0.02, 0.02, 1.5, "#9aa4b0", 0.4, 0.04, 0.9);
    a.cilindro(0.02, 0.02, 0.7, "#9aa4b0", 0.75, 1.5, 0.6).rotation.z = 1.1;
    const lupa = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 10, 24), material("#e9ecf0"));
    lupa.rotation.x = Math.PI / 2;
    lupa.position.set(1.1, 1.55, 0.35);
    a.grupo.add(lupa);
    const lente = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), new THREE.MeshBasicMaterial({ color: "#fffbe6" }));
    lente.rotation.x = Math.PI / 2;
    lente.position.set(1.1, 1.545, 0.35);
    a.grupo.add(lente);
    // atlas de lesões elementares na parede (só formas e cores)
    const atlas = textura(512, 320, (g, w, h) => {
      g.fillStyle = "#fff8f4";
      g.fillRect(0, 0, w, h);
      g.fillStyle = sala.cor;
      g.fillRect(0, 0, w, 60);
      g.fillStyle = "#fff";
      g.font = "800 32px 'Bricolage Grotesque', sans-serif";
      g.fillText("Lesões elementares", 20, 42);
      const cores = ["#e7a58f", "#c96b5a", "#8f4a3a", "#f2c9a0", "#d98f7a", "#b45a5a"];
      for (let i = 0; i < 6; i++) {
        g.fillStyle = cores[i];
        g.beginPath();
        g.arc(70 + (i % 3) * 170, 130 + Math.floor(i / 3) * 110, 26 + (i % 2) * 12, 0, Math.PI * 2);
        g.fill();
      }
    });
    a.quadro(atlas, 2.0, 1.25, 3.88, 1.6, -1.4, -Math.PI / 2);
    // crioterapia (botijão de nitrogênio) e bancada
    a.cilindro(0.17, 0.17, 0.7, "#c0c7cf", 3.3, 0, 2.9, { colide: true });
    a.cilindro(0.05, 0.05, 0.15, "#2f6fe0", 3.3, 0.7, 2.9);
    a.caixa(1.4, 0.9, 0.5, "#e9e4da", -1.2, 0, -3.55, { colide: true });
    a.caixa(0.3, 0.15, 0.2, "#c2557a", -1.5, 0.9, -3.55);
    a.mesaComComputador(-2.4, 3.35, 1.4, 0.7, Math.PI);
    a.cadeira(-2.4, 2.6, sala.cor, Math.PI);
    a.planta(-3.4, -1.6);
  },
};

/**
 * Monta os móveis de uma sala. Devolve os colisores no referencial canônico
 * ({x, z, w, d} = centro e tamanho no chão).
 */
export function montarSala(sala, grupo) {
  const colisores = [];
  const a = criarAjudantes(grupo, colisores);
  a.grupo = grupo;
  (MONTAGEM[sala.tipo] || (() => {}))(a, sala);
  return colisores;
}
