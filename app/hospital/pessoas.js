/**
 * Hospital 3D — pessoas de proporções naturais, feitas de formas arredondadas
 * (cápsulas e esferas), sem bonecos quadrados.
 */
import * as THREE from "./three.js";

const cacheMat = new Map();
function mat(cor) {
  if (!cacheMat.has(cor)) cacheMat.set(cor, new THREE.MeshLambertMaterial({ color: cor }));
  return cacheMat.get(cor);
}

const GEO = {
  perna: new THREE.CapsuleGeometry(0.068, 0.62, 4, 10),
  braco: new THREE.CapsuleGeometry(0.05, 0.46, 4, 10),
  tronco: new THREE.CapsuleGeometry(0.16, 0.34, 6, 14),
  saia: new THREE.CylinderGeometry(0.19, 0.25, 0.5, 16, 1, true),
  pescoco: new THREE.CylinderGeometry(0.05, 0.055, 0.1, 10),
  cabeca: new THREE.SphereGeometry(0.115, 20, 16),
  cabelo: new THREE.SphereGeometry(0.123, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
  coque: new THREE.SphereGeometry(0.06, 12, 10),
  rabo: new THREE.CapsuleGeometry(0.06, 0.2, 4, 8),
  mao: new THREE.SphereGeometry(0.045, 10, 8),
  sapato: new THREE.SphereGeometry(0.07, 12, 8),
  olho: new THREE.SphereGeometry(0.014, 8, 6),
  esteto: new THREE.TorusGeometry(0.11, 0.012, 6, 20, Math.PI * 1.3),
  cracha: new THREE.BoxGeometry(0.06, 0.08, 0.01),
};

Object.values(GEO).forEach((g) => (g.userData.compartilhada = true));

function malha(geo, cor, sombra = true) {
  const m = new THREE.Mesh(geo, mat(cor));
  m.castShadow = sombra;
  return m;
}

/**
 * opcoes: pele, cabelo, estiloCabelo ("curto" | "longo" | "coque" | "careca"),
 * roupa (jaleco ou blusa), calca, sapato, altura (1 = 1,72 m), corpo (largura),
 * jaleco (true acrescenta a parte de baixo do jaleco), estetoscopio.
 */
export function criarPessoa(opcoes = {}) {
  const o = {
    pele: "#c98e66",
    cabelo: "#2b1d14",
    estiloCabelo: "curto",
    roupa: "#ffffff",
    calca: "#3b4a6b",
    sapato: "#2a2a2a",
    altura: 1,
    corpo: 1,
    jaleco: true,
    estetoscopio: false,
    ...opcoes,
  };
  const raiz = new THREE.Group();
  const corpo = new THREE.Group();
  corpo.scale.set(o.corpo, o.altura, o.corpo);
  raiz.add(corpo);

  // Pernas (pivô no quadril)
  const pernas = [-1, 1].map((lado) => {
    const piv = new THREE.Group();
    piv.position.set(0.085 * lado, 0.86, 0);
    const perna = malha(GEO.perna, o.calca);
    perna.position.y = -0.4;
    const sapato = malha(GEO.sapato, o.sapato);
    sapato.scale.set(0.9, 0.6, 1.45);
    sapato.position.set(0, -0.82, 0.035);
    piv.add(perna, sapato);
    corpo.add(piv);
    return piv;
  });

  const tronco = malha(GEO.tronco, o.roupa);
  tronco.scale.set(1.12, 1, 0.72);
  tronco.position.y = 1.2;
  corpo.add(tronco);

  if (o.jaleco) {
    const saia = malha(GEO.saia, o.roupa);
    saia.material = mat(o.roupa).clone();
    saia.material.side = THREE.DoubleSide;
    saia.scale.set(1.05, 1, 0.75);
    saia.position.y = 0.86;
    corpo.add(saia);
  }

  const pescoco = malha(GEO.pescoco, o.pele, false);
  pescoco.position.y = 1.5;
  corpo.add(pescoco);

  const cabeca = new THREE.Group();
  cabeca.position.y = 1.64;
  const rosto = malha(GEO.cabeca, o.pele);
  rosto.scale.set(0.93, 1.06, 0.98);
  cabeca.add(rosto);
  [-1, 1].forEach((lado) => {
    const olho = malha(GEO.olho, "#1d1a1a", false);
    olho.position.set(0.04 * lado, 0.02, 0.104);
    cabeca.add(olho);
  });
  if (o.estiloCabelo !== "careca") {
    const cabelo = malha(GEO.cabelo, o.cabelo);
    cabelo.rotation.x = -0.35;
    cabelo.position.set(0, 0.012, -0.012);
    cabeca.add(cabelo);
    if (o.estiloCabelo === "coque") {
      const coque = malha(GEO.coque, o.cabelo);
      coque.position.set(0, 0.07, -0.11);
      cabeca.add(coque);
    } else if (o.estiloCabelo === "longo") {
      const rabo = malha(GEO.rabo, o.cabelo);
      rabo.scale.set(1.6, 1, 0.8);
      rabo.position.set(0, -0.1, -0.08);
      cabeca.add(rabo);
    }
  }
  corpo.add(cabeca);

  const bracos = [-1, 1].map((lado) => {
    const piv = new THREE.Group();
    piv.position.set(0.215 * lado, 1.42, 0);
    piv.rotation.z = 0.08 * lado;
    const braco = malha(GEO.braco, o.roupa);
    braco.position.y = -0.27;
    const mao = malha(GEO.mao, o.pele);
    mao.position.y = -0.56;
    piv.add(braco, mao);
    corpo.add(piv);
    return piv;
  });

  if (o.estetoscopio) {
    const esteto = malha(GEO.esteto, "#2c3e50", false);
    esteto.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 0.85);
    esteto.position.set(0, 1.42, 0.02);
    corpo.add(esteto);
    const cracha = malha(GEO.cracha, "#2457d6", false);
    cracha.position.set(0.09, 1.28, 0.125);
    corpo.add(cracha);
  }

  let fase = Math.random() * 10;
  let respira = Math.random() * 10;
  // gestos: acenar, sim (acena com a cabeça), nao, festa, compressao (cena de RCP), apontar
  let gesto = null;
  let olharAlvo = 0; // giro da cabeça (radianos, relativo ao corpo)
  function fazerGesto(tipo, duracao = 1.6) {
    gesto = { tipo, t: 0, duracao };
  }
  function olhar(angulo) {
    olharAlvo = THREE.MathUtils.clamp(angulo, -1.1, 1.1);
  }
  function animarGesto(dt) {
    cabeca.rotation.y = THREE.MathUtils.lerp(cabeca.rotation.y, olharAlvo, Math.min(1, dt * 6));
    if (!gesto) {
      cabeca.rotation.x = THREE.MathUtils.lerp(cabeca.rotation.x, 0, 0.2);
      return false;
    }
    gesto.t += dt;
    const k = gesto.t;
    const fim = gesto.duracao !== Infinity && k > gesto.duracao;
    if (gesto.tipo === "acenar") {
      bracos[1].rotation.z = THREE.MathUtils.lerp(bracos[1].rotation.z, 2.6, 0.25);
      bracos[1].rotation.x = Math.sin(k * 12) * 0.3;
    } else if (gesto.tipo === "sim") {
      cabeca.rotation.x = Math.sin(k * 14) * 0.22;
    } else if (gesto.tipo === "nao") {
      cabeca.rotation.y = olharAlvo + Math.sin(k * 14) * 0.35;
    } else if (gesto.tipo === "festa") {
      bracos[0].rotation.z = THREE.MathUtils.lerp(bracos[0].rotation.z, -2.7, 0.3);
      bracos[1].rotation.z = THREE.MathUtils.lerp(bracos[1].rotation.z, 2.7, 0.3);
      corpo.position.y = Math.abs(Math.sin(k * 7)) * 0.12;
    } else if (gesto.tipo === "compressao") {
      bracos.forEach((b) => (b.rotation.x = -1.25));
      corpo.rotation.x = 0.35 + Math.max(0, Math.sin(k * 11.5)) * 0.12; // ~110 por minuto
    } else if (gesto.tipo === "apontar") {
      bracos[1].rotation.x = THREE.MathUtils.lerp(bracos[1].rotation.x, -1.4, 0.25);
    }
    if (fim) {
      gesto = null;
      bracos[0].rotation.z = -0.08;
      bracos[1].rotation.z = 0.08;
      corpo.rotation.x = 0;
      corpo.position.y = 0;
      cabeca.rotation.x = 0;
    }
    return true;
  }
  function animar(dt, velocidade) {
    respira += dt;
    const andando = velocidade > 0.05;
    if (andando) fase += dt * (5 + velocidade * 2.2);
    const amp = andando ? Math.min(0.55, 0.22 + velocidade * 0.12) : 0;
    const alvo = Math.sin(fase) * amp;
    pernas[0].rotation.x = THREE.MathUtils.lerp(pernas[0].rotation.x, alvo, 0.35);
    pernas[1].rotation.x = THREE.MathUtils.lerp(pernas[1].rotation.x, -alvo, 0.35);
    bracos[0].rotation.x = THREE.MathUtils.lerp(bracos[0].rotation.x, -alvo * 0.8, 0.35);
    bracos[1].rotation.x = THREE.MathUtils.lerp(bracos[1].rotation.x, alvo * 0.8, 0.35);
    corpo.position.y = andando ? Math.abs(Math.cos(fase)) * 0.025 : 0;
    const r = 1 + Math.sin(respira * 1.6) * 0.012;
    tronco.scale.set(1.12 * r, 1, 0.72 * r);
    animarGesto(dt);
  }

  return { grupo: raiz, cabeca, animar, fazerGesto, olhar };
}

// ---------- Personagem do jogador (editável) ----------
export const OPCOES_VISUAL = {
  pele: ["#f3d2b8", "#e0b08c", "#c98e66", "#a86f4a", "#7d4e30", "#553422"],
  cabelo: ["#1d1410", "#4a2e1c", "#8a5a33", "#d9b26a", "#a8a8a8", "#b0412e"],
  estiloCabelo: [
    { codigo: "curto", nome: "Curto" },
    { codigo: "longo", nome: "Longo" },
    { codigo: "coque", nome: "Coque" },
    { codigo: "careca", nome: "Raspado" },
  ],
  roupa: [
    { codigo: "jaleco", nome: "Jaleco", roupa: "#ffffff", calca: "#2e4a7d", jaleco: true },
    { codigo: "pijama-azul", nome: "Pijama azul", roupa: "#4f8fd6", calca: "#4f8fd6", jaleco: false },
    { codigo: "pijama-verde", nome: "Pijama verde", roupa: "#3fa38a", calca: "#3fa38a", jaleco: false },
    { codigo: "pijama-vinho", nome: "Pijama vinho", roupa: "#8e2a4a", calca: "#8e2a4a", jaleco: false },
  ],
  altura: [
    { valor: 0.94, nome: "Mais baixo" },
    { valor: 1, nome: "Médio" },
    { valor: 1.06, nome: "Mais alto" },
  ],
};

export const VISUAL_PADRAO = { pele: "#a86f4a", cabelo: "#1d1410", estiloCabelo: "curto", roupa: "jaleco", altura: 1 };

/** Converte a escolha do editor nas opções de criarPessoa (ignora valores desconhecidos). */
export function aparencia(visual = {}) {
  const v = { ...VISUAL_PADRAO, ...visual };
  const O = OPCOES_VISUAL;
  const roupa = O.roupa.find((r) => r.codigo === v.roupa) || O.roupa[0];
  return {
    pele: O.pele.includes(v.pele) ? v.pele : VISUAL_PADRAO.pele,
    cabelo: O.cabelo.includes(v.cabelo) ? v.cabelo : VISUAL_PADRAO.cabelo,
    estiloCabelo: O.estiloCabelo.some((e) => e.codigo === v.estiloCabelo) ? v.estiloCabelo : "curto",
    roupa: roupa.roupa,
    calca: roupa.calca,
    jaleco: roupa.jaleco,
    altura: O.altura.some((a) => a.valor === v.altura) ? v.altura : 1,
    estetoscopio: true,
  };
}

// ---------- Equipe e pacientes que circulam pelo hospital ----------
export const FIGURANTES = [
  { pele: "#553422", cabelo: "#1d1410", estiloCabelo: "careca", roupa: "#ffffff", calca: "#3b3f4a", estetoscopio: true, altura: 1.04 },
  { pele: "#f3d2b8", cabelo: "#8a5a33", estiloCabelo: "coque", roupa: "#7fb7e6", calca: "#7fb7e6", jaleco: false, altura: 0.95 },
  { pele: "#c98e66", cabelo: "#1d1410", estiloCabelo: "longo", roupa: "#8e2a4a", calca: "#8e2a4a", jaleco: false, altura: 0.96 },
  { pele: "#e0b08c", cabelo: "#a8a8a8", estiloCabelo: "curto", roupa: "#cfe6f5", calca: "#cfe6f5", altura: 0.97, corpo: 1.12 },
  { pele: "#7d4e30", cabelo: "#1d1410", estiloCabelo: "curto", roupa: "#3fa38a", calca: "#3fa38a", jaleco: false, altura: 1.02 },
  { pele: "#e0b08c", cabelo: "#d9b26a", estiloCabelo: "longo", roupa: "#f2c230", calca: "#33415c", jaleco: false, altura: 0.97 },
  { pele: "#a86f4a", cabelo: "#4a2e1c", estiloCabelo: "coque", roupa: "#ffffff", calca: "#6b4f8c", estetoscopio: true, altura: 0.98 },
  { pele: "#f3d2b8", cabelo: "#b0412e", estiloCabelo: "curto", roupa: "#4f8fd6", calca: "#4f8fd6", jaleco: false, altura: 1.03 },
];
